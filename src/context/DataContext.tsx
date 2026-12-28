import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { STORAGE_KEYS } from '../config/constants';
import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase';
import { BUILT_IN_EXERCISES } from '../data/exerciseLibrary';
import {
  cancelScheduledNotifications,
  scheduleReminderNotifications,
} from '../services/notifications';
import { readTodayPedometerSteps } from '../services/sensors';
import { readJson, writeJson } from '../services/storage';
import { enqueueSyncItem, getSyncQueue, processSyncQueue } from '../services/syncQueue';
import type {
  DailyActivity,
  Exercise,
  GpsActivity,
  PersonalRecord,
  Reminder,
  SyncQueueItem,
  SyncStatus,
  WorkoutRoutine,
  WorkoutSession,
} from '../types/database';
import {
  buildMonthlySeries,
  buildWeeklySeries,
  calculateWorkoutStreak,
  estimateCaloriesFromSteps,
  estimateDistanceMetersFromSteps,
  evaluatePersonalRecords,
  toLocalDateKey,
  type AggregatedPeriodPoint,
} from '../utils/calculations';
import { generateId } from '../utils/formatters';
import { useAuth } from './AuthContext';

interface DataContextValue {
  allExercises: Exercise[];
  customExercises: Exercise[];
  routines: WorkoutRoutine[];
  sessions: WorkoutSession[];
  gpsActivities: GpsActivity[];
  dailyActivities: Record<string, DailyActivity>;
  todayActivity: DailyActivity;
  personalRecords: PersonalRecord[];
  reminders: Reminder[];
  streak: number;
  weeklySeries: AggregatedPeriodPoint[];
  monthlySeries: AggregatedPeriodPoint[];
  syncStatus: SyncStatus;
  loadingData: boolean;
  addCustomExercise: (exercise: Omit<Exercise, 'id' | 'isCustom' | 'userId'>) => Promise<Exercise>;
  deleteCustomExercise: (id: string) => Promise<void>;
  saveRoutine: (routine: Omit<WorkoutRoutine, 'id' | 'clientId' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string; clientId?: string }) => Promise<WorkoutRoutine>;
  deleteRoutine: (id: string) => Promise<void>;
  logWorkoutSession: (session: WorkoutSession) => Promise<{ saved: WorkoutSession; newPrCount: number }>;
  saveGpsActivity: (activity: GpsActivity) => Promise<void>;
  syncDeviceSteps: () => Promise<{ steps: number | null; source: string }>;
  addManualSteps: (stepsToAdd: number) => Promise<void>;
  saveReminder: (reminder: Omit<Reminder, 'id' | 'clientId' | 'userId' | 'notificationIds' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Reminder>;
  toggleReminder: (id: string, enabled: boolean) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  syncNow: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

function emptyDaily(dateKey: string): DailyActivity {
  return {
    date: dateKey,
    steps: 0,
    walkingDistanceM: 0,
    runningDistanceM: 0,
    activeDurationSec: 0,
    estimatedCalories: 0,
    stepsSource: 'measured',
    distanceSource: 'estimated',
    caloriesSource: 'estimated',
    updatedAt: new Date().toISOString(),
  };
}

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [customExercises, setCustomExercises] = useState<Exercise[]>([]);
  const [routines, setRoutines] = useState<WorkoutRoutine[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [gpsActivities, setGpsActivities] = useState<GpsActivity[]>([]);
  const [dailyActivities, setDailyActivities] = useState<Record<string, DailyActivity>>({});
  const [personalRecords, setPersonalRecords] = useState<PersonalRecord[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    pendingCount: 0,
    isSyncing: false,
    lastSyncedAt: null,
    isOnline: true,
    supabaseConfigured: isSupabaseConfigured,
  });

  // Load cached offline-first data for the active user
  useEffect(() => {
    if (!userId) {
      setCustomExercises([]);
      setRoutines([]);
      setSessions([]);
      setGpsActivities([]);
      setDailyActivities({});
      setPersonalRecords([]);
      setReminders([]);
      setSyncStatus((s) => ({ ...s, pendingCount: 0, lastSyncedAt: null }));
      return;
    }

    let active = true;
    setLoadingData(true);

    Promise.all([
      readJson<Exercise[]>(STORAGE_KEYS.CUSTOM_EXERCISES(userId), []),
      readJson<WorkoutRoutine[]>(STORAGE_KEYS.ROUTINES(userId), []),
      readJson<WorkoutSession[]>(STORAGE_KEYS.WORKOUT_SESSIONS(userId), []),
      readJson<GpsActivity[]>(STORAGE_KEYS.GPS_ACTIVITIES(userId), []),
      readJson<Record<string, DailyActivity>>(STORAGE_KEYS.DAILY_ACTIVITIES(userId), {}),
      readJson<PersonalRecord[]>(STORAGE_KEYS.PERSONAL_RECORDS(userId), []),
      readJson<Reminder[]>(STORAGE_KEYS.REMINDERS(userId), []),
      getSyncQueue(userId),
      readJson<string | null>(STORAGE_KEYS.LAST_SYNCED(userId), null),
    ])
      .then(([ex, rt, ws, gps, daily, prs, rem, queue, lastSynced]) => {
        if (!active) return;
        setCustomExercises(ex);
        setRoutines(rt);
        setSessions(ws);
        setGpsActivities(gps);
        setDailyActivities(daily);
        setPersonalRecords(prs);
        setReminders(rem);
        setSyncStatus({
          pendingCount: queue.length,
          isSyncing: false,
          lastSyncedAt: lastSynced,
          isOnline: true,
          supabaseConfigured: isSupabaseConfigured,
        });
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const pushSyncItemToSupabase = useCallback(
    async (item: SyncQueueItem): Promise<{ ok: boolean; error?: string }> => {
      const supabase = getSupabaseClient();
      if (!supabase || !userId) return { ok: false, error: 'Supabase not configured' };

      try {
        switch (item.entity) {
          case 'exercise': {
            if (item.operation === 'delete') {
              const { error } = await supabase
                .from('exercises')
                .delete()
                .eq('client_id', String(item.payload.client_id));
              return { ok: !error, error: error?.message };
            }
            const { error } = await supabase
              .from('exercises')
              .upsert(item.payload, { onConflict: 'client_id' });
            return { ok: !error, error: error?.message };
          }
          case 'workout_session': {
            const { sets, ...sessionRow } = item.payload as Record<string, unknown> & {
              sets?: Array<Record<string, unknown>>;
            };
            const { data, error } = await supabase
              .from('workout_sessions')
              .upsert(sessionRow, { onConflict: 'client_id' })
              .select('id')
              .single();
            if (error) return { ok: false, error: error.message };
            if (data?.id && Array.isArray(sets) && sets.length > 0) {
              await supabase.from('workout_sets').delete().eq('session_id', data.id);
              const { error: setsErr } = await supabase
                .from('workout_sets')
                .insert(sets.map((s) => ({ ...s, session_id: data.id, user_id: userId })));
              if (setsErr) return { ok: false, error: setsErr.message };
            }
            return { ok: true };
          }
          case 'gps_activity': {
            const { error } = await supabase
              .from('gps_activities')
              .upsert(item.payload, { onConflict: 'client_id' });
            return { ok: !error, error: error?.message };
          }
          case 'daily_activity': {
            const { error } = await supabase
              .from('activity_daily')
              .upsert(item.payload, { onConflict: 'user_id,activity_date' });
            return { ok: !error, error: error?.message };
          }
          case 'personal_record': {
            const { error } = await supabase
              .from('personal_records')
              .upsert(item.payload, { onConflict: 'user_id,exercise_id,record_type' });
            return { ok: !error, error: error?.message };
          }
          case 'reminder': {
            if (item.operation === 'delete') {
              const { error } = await supabase
                .from('reminders')
                .delete()
                .eq('client_id', String(item.payload.client_id));
              return { ok: !error, error: error?.message };
            }
            const { error } = await supabase
              .from('reminders')
              .upsert(item.payload, { onConflict: 'client_id' });
            return { ok: !error, error: error?.message };
          }
          case 'routine': {
            if (item.operation === 'delete') {
              const { error } = await supabase
                .from('workout_routines')
                .delete()
                .eq('client_id', String(item.payload.client_id));
              return { ok: !error, error: error?.message };
            }
            const { error } = await supabase
              .from('workout_routines')
              .upsert(item.payload, { onConflict: 'client_id' });
            return { ok: !error, error: error?.message };
          }
          default:
            return { ok: true };
        }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Sync failed' };
      }
    },
    [userId]
  );

  const syncNow = useCallback(async () => {
    if (!userId || !isSupabaseConfigured) return;
    setSyncStatus((s) => ({ ...s, isSyncing: true }));
    const result = await processSyncQueue(userId, pushSyncItemToSupabase);
    const lastSynced = await readJson<string | null>(STORAGE_KEYS.LAST_SYNCED(userId), null);
    setSyncStatus({
      pendingCount: result.remaining.length,
      isSyncing: false,
      lastSyncedAt: lastSynced,
      isOnline: result.failed === 0,
      supabaseConfigured: isSupabaseConfigured,
    });
  }, [pushSyncItemToSupabase, userId]);

  // Background sync when app returns to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && userId && isSupabaseConfigured) {
        syncNow().catch(() => undefined);
      }
    });
    return () => sub.remove();
  }, [syncNow, userId]);

  const queueAndAttemptSync = useCallback(
    async (
      entity: SyncQueueItem['entity'],
      operation: 'upsert' | 'delete',
      payload: Record<string, unknown>
    ) => {
      if (!userId) return;
      const queue = await enqueueSyncItem(userId, entity, operation, payload);
      setSyncStatus((s) => ({ ...s, pendingCount: queue.length }));
      if (isSupabaseConfigured) {
        syncNow().catch(() => undefined);
      }
    },
    [syncNow, userId]
  );

  const addCustomExercise = useCallback(
    async (input: Omit<Exercise, 'id' | 'isCustom' | 'userId'>): Promise<Exercise> => {
      const uid = userId ?? 'guest';
      const id = generateId('ex_custom');
      const created: Exercise = {
        ...input,
        id,
        clientId: id,
        userId: uid,
        isCustom: true,
      };
      const next = [created, ...customExercises];
      setCustomExercises(next);
      if (userId) {
        await writeJson(STORAGE_KEYS.CUSTOM_EXERCISES(userId), next);
        await queueAndAttemptSync('exercise', 'upsert', {
          client_id: created.clientId,
          user_id: userId,
          is_custom: true,
          name: created.name,
          muscle_group: created.muscleGroup,
          category: created.category,
          equipment: created.equipment,
          difficulty: created.difficulty,
          instructions: created.instructions,
          default_sets: created.defaultSets,
          default_reps: created.defaultReps,
          default_weight_kg: created.defaultWeightKg,
          default_duration_sec: created.defaultDurationSec,
          default_rest_sec: created.defaultRestSec,
          met_value: created.metValue,
        });
      }
      return created;
    },
    [customExercises, queueAndAttemptSync, userId]
  );

  const deleteCustomExercise = useCallback(
    async (id: string) => {
      const target = customExercises.find((e) => e.id === id);
      const next = customExercises.filter((e) => e.id !== id);
      setCustomExercises(next);
      if (userId) {
        await writeJson(STORAGE_KEYS.CUSTOM_EXERCISES(userId), next);
        if (target?.clientId) {
          await queueAndAttemptSync('exercise', 'delete', { client_id: target.clientId });
        }
      }
    },
    [customExercises, queueAndAttemptSync, userId]
  );

  const saveRoutine = useCallback(
    async (
      input: Omit<WorkoutRoutine, 'id' | 'clientId' | 'userId' | 'createdAt' | 'updatedAt'> & {
        id?: string;
        clientId?: string;
      }
    ): Promise<WorkoutRoutine> => {
      const now = new Date().toISOString();
      const existing = input.id ? routines.find((r) => r.id === input.id) : undefined;
      const id = existing?.id ?? generateId('routine');
      const saved: WorkoutRoutine = {
        id,
        clientId: existing?.clientId ?? id,
        userId: userId ?? 'guest',
        name: input.name.trim(),
        description: input.description.trim(),
        targetMuscleGroups: input.targetMuscleGroups,
        estimatedDurationMin: input.estimatedDurationMin,
        exercises: input.exercises,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      const next = existing
        ? routines.map((r) => (r.id === saved.id ? saved : r))
        : [saved, ...routines];
      setRoutines(next);
      if (userId) {
        await writeJson(STORAGE_KEYS.ROUTINES(userId), next);
        await queueAndAttemptSync('routine', 'upsert', {
          client_id: saved.clientId,
          user_id: userId,
          name: saved.name,
          description: saved.description,
          target_muscle_groups: saved.targetMuscleGroups,
          estimated_duration_min: saved.estimatedDurationMin,
        });
      }
      return saved;
    },
    [queueAndAttemptSync, routines, userId]
  );

  const deleteRoutine = useCallback(
    async (id: string) => {
      const target = routines.find((r) => r.id === id);
      const next = routines.filter((r) => r.id !== id);
      setRoutines(next);
      if (userId) {
        await writeJson(STORAGE_KEYS.ROUTINES(userId), next);
        if (target?.clientId) {
          await queueAndAttemptSync('routine', 'delete', { client_id: target.clientId });
        }
      }
    },
    [queueAndAttemptSync, routines, userId]
  );

  const updateDailyRecord = useCallback(
    async (dateKey: string, updater: (prev: DailyActivity) => DailyActivity) => {
      const prev = dailyActivities[dateKey] ?? emptyDaily(dateKey);
      const updated = { ...updater(prev), date: dateKey, updatedAt: new Date().toISOString() };
      const nextMap = { ...dailyActivities, [dateKey]: updated };
      setDailyActivities(nextMap);
      if (userId) {
        await writeJson(STORAGE_KEYS.DAILY_ACTIVITIES(userId), nextMap);
        await queueAndAttemptSync('daily_activity', 'upsert', {
          user_id: userId,
          activity_date: dateKey,
          steps: updated.steps,
          walking_distance_m: updated.walkingDistanceM,
          running_distance_m: updated.runningDistanceM,
          active_duration_sec: updated.activeDurationSec,
          estimated_calories: updated.estimatedCalories,
          steps_source: updated.stepsSource,
          distance_source: updated.distanceSource,
          calories_source: updated.caloriesSource,
        });
      }
    },
    [dailyActivities, queueAndAttemptSync, userId]
  );

  const logWorkoutSession = useCallback(
    async (session: WorkoutSession): Promise<{ saved: WorkoutSession; newPrCount: number }> => {
      const uid = userId ?? 'guest';
      const { updatedRecords, newPrCount, flaggedSetIds } = evaluatePersonalRecords(
        uid,
        session,
        personalRecords
      );
      const saved: WorkoutSession = {
        ...session,
        sets: session.sets.map((s) => ({
          ...s,
          isPersonalRecord: flaggedSetIds.has(s.id),
        })),
      };

      const nextSessions = [saved, ...sessions];
      setSessions(nextSessions);
      setPersonalRecords(updatedRecords);

      if (userId) {
        await writeJson(STORAGE_KEYS.WORKOUT_SESSIONS(userId), nextSessions);
        await writeJson(STORAGE_KEYS.PERSONAL_RECORDS(userId), updatedRecords);

        await queueAndAttemptSync('workout_session', 'upsert', {
          client_id: saved.clientId,
          user_id: userId,
          routine_id: saved.routineId,
          name: saved.name,
          started_at: saved.startedAt,
          completed_at: saved.completedAt,
          duration_sec: saved.durationSec,
          total_volume_kg: saved.totalVolumeKg,
          total_sets: saved.totalSets,
          completed_sets: saved.completedSets,
          estimated_calories: saved.estimatedCalories,
          calories_source: saved.caloriesSource,
          notes: saved.notes,
          sets: saved.sets.map((s) => ({
            exercise_id: s.exerciseId,
            exercise_name: s.exerciseName,
            muscle_group: s.muscleGroup,
            set_number: s.setNumber,
            reps: s.reps,
            weight_kg: s.weightKg,
            duration_sec: s.durationSec,
            rest_sec: s.restSec,
            completed: s.completed,
            is_personal_record: s.isPersonalRecord,
            completed_at: s.completedAt,
          })),
        });
      }

      const dateKey = toLocalDateKey(new Date(saved.completedAt ?? saved.startedAt));
      await updateDailyRecord(dateKey, (prev) => ({
        ...prev,
        activeDurationSec: prev.activeDurationSec + saved.durationSec,
        estimatedCalories: prev.estimatedCalories + saved.estimatedCalories,
        caloriesSource: 'estimated',
      }));

      return { saved, newPrCount };
    },
    [personalRecords, queueAndAttemptSync, sessions, updateDailyRecord, userId]
  );

  const saveGpsActivity = useCallback(
    async (activity: GpsActivity) => {
      const next = [activity, ...gpsActivities];
      setGpsActivities(next);
      if (userId) {
        await writeJson(STORAGE_KEYS.GPS_ACTIVITIES(userId), next);
        await queueAndAttemptSync('gps_activity', 'upsert', {
          client_id: activity.clientId,
          user_id: userId,
          activity_type: activity.activityType,
          started_at: activity.startedAt,
          ended_at: activity.endedAt,
          duration_sec: activity.durationSec,
          distance_m: activity.distanceM,
          avg_pace_sec_per_km: activity.avgPaceSecPerKm,
          steps: activity.steps,
          estimated_calories: activity.estimatedCalories,
          route_points: activity.routePoints,
          data_sources: activity.dataSources,
        });
      }

      const dateKey = toLocalDateKey(new Date(activity.startedAt));
      await updateDailyRecord(dateKey, (prev) => ({
        ...prev,
        steps: prev.steps + activity.steps,
        walkingDistanceM:
          activity.activityType === 'run'
            ? prev.walkingDistanceM
            : prev.walkingDistanceM + activity.distanceM,
        runningDistanceM:
          activity.activityType === 'run'
            ? prev.runningDistanceM + activity.distanceM
            : prev.runningDistanceM,
        activeDurationSec: prev.activeDurationSec + activity.durationSec,
        estimatedCalories: prev.estimatedCalories + activity.estimatedCalories,
        distanceSource: 'gps',
        caloriesSource: 'estimated',
      }));
    },
    [gpsActivities, queueAndAttemptSync, updateDailyRecord, userId]
  );

  const syncDeviceSteps = useCallback(async () => {
    const sensorSteps = await readTodayPedometerSteps();
    if (sensorSteps === null) {
      return { steps: null, source: 'unavailable' };
    }
    const dateKey = toLocalDateKey();
    const estDist = estimateDistanceMetersFromSteps(sensorSteps, user?.heightCm ?? null);
    const estCal = estimateCaloriesFromSteps(sensorSteps, user?.weightKg ?? null);
    await updateDailyRecord(dateKey, (prev) => ({
      ...prev,
      steps: Math.max(prev.steps, sensorSteps),
      walkingDistanceM: Math.max(prev.walkingDistanceM, estDist),
      estimatedCalories: Math.max(prev.estimatedCalories, estCal),
      stepsSource: 'measured',
      distanceSource: prev.distanceSource === 'gps' ? 'gps' : 'estimated',
      caloriesSource: 'estimated',
    }));
    return { steps: sensorSteps, source: 'measured' };
  }, [updateDailyRecord, user?.heightCm, user?.weightKg]);

  const addManualSteps = useCallback(
    async (stepsToAdd: number) => {
      if (!Number.isFinite(stepsToAdd) || stepsToAdd <= 0) return;
      const dateKey = toLocalDateKey();
      const addedDist = estimateDistanceMetersFromSteps(stepsToAdd, user?.heightCm ?? null);
      const addedCal = estimateCaloriesFromSteps(stepsToAdd, user?.weightKg ?? null);
      await updateDailyRecord(dateKey, (prev) => ({
        ...prev,
        steps: prev.steps + Math.round(stepsToAdd),
        walkingDistanceM: prev.walkingDistanceM + addedDist,
        estimatedCalories: prev.estimatedCalories + addedCal,
        stepsSource: 'manual',
        distanceSource: prev.distanceSource === 'gps' ? 'gps' : 'estimated',
        caloriesSource: 'estimated',
      }));
    },
    [updateDailyRecord, user?.heightCm, user?.weightKg]
  );

  const saveReminder = useCallback(
    async (
      input: Omit<
        Reminder,
        'id' | 'clientId' | 'userId' | 'notificationIds' | 'createdAt' | 'updatedAt'
      > & { id?: string }
    ): Promise<Reminder> => {
      const now = new Date().toISOString();
      const existing = input.id ? reminders.find((r) => r.id === input.id) : undefined;
      if (existing?.notificationIds.length) {
        await cancelScheduledNotifications(existing.notificationIds);
      }

      const id = existing?.id ?? generateId('rem');
      const base: Reminder = {
        id,
        clientId: existing?.clientId ?? id,
        userId: userId ?? 'guest',
        type: input.type,
        title: input.title.trim(),
        body: input.body.trim(),
        hour: input.hour,
        minute: input.minute,
        daysOfWeek: input.daysOfWeek,
        intervalMinutes: input.intervalMinutes,
        enabled: input.enabled,
        notificationIds: [],
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      const notificationIds = base.enabled ? await scheduleReminderNotifications(base) : [];
      const saved: Reminder = { ...base, notificationIds };

      const next = existing
        ? reminders.map((r) => (r.id === saved.id ? saved : r))
        : [saved, ...reminders];
      setReminders(next);
      if (userId) {
        await writeJson(STORAGE_KEYS.REMINDERS(userId), next);
        await queueAndAttemptSync('reminder', 'upsert', {
          client_id: saved.clientId,
          user_id: userId,
          type: saved.type,
          title: saved.title,
          body: saved.body,
          hour: saved.hour,
          minute: saved.minute,
          days_of_week: saved.daysOfWeek,
          interval_minutes: saved.intervalMinutes,
          enabled: saved.enabled,
        });
      }
      return saved;
    },
    [queueAndAttemptSync, reminders, userId]
  );

  const toggleReminder = useCallback(
    async (id: string, enabled: boolean) => {
      const existing = reminders.find((r) => r.id === id);
      if (!existing) return;
      await saveReminder({
        id: existing.id,
        type: existing.type,
        title: existing.title,
        body: existing.body,
        hour: existing.hour,
        minute: existing.minute,
        daysOfWeek: existing.daysOfWeek,
        intervalMinutes: existing.intervalMinutes,
        enabled,
      });
    },
    [reminders, saveReminder]
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      const existing = reminders.find((r) => r.id === id);
      if (existing?.notificationIds.length) {
        await cancelScheduledNotifications(existing.notificationIds);
      }
      const next = reminders.filter((r) => r.id !== id);
      setReminders(next);
      if (userId) {
        await writeJson(STORAGE_KEYS.REMINDERS(userId), next);
        if (existing?.clientId) {
          await queueAndAttemptSync('reminder', 'delete', { client_id: existing.clientId });
        }
      }
    },
    [queueAndAttemptSync, reminders, userId]
  );

  const allExercises = useMemo(
    () => [...customExercises, ...BUILT_IN_EXERCISES],
    [customExercises]
  );

  const todayKey = toLocalDateKey();
  const todayActivity = dailyActivities[todayKey] ?? emptyDaily(todayKey);

  const streak = useMemo(
    () => calculateWorkoutStreak(sessions, gpsActivities),
    [sessions, gpsActivities]
  );

  const weeklySeries = useMemo(
    () => buildWeeklySeries(dailyActivities, sessions, gpsActivities),
    [dailyActivities, sessions, gpsActivities]
  );

  const monthlySeries = useMemo(
    () => buildMonthlySeries(dailyActivities, sessions, gpsActivities),
    [dailyActivities, sessions, gpsActivities]
  );

  const value = useMemo(
    () => ({
      allExercises,
      customExercises,
      routines,
      sessions,
      gpsActivities,
      dailyActivities,
      todayActivity,
      personalRecords,
      reminders,
      streak,
      weeklySeries,
      monthlySeries,
      syncStatus,
      loadingData,
      addCustomExercise,
      deleteCustomExercise,
      saveRoutine,
      deleteRoutine,
      logWorkoutSession,
      saveGpsActivity,
      syncDeviceSteps,
      addManualSteps,
      saveReminder,
      toggleReminder,
      deleteReminder,
      syncNow,
    }),
    [
      allExercises,
      customExercises,
      routines,
      sessions,
      gpsActivities,
      dailyActivities,
      todayActivity,
      personalRecords,
      reminders,
      streak,
      weeklySeries,
      monthlySeries,
      syncStatus,
      loadingData,
      addCustomExercise,
      deleteCustomExercise,
      saveRoutine,
      deleteRoutine,
      logWorkoutSession,
      saveGpsActivity,
      syncDeviceSteps,
      addManualSteps,
      saveReminder,
      toggleReminder,
      deleteReminder,
      syncNow,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase';
import { MAX_COOP_PARTICIPANTS } from '../data/cameraExercises';
import { readJson, writeJson } from '../services/storage';
import type {
  CoopExercisePlanItem,
  CoopParticipant,
  CoopReaction,
  CoopRoom,
  CoopSessionResult,
} from '../types/phase4';
import { generateId } from '../utils/formatters';
import { useAuth } from './AuthContext';

const HISTORY_KEY = (uid: string) => `pulse_v4:${uid}:coop_history`;

interface CoopContextValue {
  activeRoom: CoopRoom | null;
  history: CoopSessionResult[];
  realtimeState: 'connected' | 'reconnecting' | 'local';
  createRoom: (params: {
    name: string;
    workoutType: string;
    exercises: CoopExercisePlanItem[];
    targetDurationSec: number;
    teamRepGoal: number;
  }) => Promise<{ ok: boolean; room?: CoopRoom; error?: string }>;
  joinRoomByCode: (roomCode: string) => Promise<{ ok: boolean; error?: string }>;
  leaveRoom: () => Promise<void>;
  toggleReady: () => Promise<void>;
  startSession: () => Promise<void>;
  togglePauseSession: () => Promise<void>;
  advanceExercise: () => Promise<void>;
  updateMyProgress: (patch: {
    currentReps?: number;
    cameraActive?: boolean;
    consistencyScore?: number;
    completedExercises?: number;
    isCompleted?: boolean;
  }) => Promise<void>;
  sendReaction: (kind: 'reaction' | 'encouragement', content: string) => Promise<void>;
  completeSession: () => Promise<CoopSessionResult | null>;
}

const CoopContext = createContext<CoopContextValue | null>(null);

export const CoopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? 'local_user';
  const displayName = user?.displayName ?? 'You';

  const [activeRoom, setActiveRoom] = useState<CoopRoom | null>(null);
  const [history, setHistory] = useState<CoopSessionResult[]>([]);
  const [realtimeState, setRealtimeState] = useState<'connected' | 'reconnecting' | 'local'>(
    isSupabaseConfigured ? 'reconnecting' : 'local'
  );

  useEffect(() => {
    readJson<CoopSessionResult[]>(HISTORY_KEY(userId), [])
      .then(setHistory)
      .catch(() => undefined);
  }, [userId]);

  // Subscribe to Supabase Realtime for the active co-op room
  useEffect(() => {
    const supabase = getSupabaseClient();
    const roomId = activeRoom?.id;
    if (!supabase || !roomId) {
      setRealtimeState(isSupabaseConfigured ? 'reconnecting' : 'local');
      return;
    }

    const channel = supabase
      .channel(`coop-room-${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'coop_participants', filter: `room_id=eq.${roomId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown> | undefined;
          if (!row?.user_id) return;
          setActiveRoom((prev) => {
            if (!prev || prev.id !== roomId) return prev;
            const mapped: CoopParticipant = {
              userId: String(row.user_id),
              displayName: String(row.display_name ?? 'Athlete'),
              avatarUrl: (row.avatar_url as string | null) ?? null,
              role: (row.role as CoopParticipant['role']) ?? 'participant',
              isReady: Boolean(row.is_ready),
              cameraActive: Boolean(row.camera_active),
              connectionStatus: (row.connection_status as CoopParticipant['connectionStatus']) ?? 'connected',
              currentReps: Number(row.current_reps ?? 0),
              completedExercises: Number(row.completed_exercises ?? 0),
              progressPct: Number(row.progress_pct ?? 0),
              consistencyScore: Number(row.consistency_score ?? 100),
              isCompleted: Boolean(row.is_completed),
              lastSeenAt: String(row.last_seen_at ?? new Date().toISOString()),
            };
            const exists = prev.participants.some((p) => p.userId === mapped.userId);
            const participants = exists
              ? prev.participants.map((p) => (p.userId === mapped.userId ? mapped : p))
              : [...prev.participants, mapped].slice(0, MAX_COOP_PARTICIPANTS);
            return { ...prev, participants };
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'coop_reactions', filter: `room_id=eq.${roomId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown> | undefined;
          if (!row?.id) return;
          const reaction: CoopReaction = {
            id: String(row.id),
            roomId,
            userId: String(row.user_id),
            displayName: String(row.display_name ?? 'Athlete'),
            kind: (row.kind as CoopReaction['kind']) ?? 'reaction',
            content: String(row.content ?? '🔥'),
            createdAt: String(row.created_at ?? new Date().toISOString()),
          };
          setActiveRoom((prev) =>
            !prev || prev.id !== roomId
              ? prev
              : { ...prev, reactions: [reaction, ...prev.reactions].slice(0, 30) }
          );
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeState('connected');
        else setRealtimeState('reconnecting');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRoom?.id]);

  const createRoom = useCallback<CoopContextValue['createRoom']>(
    async ({ name, workoutType, exercises, targetDurationSec, teamRepGoal }) => {
      if (!name.trim()) return { ok: false, error: 'Room name is required.' };
      if (exercises.length === 0) return { ok: false, error: 'Select at least one exercise.' };

      const roomCode = Math.random().toString(36).slice(2, 8).toUpperCase();
      const now = new Date().toISOString();
      const localId = generateId('coop');

      const hostParticipant: CoopParticipant = {
        userId,
        displayName,
        avatarUrl: user?.avatarUrl ?? null,
        role: 'host',
        isReady: true,
        cameraActive: false,
        connectionStatus: 'connected',
        currentReps: 0,
        completedExercises: 0,
        progressPct: 0,
        consistencyScore: 100,
        isCompleted: false,
        lastSeenAt: now,
      };

      const room: CoopRoom = {
        id: localId,
        hostId: userId,
        name: name.trim(),
        roomCode,
        workoutType,
        exercises,
        currentExerciseIndex: 0,
        targetDurationSec,
        teamRepGoal,
        maxParticipants: MAX_COOP_PARTICIPANTS,
        status: 'lobby',
        startedAt: null,
        endedAt: null,
        participants: [hostParticipant],
        reactions: [],
        createdAt: now,
      };

      const supabase = getSupabaseClient();
      if (supabase && user) {
        const { data, error } = await supabase
          .from('coop_rooms')
          .insert({
            host_id: user.id,
            name: room.name,
            room_code: roomCode,
            workout_type: workoutType,
            exercises,
            target_duration_sec: targetDurationSec,
            team_rep_goal: teamRepGoal,
            max_participants: MAX_COOP_PARTICIPANTS,
            status: 'lobby',
          })
          .select('id')
          .single();

        if (!error && data?.id) {
          room.id = String(data.id);
          await supabase.from('coop_participants').insert({
            room_id: room.id,
            user_id: user.id,
            display_name: displayName,
            role: 'host',
            is_ready: true,
          });
        }
      }

      setActiveRoom(room);
      return { ok: true, room };
    },
    [displayName, user, userId]
  );

  const joinRoomByCode = useCallback<CoopContextValue['joinRoomByCode']>(
    async (roomCode) => {
      const code = roomCode.trim().toUpperCase();
      if (code.length < 4) return { ok: false, error: 'Enter a valid room code.' };

      const supabase = getSupabaseClient();
      if (!supabase || !user) {
        return {
          ok: false,
          error:
            'Connect Supabase (.env) to join remote co-op rooms by code. You can create a solo/local preview room right now.',
        };
      }

      const { data, error } = await supabase
        .from('coop_rooms')
        .select('*')
        .eq('room_code', code)
        .maybeSingle();

      if (error || !data) {
        return { ok: false, error: 'No active co-op room found for that code.' };
      }

      const { error: joinErr } = await supabase.from('coop_participants').upsert(
        {
          room_id: data.id,
          user_id: user.id,
          display_name: displayName,
          role: data.host_id === user.id ? 'host' : 'participant',
          is_ready: false,
          connection_status: 'connected',
        },
        { onConflict: 'room_id,user_id' }
      );
      if (joinErr) return { ok: false, error: joinErr.message };

      setActiveRoom({
        id: String(data.id),
        hostId: String(data.host_id),
        name: String(data.name),
        roomCode: String(data.room_code),
        workoutType: String(data.workout_type),
        exercises: (data.exercises as CoopExercisePlanItem[]) ?? [],
        currentExerciseIndex: Number(data.current_exercise_index ?? 0),
        targetDurationSec: Number(data.target_duration_sec ?? 900),
        teamRepGoal: Number(data.team_rep_goal ?? 100),
        maxParticipants: MAX_COOP_PARTICIPANTS,
        status: (data.status as CoopRoom['status']) ?? 'lobby',
        startedAt: (data.started_at as string | null) ?? null,
        endedAt: (data.ended_at as string | null) ?? null,
        participants: [
          {
            userId: user.id,
            displayName,
            avatarUrl: user.avatarUrl,
            role: data.host_id === user.id ? 'host' : 'participant',
            isReady: false,
            cameraActive: false,
            connectionStatus: 'connected',
            currentReps: 0,
            completedExercises: 0,
            progressPct: 0,
            consistencyScore: 100,
            isCompleted: false,
            lastSeenAt: new Date().toISOString(),
          },
        ],
        reactions: [],
        createdAt: String(data.created_at),
      });
      return { ok: true };
    },
    [displayName, user]
  );

  const leaveRoom = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase && user && activeRoom) {
      await supabase
        .from('coop_participants')
        .delete()
        .eq('room_id', activeRoom.id)
        .eq('user_id', user.id)
        .then(() => undefined, () => undefined);
    }
    setActiveRoom(null);
  }, [activeRoom, user]);

  const toggleReady = useCallback(async () => {
    setActiveRoom((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        participants: prev.participants.map((p) =>
          p.userId === userId ? { ...p, isReady: !p.isReady } : p
        ),
      };
    });
  }, [userId]);

  const startSession = useCallback(async () => {
    const startedAt = new Date().toISOString();
    setActiveRoom((prev) =>
      prev ? { ...prev, status: 'active', startedAt } : prev
    );
    const supabase = getSupabaseClient();
    if (supabase && activeRoom) {
      await supabase
        .from('coop_rooms')
        .update({ status: 'active', started_at: startedAt })
        .eq('id', activeRoom.id)
        .then(() => undefined, () => undefined);
    }
  }, [activeRoom]);

  const togglePauseSession = useCallback(async () => {
    setActiveRoom((prev) => {
      if (!prev) return prev;
      const nextStatus = prev.status === 'paused' ? 'active' : 'paused';
      return { ...prev, status: nextStatus };
    });
  }, []);

  const advanceExercise = useCallback(async () => {
    setActiveRoom((prev) => {
      if (!prev || prev.exercises.length === 0) return prev;
      const nextIdx = (prev.currentExerciseIndex + 1) % prev.exercises.length;
      return { ...prev, currentExerciseIndex: nextIdx };
    });
  }, []);

  const updateMyProgress = useCallback<CoopContextValue['updateMyProgress']>(
    async (patch) => {
      setActiveRoom((prev) => {
        if (!prev) return prev;
        const perPersonGoal = Math.max(
          1,
          Math.ceil(prev.teamRepGoal / Math.max(1, prev.participants.length))
        );
        return {
          ...prev,
          participants: prev.participants.map((p) => {
            if (p.userId !== userId) return p;
            const currentReps = patch.currentReps ?? p.currentReps;
            const progressPct = Math.min(100, Math.round((currentReps / perPersonGoal) * 100));
            return {
              ...p,
              ...patch,
              currentReps,
              progressPct,
              lastSeenAt: new Date().toISOString(),
            };
          }),
        };
      });

      const supabase = getSupabaseClient();
      if (supabase && user && activeRoom) {
        await supabase
          .from('coop_participants')
          .update({
            current_reps: patch.currentReps,
            camera_active: patch.cameraActive,
            consistency_score: patch.consistencyScore,
            completed_exercises: patch.completedExercises,
            is_completed: patch.isCompleted,
            last_seen_at: new Date().toISOString(),
          })
          .eq('room_id', activeRoom.id)
          .eq('user_id', user.id)
          .then(() => undefined, () => undefined);
      }
    },
    [activeRoom, user, userId]
  );

  const sendReaction = useCallback<CoopContextValue['sendReaction']>(
    async (kind, content) => {
      if (!activeRoom) return;
      const reaction: CoopReaction = {
        id: generateId('rx'),
        roomId: activeRoom.id,
        userId,
        displayName,
        kind,
        content,
        createdAt: new Date().toISOString(),
      };
      setActiveRoom((prev) =>
        prev ? { ...prev, reactions: [reaction, ...prev.reactions].slice(0, 30) } : prev
      );
      const supabase = getSupabaseClient();
      if (supabase && user) {
        await supabase
          .from('coop_reactions')
          .insert({
            room_id: activeRoom.id,
            user_id: user.id,
            display_name: displayName,
            kind,
            content,
          })
          .then(() => undefined, () => undefined);
      }
    },
    [activeRoom, displayName, user, userId]
  );

  const completeSession = useCallback(async () => {
    if (!activeRoom) return null;
    const endedAt = new Date().toISOString();
    const durationSec = activeRoom.startedAt
      ? Math.max(1, Math.round((Date.now() - new Date(activeRoom.startedAt).getTime()) / 1000))
      : 0;
    const teamTotalReps = activeRoom.participants.reduce((s, p) => s + p.currentReps, 0);

    const result: CoopSessionResult = {
      id: generateId('res'),
      roomId: activeRoom.id,
      roomName: activeRoom.name,
      workoutType: activeRoom.workoutType,
      durationSec,
      teamTotalReps,
      teamRepGoal: activeRoom.teamRepGoal,
      participantCount: activeRoom.participants.length,
      participantSummaries: activeRoom.participants.map((p) => ({
        userId: p.userId,
        displayName: p.displayName,
        reps: p.currentReps,
        progressPct: p.progressPct,
        consistencyScore: p.consistencyScore,
      })),
      verified: true,
      completedAt: endedAt,
    };

    const nextHistory = [result, ...history].slice(0, 50);
    setHistory(nextHistory);
    await writeJson(HISTORY_KEY(userId), nextHistory);
    setActiveRoom((prev) => (prev ? { ...prev, status: 'completed', endedAt } : prev));
    return result;
  }, [activeRoom, history, userId]);

  const value = useMemo(
    () => ({
      activeRoom,
      history,
      realtimeState,
      createRoom,
      joinRoomByCode,
      leaveRoom,
      toggleReady,
      startSession,
      togglePauseSession,
      advanceExercise,
      updateMyProgress,
      sendReaction,
      completeSession,
    }),
    [
      activeRoom,
      history,
      realtimeState,
      createRoom,
      joinRoomByCode,
      leaveRoom,
      toggleReady,
      startSession,
      togglePauseSession,
      advanceExercise,
      updateMyProgress,
      sendReaction,
      completeSession,
    ]
  );

  return <CoopContext.Provider value={value}>{children}</CoopContext.Provider>;
};

export function useCoop(): CoopContextValue {
  const ctx = useContext(CoopContext);
  if (!ctx) throw new Error('useCoop must be used within CoopProvider');
  return ctx;
}

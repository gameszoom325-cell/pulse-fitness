import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import {
  speakCue,
  stopVoiceCues,
  triggerLightHaptic,
  triggerRestCompleteCue,
  triggerSuccessHaptic,
} from '../../services/feedback';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type {
  Exercise,
  LiveWorkoutExerciseBlock,
  WorkoutSession,
  WorkoutSetLog,
} from '../../types/database';
import type { RootStackParamList } from '../../types/navigation';
import {
  calculateWorkoutVolumeKg,
  displayToKg,
  estimateCaloriesFromMET,
  kgToDisplay,
} from '../../utils/calculations';
import { formatDuration, generateId } from '../../utils/formatters';

function buildSetsFromDefaults(ex: Exercise, count: number, reps: number, weightKg: number, durationSec: number, restSec: number): WorkoutSetLog[] {
  return Array.from({ length: Math.max(1, count) }, (_, i) => ({
    id: generateId(`set_${i}`),
    exerciseId: ex.id,
    exerciseName: ex.name,
    muscleGroup: ex.muscleGroup,
    setNumber: i + 1,
    reps,
    weightKg,
    durationSec,
    restSec,
    completed: false,
    isPersonalRecord: false,
    completedAt: null,
  }));
}

export const LiveWorkoutScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { allExercises, logWorkoutSession } = useData();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'LiveWorkout'>>();

  const weightUnit = user?.weightUnit ?? 'kg';
  const routine = route.params?.routine;
  const quickExercises = route.params?.quickExercises;
  const workoutName = routine?.name ?? route.params?.name ?? 'Live Workout';

  const initialBlocks = useMemo<LiveWorkoutExerciseBlock[]>(() => {
    if (routine) {
      return routine.exercises.map((item) => {
        const found =
          allExercises.find((e) => e.id === item.exerciseId) ??
          ({
            id: item.exerciseId,
            isCustom: false,
            name: item.exerciseName,
            muscleGroup: item.muscleGroup,
            category: 'Weight Training',
            equipment: 'General',
            difficulty: 'beginner',
            instructions: '',
            defaultSets: item.sets,
            defaultReps: item.reps,
            defaultWeightKg: item.weightKg,
            defaultDurationSec: item.durationSec,
            defaultRestSec: item.restSec,
            metValue: 5.5,
          } as Exercise);
        return {
          exercise: found,
          sets: buildSetsFromDefaults(
            found,
            item.sets,
            item.reps,
            item.weightKg,
            item.durationSec,
            item.restSec
          ),
        };
      });
    }
    if (quickExercises?.length) {
      return quickExercises.map((ex) => ({
        exercise: ex,
        sets: buildSetsFromDefaults(
          ex,
          ex.defaultSets,
          ex.defaultReps,
          ex.defaultWeightKg,
          ex.defaultDurationSec,
          ex.defaultRestSec
        ),
      }));
    }
    return [];
  }, [allExercises, quickExercises, routine]);

  const [blocks, setBlocks] = useState<LiveWorkoutExerciseBlock[]>(initialBlocks);
  const [activeIndex, setActiveIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [search, setSearch] = useState('');
  const startedAtRef = useRef(new Date().toISOString());

  useEffect(() => {
    activateKeepAwakeAsync('pulse-live-workout').catch(() => undefined);
    return () => {
      deactivateKeepAwake('pulse-live-workout');
      stopVoiceCues();
    };
  }, []);

  // Workout duration timer
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [paused]);

  // Rest countdown timer with sound, voice cues, and vibration feedback
  useEffect(() => {
    if (restRemaining === null) return;
    if (restRemaining <= 0) {
      triggerRestCompleteCue({ haptics: hapticsEnabled, voice: voiceEnabled, sound: true });
      setRestRemaining(null);
      return;
    }
    const t = setTimeout(() => {
      setRestRemaining((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => clearTimeout(t);
  }, [hapticsEnabled, restRemaining, voiceEnabled]);

  const activeBlock = blocks[activeIndex];

  const toggleSetComplete = (blockIdx: number, setIdx: number) => {
    setBlocks((prev) =>
      prev.map((block, bi) => {
        if (bi !== blockIdx) return block;
        return {
          ...block,
          sets: block.sets.map((s, si) => {
            if (si !== setIdx) return s;
            const completing = !s.completed;
            if (completing) {
              triggerSuccessHaptic(hapticsEnabled);
              if (s.restSec > 0) {
                setRestRemaining(s.restSec);
                speakCue(`Set complete. Rest for ${s.restSec} seconds.`, voiceEnabled);
              }
            }
            return {
              ...s,
              completed: completing,
              completedAt: completing ? new Date().toISOString() : null,
            };
          }),
        };
      })
    );
  };

  const updateSetField = (
    blockIdx: number,
    setIdx: number,
    field: 'reps' | 'weightKg',
    rawValue: string
  ) => {
    const parsed = Number(rawValue);
    const num = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    const storedVal = field === 'weightKg' ? displayToKg(num, weightUnit) : Math.round(num);
    setBlocks((prev) =>
      prev.map((b, bi) =>
        bi !== blockIdx
          ? b
          : {
              ...b,
              sets: b.sets.map((s, si) =>
                si !== setIdx ? s : { ...s, [field]: storedVal }
              ),
            }
      )
    );
  };

  const addSet = (blockIdx: number) => {
    triggerLightHaptic(hapticsEnabled);
    setBlocks((prev) =>
      prev.map((b, bi) => {
        if (bi !== blockIdx) return b;
        const last = b.sets[b.sets.length - 1];
        const nextSet: WorkoutSetLog = {
          id: generateId('set'),
          exerciseId: b.exercise.id,
          exerciseName: b.exercise.name,
          muscleGroup: b.exercise.muscleGroup,
          setNumber: b.sets.length + 1,
          reps: last?.reps ?? b.exercise.defaultReps,
          weightKg: last?.weightKg ?? b.exercise.defaultWeightKg,
          durationSec: last?.durationSec ?? b.exercise.defaultDurationSec,
          restSec: last?.restSec ?? b.exercise.defaultRestSec,
          completed: false,
          isPersonalRecord: false,
          completedAt: null,
        };
        return { ...b, sets: [...b.sets, nextSet] };
      })
    );
  };

  const removeLastSet = (blockIdx: number) => {
    setBlocks((prev) =>
      prev.map((b, bi) =>
        bi !== blockIdx || b.sets.length <= 1
          ? b
          : { ...b, sets: b.sets.slice(0, -1) }
      )
    );
  };

  const addExerciseBlock = (ex: Exercise) => {
    const nextBlock: LiveWorkoutExerciseBlock = {
      exercise: ex,
      sets: buildSetsFromDefaults(
        ex,
        ex.defaultSets,
        ex.defaultReps,
        ex.defaultWeightKg,
        ex.defaultDurationSec,
        ex.defaultRestSec
      ),
    };
    setBlocks((prev) => {
      const updated = [...prev, nextBlock];
      setActiveIndex(updated.length - 1);
      return updated;
    });
    setShowAddModal(false);
    setSearch('');
  };

  const skipExercise = () => {
    if (blocks.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % blocks.length);
    setRestRemaining(null);
  };

  const finishWorkout = async () => {
    const allSets = blocks.flatMap((b) => b.sets);
    const completedSets = allSets.filter((s) => s.completed);
    if (completedSets.length === 0) {
      Alert.alert(
        'No Completed Sets',
        'Discard this empty workout?',
        [
          { text: 'Keep Going', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => navigation.goBack() },
        ]
      );
      return;
    }

    const avgMet =
      blocks.length > 0
        ? blocks.reduce((sum, b) => sum + b.exercise.metValue, 0) / blocks.length
        : 5.5;

    const clientId = generateId('ws');
    const session: WorkoutSession = {
      id: clientId,
      clientId,
      userId: user?.id ?? 'guest',
      routineId: routine?.id ?? null,
      name: workoutName,
      startedAt: startedAtRef.current,
      completedAt: new Date().toISOString(),
      durationSec: elapsedSec,
      totalVolumeKg: calculateWorkoutVolumeKg({ sets: allSets }),
      totalSets: allSets.length,
      completedSets: completedSets.length,
      estimatedCalories: estimateCaloriesFromMET(avgMet, user?.weightKg ?? null, elapsedSec),
      caloriesSource: 'estimated',
      notes: '',
      sets: allSets,
    };

    const { saved, newPrCount } = await logWorkoutSession(session);
    speakCue('Workout complete. Great job!', voiceEnabled);
    navigation.replace('WorkoutSummary', { session: saved, newPrCount });
  };

  const filteredEx = allExercises
    .filter(
      (e) =>
        !search.trim() ||
        e.name.toLowerCase().includes(search.toLowerCase()) ||
        e.muscleGroup.toLowerCase().includes(search.toLowerCase())
    )
    .slice(0, 25);

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        {/* Minimalist Live Top Bar */}
        <View style={[styles.topBar, { borderBottomColor: colors.divider }]}>
          <TouchableOpacity onPress={() => setPaused((p) => !p)} style={styles.topIcon}>
            <Ionicons
              name={paused ? 'play-circle-outline' : 'pause-circle-outline'}
              size={28}
              color={colors.text}
            />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[styles.timer, { color: paused ? colors.warning : colors.text }]}>
              {formatDuration(elapsedSec)}
            </Text>
            <Text style={[styles.topName, { color: colors.textMuted }]}>
              {paused ? 'PAUSED' : workoutName}
            </Text>
          </View>
          <TouchableOpacity onPress={finishWorkout} style={[styles.finishPill, { backgroundColor: colors.accent }]}>
            <Text style={[styles.finishText, { color: colors.accentText }]}>Finish</Text>
          </TouchableOpacity>
        </View>

        {/* Feedback toggles + manual rest trigger */}
        <View style={styles.quickBar}>
          <TouchableOpacity
            onPress={() => setVoiceEnabled((v) => !v)}
            style={[styles.miniToggle, { backgroundColor: voiceEnabled ? colors.accentSoft : colors.surface }]}
          >
            <Ionicons name={voiceEnabled ? 'volume-high' : 'volume-mute'} size={16} color={voiceEnabled ? colors.accent : colors.textMuted} />
            <Text style={[styles.miniLabel, { color: voiceEnabled ? colors.accent : colors.textMuted }]}>Voice</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setHapticsEnabled((h) => !h)}
            style={[styles.miniToggle, { backgroundColor: hapticsEnabled ? colors.accentSoft : colors.surface }]}
          >
            <Ionicons name="phone-portrait-outline" size={16} color={hapticsEnabled ? colors.accent : colors.textMuted} />
            <Text style={[styles.miniLabel, { color: hapticsEnabled ? colors.accent : colors.textMuted }]}>Vibe</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setRestRemaining(60)}
            style={[styles.miniToggle, { backgroundColor: colors.surface }]}
          >
            <Ionicons name="timer-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.miniLabel, { color: colors.textSecondary }]}>+60s Rest</Text>
          </TouchableOpacity>
        </View>

        {/* Rest Timer Banner */}
        {restRemaining !== null ? (
          <View style={[styles.restBanner, { backgroundColor: colors.accentSoft }]}>
            <View>
              <Text style={[styles.restLabel, { color: colors.accent }]}>REST TIMER</Text>
              <Text style={[styles.restTime, { color: colors.text }]}>
                {formatDuration(restRemaining)}
              </Text>
            </View>
            <View style={styles.restActions}>
              <TouchableOpacity
                onPress={() => setRestRemaining((r) => (r ?? 0) + 30)}
                style={[styles.restBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>+30s</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setRestRemaining(null)}
                style={[styles.restBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={{ color: colors.accentText, fontWeight: '600' }}>Skip</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {blocks.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={[TYPOGRAPHY.section, { color: colors.text, marginBottom: 8 }]}>
                Add your first exercise
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, textAlign: 'center', marginBottom: 20 }]}>
                Build your session as you go with automatic rest timers and PR tracking.
              </Text>
              <Button title="Add Exercise" onPress={() => setShowAddModal(true)} />
            </View>
          ) : (
            <>
              {/* Exercise switcher pills */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.exTabs}>
                {blocks.map((b, i) => (
                  <TouchableOpacity
                    key={`${b.exercise.id}_${i}`}
                    onPress={() => setActiveIndex(i)}
                    style={[
                      styles.exTab,
                      { backgroundColor: i === activeIndex ? colors.accent : colors.surface },
                    ]}
                  >
                    <Text
                      style={{
                        color: i === activeIndex ? colors.accentText : colors.textSecondary,
                        fontSize: 13,
                        fontWeight: '600',
                      }}
                    >
                      {b.exercise.name}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={() => setShowAddModal(true)}
                  style={[styles.exTab, { backgroundColor: colors.surfaceElevated }]}
                >
                  <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600' }}>
                    + Exercise
                  </Text>
                </TouchableOpacity>
              </ScrollView>

              {activeBlock ? (
                <View>
                  <View style={styles.activeHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.accent }]}>
                        {activeBlock.exercise.muscleGroup}
                      </Text>
                      <Text style={[TYPOGRAPHY.title, { color: colors.text, marginTop: 2 }]}>
                        {activeBlock.exercise.name}
                      </Text>
                    </View>
                    {blocks.length > 1 ? (
                      <TouchableOpacity onPress={skipExercise} style={styles.skipBtn}>
                        <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Skip</Text>
                        <Ionicons name="play-skip-forward" size={16} color={colors.textSecondary} />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {/* Sets Header */}
                  <View style={[styles.setHeader, { borderBottomColor: colors.divider }]}>
                    <Text style={[styles.colSet, { color: colors.textMuted }]}>SET</Text>
                    <Text style={[styles.colInput, { color: colors.textMuted }]}>
                      {weightUnit.toUpperCase()}
                    </Text>
                    <Text style={[styles.colInput, { color: colors.textMuted }]}>REPS</Text>
                    <Text style={[styles.colCheck, { color: colors.textMuted }]}>DONE</Text>
                  </View>

                  {activeBlock.sets.map((s, si) => (
                    <View
                      key={s.id}
                      style={[
                        styles.setRow,
                        {
                          borderBottomColor: colors.divider,
                          opacity: s.completed ? 0.72 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.colSet, styles.setNum, { color: colors.text }]}>
                        {s.setNumber}
                      </Text>
                      <TextInput
                        keyboardType="decimal-pad"
                        defaultValue={
                          s.weightKg > 0 ? String(kgToDisplay(s.weightKg, weightUnit)) : ''
                        }
                        placeholder="0"
                        placeholderTextColor={colors.textMuted}
                        onChangeText={(val) => updateSetField(activeIndex, si, 'weightKg', val)}
                        style={[
                          styles.numInput,
                          { backgroundColor: colors.surface, color: colors.text },
                        ]}
                      />
                      <TextInput
                        keyboardType="number-pad"
                        defaultValue={s.reps > 0 ? String(s.reps) : ''}
                        placeholder="0"
                        placeholderTextColor={colors.textMuted}
                        onChangeText={(val) => updateSetField(activeIndex, si, 'reps', val)}
                        style={[
                          styles.numInput,
                          { backgroundColor: colors.surface, color: colors.text },
                        ]}
                      />
                      <TouchableOpacity
                        onPress={() => toggleSetComplete(activeIndex, si)}
                        style={[
                          styles.checkCircle,
                          {
                            backgroundColor: s.completed ? colors.accent : colors.surface,
                          },
                        ]}
                      >
                        <Ionicons
                          name="checkmark"
                          size={20}
                          color={s.completed ? colors.accentText : colors.textMuted}
                        />
                      </TouchableOpacity>
                    </View>
                  ))}

                  <View style={styles.setButtonsRow}>
                    <Button
                      title="+ Add Set"
                      variant="secondary"
                      onPress={() => addSet(activeIndex)}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="− Remove Set"
                      variant="ghost"
                      disabled={activeBlock.sets.length <= 1}
                      onPress={() => removeLastSet(activeIndex)}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              ) : null}
            </>
          )}
        </ScrollView>

        {/* Add Exercise Modal */}
        <Modal visible={showAddModal} animationType="slide" transparent>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: colors.backgroundSecondary }]}>
              <View style={styles.modalHeader}>
                <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>Add Exercise</Text>
                <TouchableOpacity onPress={() => setShowAddModal(false)}>
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <Input placeholder="Search exercises..." value={search} onChangeText={setSearch} />
              <ScrollView>
                {filteredEx.map((ex) => (
                  <TouchableOpacity
                    key={ex.id}
                    onPress={() => addExerciseBlock(ex)}
                    style={[styles.pickRow, { borderBottomColor: colors.divider }]}
                  >
                    <View>
                      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>
                        {ex.name}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                        {ex.muscleGroup} · {ex.category}
                      </Text>
                    </View>
                    <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topIcon: { padding: 4 },
  timer: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5 },
  topName: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  finishPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  finishText: { fontSize: 14, fontWeight: '700' },
  quickBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
  },
  miniToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  miniLabel: { fontSize: 12, fontWeight: '600' },
  restBanner: {
    marginHorizontal: SPACING.lg,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  restLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  restTime: { fontSize: 26, fontWeight: '700' },
  restActions: { flexDirection: 'row', gap: 8 },
  restBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 48 },
  emptyWrap: { alignItems: 'center', paddingVertical: 80, paddingHorizontal: 20 },
  exTabs: { gap: 8, paddingVertical: 12 },
  exTab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  activeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.md,
  },
  skipBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 },
  setHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  colSet: { width: 42, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  colInput: { flex: 1, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  colCheck: { width: 48, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  setNum: { fontSize: 16, fontWeight: '700' },
  numInput: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
  },
  checkCircle: {
    width: 48,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setButtonsRow: { flexDirection: 'row', gap: 10, marginTop: SPACING.lg },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: SPACING.lg,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

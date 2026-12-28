import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { Input } from '../../components/Input';
import { EXERCISE_CATEGORIES, MUSCLE_GROUPS } from '../../config/constants';
import { useData } from '../../context/DataContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { Difficulty, ExerciseCategory, MuscleGroup } from '../../types/database';
import type { RootStackParamList } from '../../types/navigation';
import { validateExerciseInput } from '../../utils/validation';

export const WorkoutsScreen: React.FC = () => {
  const { colors } = useTheme();
  const { allExercises, routines, addCustomExercise, deleteRoutine } = useData();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [section, setSection] = useState<'routines' | 'library'>('routines');
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<ExerciseCategory | 'All'>('All');

  // Custom Exercise Modal state
  const [showModal, setShowModal] = useState(false);
  const [exName, setExName] = useState('');
  const [exMuscle, setExMuscle] = useState<MuscleGroup>('Chest');
  const [exCat, setExCat] = useState<ExerciseCategory>('Weight Training');
  const [exEquip, setExEquip] = useState('Dumbbells');
  const [exDiff, setExDiff] = useState<Difficulty>('beginner');
  const [exInst, setExInst] = useState('');
  const [exSets, setExSets] = useState('3');
  const [exReps, setExReps] = useState('10');
  const [exRest, setExRest] = useState('60');
  const [exError, setExError] = useState<string | null>(null);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (muscleFilter !== 'All' && ex.muscleGroup !== muscleFilter) return false;
      if (categoryFilter !== 'All' && ex.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [allExercises, muscleFilter, categoryFilter, search]);

  const handleCreateExercise = async () => {
    const sets = Number(exSets);
    const reps = Number(exReps);
    const rest = Number(exRest);
    const err = validateExerciseInput({
      name: exName,
      defaultSets: sets,
      defaultReps: reps,
      defaultRestSec: rest,
    });
    if (err) {
      setExError(err);
      return;
    }
    await addCustomExercise({
      name: exName.trim(),
      muscleGroup: exMuscle,
      category: exCat,
      equipment: exEquip.trim() || 'None',
      difficulty: exDiff,
      instructions: exInst.trim() || 'Perform with controlled form and steady breathing.',
      defaultSets: sets,
      defaultReps: reps,
      defaultWeightKg: 0,
      defaultDurationSec: reps === 0 ? 45 : 0,
      defaultRestSec: rest,
      metValue: exCat === 'Cardio' ? 8 : exCat === 'Yoga' ? 3 : 5.5,
    });
    setShowModal(false);
    setExName('');
    setExInst('');
    setExError(null);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={[TYPOGRAPHY.title, { color: colors.text }]}>Workouts</Text>
            <TouchableOpacity
              onPress={() =>
                section === 'routines'
                  ? navigation.navigate('RoutineBuilder', {})
                  : setShowModal(true)
              }
              style={[styles.addPill, { backgroundColor: colors.accentSoft }]}
            >
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text style={[styles.addPillText, { color: colors.accent }]}>
                {section === 'routines' ? 'New Routine' : 'Custom Exercise'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Segmented Switch */}
          <View style={[styles.segment, { backgroundColor: colors.surface }]}>
            {(['routines', 'library'] as const).map((s) => {
              const active = section === s;
              return (
                <TouchableOpacity
                  key={s}
                  onPress={() => setSection(s)}
                  style={[
                    styles.segItem,
                    active && { backgroundColor: colors.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.segText,
                      { color: active ? colors.accentText : colors.textSecondary },
                    ]}
                  >
                    {s === 'routines' ? 'My Routines' : `Exercises (${allExercises.length})`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {section === 'routines' ? (
            <View>
              <TouchableOpacity
                onPress={() => navigation.navigate('LiveCameraWorkout')}
                style={[styles.aiBanner, { backgroundColor: colors.accentSoft }]}
              >
                <View style={[styles.aiIcon, { backgroundColor: colors.accent }]}>
                  <Ionicons name="videocam" size={20} color={colors.accentText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
                    LIVE AI TRACKING
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                    7 exercises · Camera form preview & pose rep engine
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.accent} />
              </TouchableOpacity>

              <Button
                title="Start Empty Live Workout"
                onPress={() => navigation.navigate('LiveWorkout', { name: 'Quick Workout' })}
                style={{ marginBottom: SPACING.lg }}
              />

              {routines.length === 0 ? (
                <EmptyState
                  icon="barbell-outline"
                  title="No custom routines yet"
                  description="Build your first workout template from the searchable exercise library."
                  actionLabel="Create Routine"
                  onAction={() => navigation.navigate('RoutineBuilder', {})}
                />
              ) : (
                routines.map((rt) => (
                  <View
                    key={rt.id}
                    style={[styles.routineRow, { borderBottomColor: colors.divider }]}
                  >
                    <TouchableOpacity
                      style={{ flex: 1 }}
                      onPress={() => navigation.navigate('LiveWorkout', { routine: rt })}
                    >
                      <Text style={[styles.routineTitle, { color: colors.text }]}>{rt.name}</Text>
                      <Text style={[styles.routineSub, { color: colors.textMuted }]}>
                        {rt.exercises.length} exercises · ~{rt.estimatedDurationMin} min
                      </Text>
                      {rt.targetMuscleGroups.length > 0 ? (
                        <Text style={[styles.routineMuscles, { color: colors.accent }]}>
                          {rt.targetMuscleGroups.slice(0, 3).join(' · ')}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                    <View style={styles.routineActions}>
                      <TouchableOpacity
                        onPress={() => navigation.navigate('RoutineBuilder', { routine: rt })}
                        style={styles.iconBtn}
                      >
                        <Ionicons name="create-outline" size={20} color={colors.textSecondary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Delete Routine', `Delete "${rt.name}"?`, [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Delete', style: 'destructive', onPress: () => deleteRoutine(rt.id) },
                          ])
                        }
                        style={styles.iconBtn}
                      >
                        <Ionicons name="trash-outline" size={19} color={colors.danger} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigation.navigate('LiveWorkout', { routine: rt })}
                        style={[styles.playBtn, { backgroundColor: colors.accent }]}
                      >
                        <Ionicons name="play" size={16} color={colors.accentText} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : (
            <View>
              <Input
                placeholder="Search exercises, muscles, equipment..."
                value={search}
                onChangeText={setSearch}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {(['All', ...MUSCLE_GROUPS] as const).map((m) => {
                  const active = muscleFilter === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setMuscleFilter(m)}
                      style={[
                        styles.chip,
                        { backgroundColor: active ? colors.accent : colors.surface },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? colors.accentText : colors.textSecondary },
                        ]}
                      >
                        {m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.chipsScroll, { marginBottom: SPACING.md }]}
              >
                {(['All', ...EXERCISE_CATEGORIES] as const).map((c) => {
                  const active = categoryFilter === c;
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setCategoryFilter(c)}
                      style={[
                        styles.chipSmall,
                        {
                          borderColor: active ? colors.accent : colors.divider,
                          backgroundColor: active ? colors.accentSoft : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? colors.accent : colors.textMuted },
                        ]}
                      >
                        {c}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {filteredExercises.length === 0 ? (
                <EmptyState
                  icon="search-outline"
                  title="No matching exercises"
                  description="Try clearing filters or create your own custom exercise."
                  actionLabel="Create Custom Exercise"
                  onAction={() => setShowModal(true)}
                />
              ) : (
                filteredExercises.map((ex) => (
                  <TouchableOpacity
                    key={ex.id}
                    onPress={() => navigation.navigate('ExerciseDetail', { exercise: ex })}
                    style={[styles.exRow, { borderBottomColor: colors.divider }]}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={styles.exTitleLine}>
                        <Text style={[styles.exTitle, { color: colors.text }]}>{ex.name}</Text>
                        {ex.isCustom ? (
                          <Text style={[styles.customTag, { color: colors.accent }]}>Custom</Text>
                        ) : null}
                      </View>
                      <Text style={[styles.exSub, { color: colors.textMuted }]}>
                        {ex.muscleGroup} · {ex.category} · {ex.equipment}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </ScrollView>

        {/* Custom Exercise Creation Modal */}
        <Modal visible={showModal} animationType="slide" transparent>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: colors.backgroundSecondary }]}>
              <View style={styles.modalHeader}>
                <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>
                  New Custom Exercise
                </Text>
                <TouchableOpacity onPress={() => setShowModal(false)}>
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                <Input label="Name" value={exName} onChangeText={setExName} placeholder="e.g. Bulgarian Split Squat" />
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Muscle Group</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
                  {MUSCLE_GROUPS.map((m) => (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setExMuscle(m)}
                      style={[styles.chip, { backgroundColor: exMuscle === m ? colors.accent : colors.surface }]}
                    >
                      <Text style={[styles.chipText, { color: exMuscle === m ? colors.accentText : colors.textSecondary }]}>{m}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Category</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
                  {EXERCISE_CATEGORIES.map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setExCat(c)}
                      style={[styles.chip, { backgroundColor: exCat === c ? colors.accent : colors.surface }]}
                    >
                      <Text style={[styles.chipText, { color: exCat === c ? colors.accentText : colors.textSecondary }]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Input label="Equipment" value={exEquip} onChangeText={setExEquip} placeholder="None, Dumbbells, Barbell..." />

                <View style={styles.diffRow}>
                  {(['beginner', 'intermediate', 'advanced'] as Difficulty[]).map((d) => (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setExDiff(d)}
                      style={[
                        styles.diffPill,
                        { backgroundColor: exDiff === d ? colors.accentSoft : colors.surface },
                      ]}
                    >
                      <Text style={{ color: exDiff === d ? colors.accent : colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                        {d}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.tripleRow}>
                  <View style={{ flex: 1 }}>
                    <Input label="Sets" value={exSets} onChangeText={setExSets} keyboardType="number-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input label="Reps" value={exReps} onChangeText={setExReps} keyboardType="number-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input label="Rest (s)" value={exRest} onChangeText={setExRest} keyboardType="number-pad" />
                  </View>
                </View>

                <Input
                  label="Instructions"
                  value={exInst}
                  onChangeText={setExInst}
                  placeholder="Form cues and breathing notes..."
                  multiline
                  style={{ minHeight: 76, textAlignVertical: 'top', paddingTop: 12 }}
                />

                {exError ? <Text style={{ color: colors.danger, marginBottom: 10 }}>{exError}</Text> : null}

                <Button title="Save Exercise" onPress={handleCreateExercise} />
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
  scroll: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: 110,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    marginBottom: SPACING.md,
  },
  aiIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addPillText: { fontSize: 13, fontWeight: '600' },
  segment: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  segItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
  },
  segText: { fontSize: 14, fontWeight: '600' },
  routineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  routineTitle: { fontSize: 16, fontWeight: '600' },
  routineSub: { fontSize: 13, marginTop: 3 },
  routineMuscles: { fontSize: 12, fontWeight: '500', marginTop: 4 },
  routineActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: { padding: 8 },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  chipsScroll: { gap: 8, paddingBottom: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  chipSmall: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  exTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exTitle: { fontSize: 15, fontWeight: '600' },
  customTag: { fontSize: 11, fontWeight: '700' },
  exSub: { fontSize: 13, marginTop: 3 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: SPACING.lg,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  diffRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  diffPill: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  tripleRow: { flexDirection: 'row', gap: 10 },
});

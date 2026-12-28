import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useData } from '../../context/DataContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { Exercise, MuscleGroup, RoutineExerciseItem } from '../../types/database';
import type { RootStackParamList } from '../../types/navigation';
import { generateId } from '../../utils/formatters';
import { validateRoutineInput } from '../../utils/validation';

export const RoutineBuilderScreen: React.FC = () => {
  const { colors } = useTheme();
  const { allExercises, saveRoutine } = useData();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'RoutineBuilder'>>();
  const editing = route.params?.routine;

  const [name, setName] = useState(editing?.name ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [items, setItems] = useState<RoutineExerciseItem[]>(editing?.exercises ?? []);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allExercises
      .filter(
        (ex) =>
          !q ||
          ex.name.toLowerCase().includes(q) ||
          ex.muscleGroup.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [allExercises, search]);

  const addExercise = (ex: Exercise) => {
    setItems((prev) => [
      ...prev,
      {
        id: generateId('re'),
        exerciseId: ex.id,
        exerciseName: ex.name,
        muscleGroup: ex.muscleGroup,
        sortOrder: prev.length,
        sets: ex.defaultSets,
        reps: ex.defaultReps,
        weightKg: ex.defaultWeightKg,
        durationSec: ex.defaultDurationSec,
        restSec: ex.defaultRestSec,
      },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSave = async () => {
    const err = validateRoutineInput(name, items.length);
    if (err) {
      setError(err);
      return;
    }
    const targetMuscles = Array.from(
      new Set(items.map((i) => i.muscleGroup))
    ) as MuscleGroup[];
    const estMinutes = Math.max(
      10,
      Math.round(
        items.reduce((sum, i) => sum + i.sets * (45 + i.restSec), 0) / 60
      )
    );
    await saveRoutine({
      id: editing?.id,
      clientId: editing?.clientId,
      name,
      description,
      targetMuscleGroups: targetMuscles,
      estimatedDurationMin: estMinutes,
      exercises: items.map((item, idx) => ({ ...item, sortOrder: idx })),
    });
    navigation.goBack();
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="close" size={26} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>
            {editing ? 'Edit Routine' : 'New Routine'}
          </Text>
          <TouchableOpacity onPress={handleSave}>
            <Text style={[styles.saveText, { color: colors.accent }]}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Input
            label="Routine Name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Push Day A"
          />
          <Input
            label="Notes (optional)"
            value={description}
            onChangeText={setDescription}
            placeholder="Focus, tempo, or warm-up reminders..."
          />

          {error ? <Text style={{ color: colors.danger, marginBottom: 12 }}>{error}</Text> : null}

          <Text style={[TYPOGRAPHY.section, styles.sectionTitle, { color: colors.text }]}>
            Selected Exercises ({items.length})
          </Text>
          {items.length === 0 ? (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginBottom: 14 }]}>
              Tap exercises below to add them to this routine.
            </Text>
          ) : (
            items.map((item, idx) => (
              <View
                key={item.id}
                style={[styles.selectedRow, { borderBottomColor: colors.divider }]}
              >
                <Text style={[styles.idx, { color: colors.accent }]}>{idx + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.exName, { color: colors.text }]}>{item.exerciseName}</Text>
                  <Text style={[styles.exMeta, { color: colors.textMuted }]}>
                    {item.sets} sets · {item.reps > 0 ? `${item.reps} reps` : `${item.durationSec}s`} · Rest {item.restSec}s
                  </Text>
                </View>
                <TouchableOpacity onPress={() => removeItem(item.id)}>
                  <Ionicons name="remove-circle-outline" size={22} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}

          <Text style={[TYPOGRAPHY.section, styles.sectionTitle, { color: colors.text, marginTop: SPACING.lg }]}>
            Add Exercises
          </Text>
          <Input
            placeholder="Search library..."
            value={search}
            onChangeText={setSearch}
          />
          {filtered.map((ex) => (
            <TouchableOpacity
              key={ex.id}
              onPress={() => addExercise(ex)}
              style={[styles.pickerRow, { borderBottomColor: colors.divider }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.exName, { color: colors.text }]}>{ex.name}</Text>
                <Text style={[styles.exMeta, { color: colors.textMuted }]}>
                  {ex.muscleGroup} · {ex.category}
                </Text>
              </View>
              <Ionicons name="add-circle-outline" size={24} color={colors.accent} />
            </TouchableOpacity>
          ))}

          <Button title="Save Routine" onPress={handleSave} style={{ marginTop: SPACING.lg }} />
        </ScrollView>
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
    paddingVertical: SPACING.md,
  },
  saveText: { fontSize: 16, fontWeight: '700' },
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 48 },
  sectionTitle: { marginBottom: SPACING.sm },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  idx: { fontSize: 14, fontWeight: '700', width: 20 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  exName: { fontSize: 15, fontWeight: '600' },
  exMeta: { fontSize: 12, marginTop: 2 },
});

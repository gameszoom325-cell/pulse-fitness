import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useCoop } from '../../context/CoopContext';
import { CAMERA_EXERCISES } from '../../data/cameraExercises';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';
import type { CameraExerciseId } from '../../types/phase4';

export const CreateRoomScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { createRoom } = useCoop();

  const [name, setName] = useState('Evening Sweat Squad');
  const [durationMin, setDurationMin] = useState('15');
  const [teamGoal, setTeamGoal] = useState('100');
  const [selectedIds, setSelectedIds] = useState<CameraExerciseId[]>(['squats', 'push_ups']);

  const toggleExercise = (id: CameraExerciseId) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = async () => {
    const plan = CAMERA_EXERCISES.filter((e) => selectedIds.includes(e.id)).map((e) => ({
      exerciseId: e.id,
      name: e.name,
      targetType: e.targetType,
      targetValue: e.defaultTarget,
    }));
    const res = await createRoom({
      name,
      workoutType: plan.length > 2 ? 'full_body' : 'strength',
      exercises: plan,
      targetDurationSec: Math.max(60, Number(durationMin || 15) * 60),
      teamRepGoal: Math.max(10, Number(teamGoal || 100)),
    });
    if (!res.ok) {
      Alert.alert('Cannot Create Room', res.error ?? 'Check your inputs.');
      return;
    }
    navigation.replace('LiveCoopWorkout');
  };

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Create Co-op Room</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Input label="Room Name" value={name} onChangeText={setName} />
          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <Input
                label="Duration (min)"
                value={durationMin}
                onChangeText={setDurationMin}
                keyboardType="number-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label="Team Rep Goal"
                value={teamGoal}
                onChangeText={setTeamGoal}
                keyboardType="number-pad"
              />
            </View>
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Select Exercises ({selectedIds.length})
          </Text>
          {CAMERA_EXERCISES.map((ex) => {
            const active = selectedIds.includes(ex.id);
            return (
              <TouchableOpacity
                key={ex.id}
                onPress={() => toggleExercise(ex.id)}
                style={[styles.exRow, { borderBottomColor: colors.divider }]}
              >
                <Ionicons
                  name={active ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={active ? colors.accent : colors.textMuted}
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>
                    {ex.name}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>{ex.primaryMuscles}</Text>
                </View>
              </TouchableOpacity>
            );
          })}

          <Button title="Create & Enter Room" onPress={handleCreate} style={{ marginTop: SPACING.xl }} />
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
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 48 },
  rowGap: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 8, marginBottom: 8 },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

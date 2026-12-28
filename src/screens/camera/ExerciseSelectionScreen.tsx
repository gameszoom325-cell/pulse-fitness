import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { CAMERA_EXERCISES } from '../../data/cameraExercises';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';

export const ExerciseSelectionScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Select Exercise</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginBottom: SPACING.md }]}>
            7 supported exercises — each uses its own biomechanical rep & form engine.
          </Text>

          {CAMERA_EXERCISES.map((ex) => (
            <TouchableOpacity
              key={ex.id}
              onPress={() => navigation.navigate('CameraCalibration', { exerciseId: ex.id })}
              style={[styles.row, { borderBottomColor: colors.divider }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>{ex.name}</Text>
                <Text style={[styles.meta, { color: colors.accent }]}>{ex.primaryMuscles}</Text>
                <Text style={[styles.hint, { color: colors.textMuted }]}>
                  Target: {ex.defaultTarget} {ex.targetType === 'hold_sec' ? 'sec hold' : 'reps'} · {ex.cameraPositionHint}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ))}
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 16, fontWeight: '600' },
  meta: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  hint: { fontSize: 12, marginTop: 4, lineHeight: 17 },
});

import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';
import { formatWeight } from '../../utils/formatters';

export const ExerciseDetailScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { personalRecords, deleteCustomExercise } = useData();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'ExerciseDetail'>>();
  const { exercise } = route.params;

  const weightUnit = user?.weightUnit ?? 'kg';
  const records = personalRecords.filter((pr) => pr.exerciseId === exercise.id);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          {exercise.isCustom ? (
            <TouchableOpacity
              onPress={() =>
                Alert.alert('Delete Exercise', `Remove "${exercise.name}"?`, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                      await deleteCustomExercise(exercise.id);
                      navigation.goBack();
                    },
                  },
                ])
              }
            >
              <Ionicons name="trash-outline" size={22} color={colors.danger} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[TYPOGRAPHY.caption, { color: colors.accent, marginBottom: 6 }]}>
            {exercise.muscleGroup} · {exercise.category}
          </Text>
          <Text style={[TYPOGRAPHY.title, { color: colors.text, marginBottom: SPACING.md }]}>
            {exercise.name}
          </Text>

          <View style={[styles.metaRow, { borderTopColor: colors.divider, borderBottomColor: colors.divider }]}>
            <View style={styles.metaItem}>
              <Text style={[styles.metaVal, { color: colors.text }]}>{exercise.equipment}</Text>
              <Text style={[styles.metaLbl, { color: colors.textMuted }]}>Equipment</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaVal, { color: colors.text, textTransform: 'capitalize' }]}>
                {exercise.difficulty}
              </Text>
              <Text style={[styles.metaLbl, { color: colors.textMuted }]}>Difficulty</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaVal, { color: colors.text }]}>
                {exercise.defaultRestSec}s
              </Text>
              <Text style={[styles.metaLbl, { color: colors.textMuted }]}>Rest</Text>
            </View>
          </View>

          <Text style={[TYPOGRAPHY.section, styles.subHeading, { color: colors.text }]}>
            Instructions
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, lineHeight: 24 }]}>
            {exercise.instructions}
          </Text>

          <Text style={[TYPOGRAPHY.section, styles.subHeading, { color: colors.text }]}>
            Recommended Defaults
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
            {exercise.defaultSets} sets ·{' '}
            {exercise.defaultReps > 0
              ? `${exercise.defaultReps} reps`
              : `${exercise.defaultDurationSec}s hold/interval`}
            {exercise.defaultWeightKg > 0 ? ` · ${formatWeight(exercise.defaultWeightKg, weightUnit)}` : ''}
          </Text>

          {records.length > 0 ? (
            <>
              <Text style={[TYPOGRAPHY.section, styles.subHeading, { color: colors.text }]}>
                Personal Records
              </Text>
              {records.map((pr) => (
                <View
                  key={pr.id}
                  style={[styles.prRow, { borderBottomColor: colors.divider }]}
                >
                  <Text style={[styles.prType, { color: colors.textSecondary }]}>
                    {pr.recordType.replace('_', ' ')}
                  </Text>
                  <Text style={[styles.prVal, { color: colors.accent }]}>
                    {pr.unit === 'kg' ? formatWeight(pr.value, weightUnit) : `${pr.value} ${pr.unit}`}
                  </Text>
                </View>
              ))}
            </>
          ) : null}

          <Button
            title="Start Live Workout with Exercise"
            onPress={() =>
              navigation.navigate('LiveWorkout', {
                name: exercise.name,
                quickExercises: [exercise],
              })
            }
            style={{ marginTop: SPACING.xl }}
          />
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  backBtn: { padding: 4 },
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 40 },
  metaRow: {
    flexDirection: 'row',
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: SPACING.lg,
  },
  metaItem: { flex: 1 },
  metaVal: { fontSize: 14, fontWeight: '600' },
  metaLbl: { fontSize: 12, marginTop: 2 },
  subHeading: { marginTop: SPACING.lg, marginBottom: SPACING.sm },
  prRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  prType: { fontSize: 14, textTransform: 'capitalize' },
  prVal: { fontSize: 15, fontWeight: '700' },
});

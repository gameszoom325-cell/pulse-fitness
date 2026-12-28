import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { EmptyState } from '../../components/EmptyState';
import { MetricBadge } from '../../components/MetricBadge';
import { ProgressRing } from '../../components/ProgressRing';
import { SimpleBarChart } from '../../components/SimpleBarChart';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { clampProgress, metersToDisplayDistance } from '../../utils/calculations';
import {
  formatDistance,
  formatDurationShort,
  formatRelativeDate,
  formatWeight,
} from '../../utils/formatters';

type PeriodView = 'daily' | 'weekly' | 'monthly';

export const ProgressScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const {
    todayActivity,
    weeklySeries,
    monthlySeries,
    sessions,
    gpsActivities,
    personalRecords,
    streak,
  } = useData();

  const [period, setPeriod] = useState<PeriodView>('weekly');
  const distUnit = user?.distanceUnit ?? 'km';
  const weightUnit = user?.weightUnit ?? 'kg';

  const series = period === 'monthly' ? monthlySeries : weeklySeries;
  const totalSteps =
    period === 'daily'
      ? todayActivity.steps
      : series.reduce((sum, p) => sum + p.steps, 0);
  const totalDistanceM =
    period === 'daily'
      ? todayActivity.walkingDistanceM + todayActivity.runningDistanceM
      : series.reduce((sum, p) => sum + p.distanceM, 0);
  const totalDurationSec =
    period === 'daily'
      ? todayActivity.activeDurationSec
      : series.reduce((sum, p) => sum + p.durationSec, 0);
  const totalCalories =
    period === 'daily'
      ? todayActivity.estimatedCalories
      : series.reduce((sum, p) => sum + p.calories, 0);

  const stepGoal =
    (user?.dailyStepGoal ?? 8000) *
    (period === 'daily' ? 1 : period === 'weekly' ? 7 : 28);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={[TYPOGRAPHY.title, { color: colors.text }]}>Progress</Text>
            <View style={[styles.streakPill, { backgroundColor: colors.surfaceElevated }]}>
              <Ionicons name="flame" size={16} color={streak > 0 ? '#F97316' : colors.textMuted} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                {streak} day streak
              </Text>
            </View>
          </View>

          {/* Daily / Weekly / Monthly Switch */}
          <View style={[styles.segment, { backgroundColor: colors.surface }]}>
            {(['daily', 'weekly', 'monthly'] as PeriodView[]).map((p) => {
              const active = period === p;
              return (
                <TouchableOpacity
                  key={p}
                  onPress={() => setPeriod(p)}
                  style={[styles.segItem, active && { backgroundColor: colors.accent }]}
                >
                  <Text
                    style={{
                      color: active ? colors.accentText : colors.textSecondary,
                      fontSize: 13,
                      fontWeight: '600',
                      textTransform: 'capitalize',
                    }}
                  >
                    {p}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Summary Ring + Totals */}
          <View style={styles.summaryRow}>
            <ProgressRing
              size={118}
              strokeWidth={10}
              progress={clampProgress(totalSteps, stepGoal)}
            >
              <Text style={[styles.ringPct, { color: colors.text }]}>
                {Math.round(clampProgress(totalSteps, stepGoal) * 100)}%
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>steps goal</Text>
            </ProgressRing>

            <View style={styles.totalsCol}>
              <View style={styles.totItem}>
                <Text style={[styles.totVal, { color: colors.text }]}>
                  {totalSteps.toLocaleString()}
                </Text>
                <Text style={[styles.totLbl, { color: colors.textMuted }]}>Steps</Text>
              </View>
              <View style={styles.totItem}>
                <Text style={[styles.totVal, { color: colors.text }]}>
                  {formatDistance(totalDistanceM, distUnit)}
                </Text>
                <Text style={[styles.totLbl, { color: colors.textMuted }]}>Distance</Text>
              </View>
              <View style={styles.totItem}>
                <Text style={[styles.totVal, { color: colors.text }]}>
                  {formatDurationShort(totalDurationSec)} · {totalCalories} kcal
                </Text>
                <View style={{ marginTop: 2 }}>
                  <MetricBadge source="estimated" />
                </View>
              </View>
            </View>
          </View>

          {period !== 'daily' ? (
            <>
              <Text style={[TYPOGRAPHY.section, styles.sectionTitle, { color: colors.text }]}>
                Distance ({distUnit})
              </Text>
              <View style={[styles.chartWrap, { backgroundColor: colors.surface }]}>
                <SimpleBarChart
                  data={series.map((p) => ({
                    label: p.label,
                    value: metersToDisplayDistance(p.distanceM, distUnit),
                  }))}
                  accentColor={colors.accent}
                />
              </View>

              <Text style={[TYPOGRAPHY.section, styles.sectionTitle, { color: colors.text }]}>
                Active Duration (min)
              </Text>
              <View style={[styles.chartWrap, { backgroundColor: colors.surface }]}>
                <SimpleBarChart
                  data={series.map((p) => ({
                    label: p.label,
                    value: Math.round(p.durationSec / 60),
                  }))}
                  accentColor={colors.info}
                />
              </View>

              <Text style={[TYPOGRAPHY.section, styles.sectionTitle, { color: colors.text }]}>
                Estimated Calories (kcal)
              </Text>
              <View style={[styles.chartWrap, { backgroundColor: colors.surface }]}>
                <SimpleBarChart
                  data={series.map((p) => ({
                    label: p.label,
                    value: p.calories,
                  }))}
                  accentColor="#F97316"
                />
              </View>
            </>
          ) : null}

          {/* Personal Records */}
          <Text style={[TYPOGRAPHY.section, styles.sectionTitle, { color: colors.text }]}>
            Personal Records
          </Text>
          {personalRecords.length === 0 ? (
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginBottom: SPACING.lg }]}>
              Complete workouts to unlock your real personal records.
            </Text>
          ) : (
            personalRecords.slice(0, 6).map((pr) => (
              <View key={pr.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>{pr.exerciseName}</Text>
                  <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                    {pr.recordType.replace('_', ' ')} · {formatRelativeDate(pr.achievedAt)}
                  </Text>
                </View>
                <Text style={[styles.prValue, { color: colors.accent }]}>
                  {pr.unit === 'kg' ? formatWeight(pr.value, weightUnit) : `${pr.value} ${pr.unit}`}
                </Text>
              </View>
            ))
          )}

          {/* Workout & GPS History */}
          <Text style={[TYPOGRAPHY.section, styles.sectionTitle, { color: colors.text }]}>
            Workout & Activity History
          </Text>
          {sessions.length === 0 && gpsActivities.length === 0 ? (
            <EmptyState
              icon="analytics-outline"
              title="No history yet"
              description="Your real workouts and GPS walks/runs will appear here once completed."
            />
          ) : (
            [
              ...sessions.map((s) => ({
                id: s.id,
                date: s.completedAt ?? s.startedAt,
                title: s.name,
                sub: `${s.completedSets} sets · ${formatDurationShort(s.durationSec)} · ${formatWeight(s.totalVolumeKg, weightUnit)}`,
                right: `${s.estimatedCalories} kcal`,
                icon: 'barbell-outline' as const,
              })),
              ...gpsActivities.map((g) => ({
                id: g.id,
                date: g.startedAt,
                title: `${g.activityType[0].toUpperCase()}${g.activityType.slice(1)}`,
                sub: `${formatDistance(g.distanceM, distUnit)} · ${formatDurationShort(g.durationSec)}`,
                right: `${g.estimatedCalories} kcal`,
                icon: 'navigate-outline' as const,
              })),
            ]
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
              .slice(0, 15)
              .map((item) => (
                <View key={item.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
                  <Ionicons name={item.icon} size={20} color={colors.accent} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>{item.title}</Text>
                    <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                      {item.sub} · {formatRelativeDate(item.date)}
                    </Text>
                  </View>
                  <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                    {item.right}
                  </Text>
                </View>
              ))
          )}
        </ScrollView>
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
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  segItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginBottom: SPACING.xl,
  },
  ringPct: { fontSize: 22, fontWeight: '700' },
  totalsCol: { flex: 1, gap: 10 },
  totItem: {},
  totVal: { fontSize: 17, fontWeight: '700' },
  totLbl: { fontSize: 12 },
  sectionTitle: { marginTop: SPACING.md, marginBottom: SPACING.sm },
  chartWrap: {
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 10,
    marginBottom: SPACING.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 2 },
  prValue: { fontSize: 15, fontWeight: '700' },
});

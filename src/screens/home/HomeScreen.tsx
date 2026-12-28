import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { MetricBadge } from '../../components/MetricBadge';
import { ProgressRing } from '../../components/ProgressRing';
import { PulseLogo } from '../../components/PulseLogo';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { MainTabParamList, RootStackParamList } from '../../types/navigation';
import { clampProgress } from '../../utils/calculations';
import {
  formatDistance,
  formatDurationShort,
  formatRelativeDate,
} from '../../utils/formatters';

export const HomeScreen: React.FC = () => {
  const { colors, customization } = useTheme();
  const { user } = useAuth();
  const {
    todayActivity,
    streak,
    sessions,
    gpsActivities,
    syncStatus,
    syncNow,
    syncDeviceSteps,
  } = useData();

  const tabNav = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const stackNav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const stepGoal = user?.dailyStepGoal ?? 8000;
  const activeGoalSec = (user?.dailyActiveMinutesGoal ?? 30) * 60;
  const calGoal = user?.dailyCalorieGoal ?? 400;
  const distUnit = user?.distanceUnit ?? 'km';

  const totalDistanceM = todayActivity.walkingDistanceM + todayActivity.runningDistanceM;
  const stepProgress = clampProgress(todayActivity.steps, stepGoal);
  const activeProgress = clampProgress(todayActivity.activeDurationSec, activeGoalSec);
  const calProgress = clampProgress(todayActivity.estimatedCalories, calGoal);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  const recentFeed = [
    ...sessions.slice(0, 3).map((s) => ({
      id: s.id,
      kind: 'workout' as const,
      title: s.name,
      subtitle: `${s.completedSets} sets · ${formatDurationShort(s.durationSec)}`,
      date: s.completedAt ?? s.startedAt,
      metric: `${s.estimatedCalories} kcal est`,
    })),
    ...gpsActivities.slice(0, 3).map((g) => ({
      id: g.id,
      kind: 'gps' as const,
      title: `${g.activityType[0].toUpperCase()}${g.activityType.slice(1)}`,
      subtitle: `${formatDistance(g.distanceM, distUnit)} · ${formatDurationShort(g.durationSec)}`,
      date: g.startedAt,
      metric: `${g.estimatedCalories} kcal est`,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 4);

  return (
    <AppBackground screen="home">
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <PulseLogo size={38} />
              <View>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                  {new Date().toLocaleDateString(undefined, {
                    weekday: 'long',
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
                <Text style={[TYPOGRAPHY.subtitle, { color: colors.text, marginTop: 1 }]}>
                  {greeting}, {user?.displayName || 'Athlete'}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => syncNow()}
              style={[styles.streakPill, { backgroundColor: colors.surfaceElevated }]}
            >
              <Ionicons name="flame" size={16} color={streak > 0 ? '#F97316' : colors.textMuted} />
              <Text style={[styles.streakText, { color: colors.text }]}>{streak}d</Text>
            </TouchableOpacity>
          </View>

          {syncStatus.pendingCount > 0 ? (
            <TouchableOpacity
              onPress={() => syncNow()}
              style={[styles.syncRow, { backgroundColor: colors.surface }]}
            >
              <Ionicons
                name={syncStatus.supabaseConfigured ? 'sync-outline' : 'cloud-offline-outline'}
                size={15}
                color={colors.textSecondary}
              />
              <Text style={[styles.syncText, { color: colors.textSecondary }]}>
                {syncStatus.supabaseConfigured
                  ? `${syncStatus.pendingCount} item(s) waiting to sync · Tap to sync`
                  : `${syncStatus.pendingCount} item(s) saved locally offline`}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* Hero Progress Ring */}
          <View style={styles.heroRingWrap}>
            <ProgressRing
              size={220}
              strokeWidth={14}
              progress={stepProgress}
              color={customization.ringColors.steps}
            >
              <Text style={[TYPOGRAPHY.hero, { color: colors.text }]}>
                {todayActivity.steps.toLocaleString()}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                of {stepGoal.toLocaleString()} steps
              </Text>
              <View style={{ marginTop: 8 }}>
                <MetricBadge source={todayActivity.stepsSource} />
              </View>
            </ProgressRing>
          </View>

          {/* Compact Secondary Rings Row */}
          <View style={styles.subRingsRow}>
            <View style={styles.subRingItem}>
              <ProgressRing size={66} strokeWidth={6} progress={activeProgress} color={customization.ringColors.active}>
                <Ionicons name="time-outline" size={18} color={customization.ringColors.active} />
              </ProgressRing>
              <Text style={[styles.subVal, { color: colors.text }]}>
                {Math.round(todayActivity.activeDurationSec / 60)} min
              </Text>
              <Text style={[styles.subLbl, { color: colors.textMuted }]}>Active</Text>
            </View>

            <View style={styles.subRingItem}>
              <ProgressRing size={66} strokeWidth={6} progress={calProgress} color={customization.ringColors.calories}>
                <Ionicons name="flame-outline" size={18} color={customization.ringColors.calories} />
              </ProgressRing>
              <Text style={[styles.subVal, { color: colors.text }]}>
                {todayActivity.estimatedCalories} kcal
              </Text>
              <Text style={[styles.subLbl, { color: colors.textMuted }]}>Est. Burn</Text>
            </View>

            <View style={styles.subRingItem}>
              <ProgressRing
                size={66}
                strokeWidth={6}
                progress={clampProgress(
                  totalDistanceM / 1000,
                  user?.dailyDistanceGoalKm ?? 5
                )}
                color={customization.ringColors.distance}
              >
                <Ionicons name="walk-outline" size={18} color={customization.ringColors.distance} />
              </ProgressRing>
              <Text style={[styles.subVal, { color: colors.text }]}>
                {formatDistance(totalDistanceM, distUnit)}
              </Text>
              <Text style={[styles.subLbl, { color: colors.textMuted }]}>Distance</Text>
            </View>
          </View>

          {/* Quick Actions (minimalist pills, no bulky cards) */}
          <Text style={[TYPOGRAPHY.section, styles.sectionTitle, { color: colors.text }]}>
            Quick Start
          </Text>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              onPress={() => tabNav.navigate('Activity', { quickStart: 'run' })}
              style={[styles.actionBtn, { backgroundColor: colors.accent }]}
            >
              <Ionicons name="navigate" size={20} color={colors.accentText} />
              <Text style={[styles.actionText, { color: colors.accentText }]}>Start Run</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => tabNav.navigate('Activity', { quickStart: 'walk' })}
              style={[styles.actionBtn, { backgroundColor: colors.surfaceElevated }]}
            >
              <Ionicons name="walk" size={20} color={colors.text} />
              <Text style={[styles.actionText, { color: colors.text }]}>Start Walk</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.actionsRowSecondary}>
            <TouchableOpacity
              onPress={() => stackNav.navigate('LiveWorkout', { name: 'Quick Workout' })}
              style={[styles.linkRow, { borderBottomColor: colors.divider }]}
            >
              <Ionicons name="barbell-outline" size={20} color={colors.accent} />
              <Text style={[styles.linkText, { color: colors.text }]}>Start Empty Workout</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => syncDeviceSteps()}
              style={[styles.linkRow, { borderBottomColor: colors.divider }]}
            >
              <Ionicons name="footsteps-outline" size={20} color={colors.info} />
              <Text style={[styles.linkText, { color: colors.text }]}>Refresh Sensor Steps</Text>
              <Ionicons name="refresh-outline" size={18} color={colors.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => stackNav.navigate('SocialHub')}
              style={[styles.linkRow, { borderBottomColor: colors.divider }]}
            >
              <Ionicons name="people-outline" size={20} color="#8B5CF6" />
              <Text style={[styles.linkText, { color: colors.text }]}>
                Social & Play · Groups, Leagues & Story
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => stackNav.navigate('LiveCameraWorkout')}
              style={[styles.linkRow, { borderBottomColor: colors.divider }]}
            >
              <Ionicons name="videocam-outline" size={20} color={colors.accent} />
              <Text style={[styles.linkText, { color: colors.text }]}>
                Live Camera Workout · Pose & Co-op
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Recent Activity */}
          <View style={styles.recentHeader}>
            <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>Recent Activity</Text>
            <TouchableOpacity onPress={() => tabNav.navigate('Progress')}>
              <Text style={[TYPOGRAPHY.caption, { color: colors.accent }]}>View all</Text>
            </TouchableOpacity>
          </View>

          {recentFeed.length === 0 ? (
            <View style={styles.emptyRecent}>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                No sessions logged yet. Start a walk, run, or workout above to see real data here.
              </Text>
            </View>
          ) : (
            recentFeed.map((item) => (
              <View
                key={item.id}
                style={[styles.feedRow, { borderBottomColor: colors.divider }]}
              >
                <View style={[styles.feedIcon, { backgroundColor: colors.surface }]}>
                  <Ionicons
                    name={item.kind === 'workout' ? 'barbell-outline' : 'navigate-outline'}
                    size={18}
                    color={item.kind === 'workout' ? colors.accent : colors.info}
                  />
                </View>
                <View style={styles.feedMeta}>
                  <Text style={[styles.feedTitle, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[styles.feedSub, { color: colors.textMuted }]}>
                    {item.subtitle} · {formatRelativeDate(item.date)}
                  </Text>
                </View>
                <Text style={[styles.feedCal, { color: colors.textSecondary }]}>
                  {item.metric}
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
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  streakText: { fontSize: 13, fontWeight: '700' },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    marginBottom: SPACING.md,
  },
  syncText: { fontSize: 12, fontWeight: '500' },
  heroRingWrap: {
    alignItems: 'center',
    marginVertical: SPACING.lg,
  },
  subRingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: SPACING.xl,
  },
  subRingItem: { alignItems: 'center', gap: 6 },
  subVal: { fontSize: 15, fontWeight: '600', marginTop: 4 },
  subLbl: { fontSize: 12 },
  sectionTitle: { marginBottom: SPACING.md },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: SPACING.md,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 999,
  },
  actionText: { fontSize: 15, fontWeight: '600' },
  actionsRowSecondary: {
    marginBottom: SPACING.xl,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  linkText: { flex: 1, fontSize: 15, fontWeight: '500' },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  emptyRecent: {
    paddingVertical: SPACING.md,
  },
  feedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  feedIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedMeta: { flex: 1 },
  feedTitle: { fontSize: 15, fontWeight: '600' },
  feedSub: { fontSize: 13, marginTop: 2 },
  feedCal: { fontSize: 12, fontWeight: '600' },
});

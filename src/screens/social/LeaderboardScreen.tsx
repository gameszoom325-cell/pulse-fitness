import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { useSocialGamification } from '../../context/SocialGamificationContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type {
  LeaderboardCategory,
  LeaderboardEntry,
  LeaderboardPeriod,
  LeaderboardScope,
} from '../../types/phase2';

const CATEGORIES: Array<{ value: LeaderboardCategory; label: string; unit: string }> = [
  { value: 'daily_steps', label: 'Daily Steps', unit: 'steps' },
  { value: 'weekly_steps', label: 'Weekly Steps', unit: 'steps' },
  { value: 'monthly_steps', label: 'Monthly Steps', unit: 'steps' },
  { value: 'running_distance', label: 'Running', unit: 'km' },
  { value: 'walking_distance', label: 'Walking', unit: 'km' },
  { value: 'workout_consistency', label: 'Streak', unit: 'd' },
  { value: 'total_workouts', label: 'Workouts', unit: '' },
  { value: 'group_challenges', label: 'Challenges', unit: '' },
];

export const LeaderboardScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const { getLeaderboard } = useSocialGamification();

  const [category, setCategory] = useState<LeaderboardCategory>('weekly_steps');
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    let active = true;
    getLeaderboard(category, scope, period).then((res) => {
      if (active) setEntries(res);
    });
    return () => {
      active = false;
    };
  }, [category, getLeaderboard, period, scope]);

  const activeMeta = CATEGORIES.find((c) => c.value === category)!;

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Leaderboards</Text>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.accent} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.segment, { backgroundColor: colors.surface }]}>
            {(['global', 'country', 'friends'] as LeaderboardScope[]).map((s) => (
              <TouchableOpacity
                key={s}
                onPress={() => setScope(s)}
                style={[styles.segItem, scope === s && { backgroundColor: colors.accent }]}
              >
                <Text
                  style={{
                    color: scope === s ? colors.accentText : colors.textSecondary,
                    fontSize: 13,
                    fontWeight: '600',
                    textTransform: 'capitalize',
                  }}
                >
                  {s}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.periodRow}>
            {(['weekly', 'monthly', 'all_time'] as LeaderboardPeriod[]).map((p) => (
              <TouchableOpacity
                key={p}
                onPress={() => setPeriod(p)}
                style={[
                  styles.periodPill,
                  { backgroundColor: period === p ? colors.accentSoft : colors.surface },
                ]}
              >
                <Text
                  style={{
                    color: period === p ? colors.accent : colors.textSecondary,
                    fontSize: 12,
                    fontWeight: '600',
                  }}
                >
                  {p === 'all_time' ? 'All Time' : p[0].toUpperCase() + p.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c.value}
                onPress={() => setCategory(c.value)}
                style={[
                  styles.periodPill,
                  { backgroundColor: category === c.value ? colors.accent : colors.surface },
                ]}
              >
                <Text
                  style={{
                    color: category === c.value ? colors.accentText : colors.textSecondary,
                    fontSize: 12,
                    fontWeight: '600',
                  }}
                >
                  {c.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginBottom: SPACING.md }]}>
            Anti-cheat protected · Sensitive health data is never shown publicly.
          </Text>

          {entries.map((entry) => (
            <View
              key={`${entry.userId}_${entry.rank}`}
              style={[
                styles.row,
                {
                  borderBottomColor: colors.divider,
                  backgroundColor: entry.isCurrentUser ? colors.accentSoft : 'transparent',
                  paddingHorizontal: entry.isCurrentUser ? 12 : 0,
                  borderRadius: entry.isCurrentUser ? 14 : 0,
                },
              ]}
            >
              <Text style={[styles.rank, { color: entry.rank <= 3 ? colors.accent : colors.textMuted }]}>
                #{entry.rank}
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text }]}>
                  {entry.displayName} {entry.isCurrentUser ? '(You)' : ''}
                </Text>
                <Text style={[styles.meta, { color: colors.textMuted }]}>
                  {entry.countryCode} · Verified
                </Text>
              </View>
              <Text style={[styles.score, { color: colors.text }]}>
                {entry.score.toLocaleString()} {activeMeta.unit}
              </Text>
            </View>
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
  segment: { flexDirection: 'row', borderRadius: 999, padding: 4, marginBottom: 12 },
  segItem: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  periodRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chips: { gap: 8, paddingBottom: 14 },
  periodPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  rank: { fontSize: 16, fontWeight: '700', width: 34 },
  name: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 11, marginTop: 2 },
  score: { fontSize: 15, fontWeight: '700' },
});

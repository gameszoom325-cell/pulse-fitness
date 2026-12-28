import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { CelebrationBanner } from '../../components/CelebrationBanner';
import { ProgressRing } from '../../components/ProgressRing';
import { useSocialGamification } from '../../context/SocialGamificationContext';
import { BADGE_CATALOG, LEAGUE_META, LEAGUE_ORDER } from '../../data/phase2Catalog';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

export const GamificationScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const {
    totalXp,
    level,
    currentLevelXp,
    nextLevelXp,
    levelProgress,
    unlockedBadges,
    missions,
    todaysReward,
    rewardClaimedToday,
    claimDailyReward,
    leagueTier,
    weeklyXp,
    celebrationMessage,
    dismissCelebration,
  } = useSocialGamification();

  const league = LEAGUE_META[leagueTier];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>XP, Missions & Leagues</Text>
          <View style={{ width: 24 }} />
        </View>

        <CelebrationBanner message={celebrationMessage} onDismiss={dismissCelebration} />

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Level Ring */}
          <View style={styles.levelHero}>
            <ProgressRing size={136} strokeWidth={11} progress={levelProgress} color={colors.accent}>
              <Text style={[TYPOGRAPHY.title, { color: colors.text }]}>Lv. {level}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                {currentLevelXp}/{nextLevelXp} XP
              </Text>
            </ProgressRing>
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginTop: 12 }]}>
              {totalXp.toLocaleString()} total verified XP
            </Text>
          </View>

          {/* Daily Mystery Reward (non-gambling, free) */}
          <View style={[styles.rewardBox, { backgroundColor: colors.surface }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.groupTitle, { color: colors.accent, marginBottom: 4 }]}>
                DAILY MYSTERY REWARD
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>
                {rewardClaimedToday ? todaysReward.title : 'Ready to unwrap'}
              </Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                {rewardClaimedToday
                  ? todaysReward.description
                  : 'Free daily milestone reward. No gambling or paid loot boxes.'}
              </Text>
            </View>
            <Button
              title={rewardClaimedToday ? 'Claimed' : 'Claim'}
              variant={rewardClaimedToday ? 'secondary' : 'primary'}
              disabled={rewardClaimedToday}
              onPress={async () => {
                const reward = await claimDailyReward();
                if (reward) Alert.alert(reward.title, reward.description);
              }}
              style={{ minHeight: 40, paddingHorizontal: 16 }}
            />
          </View>

          {/* Weekly Leagues */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>
            WEEKLY LEAGUE ({weeklyXp} XP THIS WEEK)
          </Text>
          <View style={styles.leagueRow}>
            {LEAGUE_ORDER.map((tier) => {
              const meta = LEAGUE_META[tier];
              const active = tier === leagueTier;
              return (
                <View
                  key={tier}
                  style={[
                    styles.leaguePill,
                    {
                      backgroundColor: active ? meta.color : colors.surface,
                      opacity: active ? 1 : 0.55,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 10, fontWeight: '700', color: active ? '#0F172A' : colors.textSecondary }}>
                    {meta.label}
                  </Text>
                </View>
              );
            })}
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginBottom: SPACING.lg }]}>
            Current tier: <Text style={{ color: league.color, fontWeight: '700' }}>{league.label}</Text> · {league.rewardLabel}
          </Text>

          {/* Missions */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>MISSIONS & CHALLENGES</Text>
          {missions.map((m) => (
            <View key={m.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
              <Ionicons
                name={m.completed ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={m.completed ? colors.accent : colors.textMuted}
              />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.title, { color: colors.text }]}>{m.title}</Text>
                <Text style={[styles.meta, { color: colors.textMuted }]}>
                  {m.cadence.toUpperCase()} · {m.current} / {m.target}
                </Text>
              </View>
              <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12 }}>
                +{m.xpReward} XP
              </Text>
            </View>
          ))}

          {/* Badges */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.lg }]}>
            BADGES ({unlockedBadges.length}/{BADGE_CATALOG.length})
          </Text>
          {BADGE_CATALOG.map((b) => {
            const has = unlockedBadges.includes(b.id);
            return (
              <View key={b.id} style={[styles.row, { borderBottomColor: colors.divider, opacity: has ? 1 : 0.45 }]}>
                <Ionicons
                  name={b.icon as keyof typeof Ionicons.glyphMap}
                  size={20}
                  color={has ? colors.accent : colors.textMuted}
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[styles.title, { color: colors.text }]}>{b.title}</Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>{b.description}</Text>
                </View>
                <Text style={{ color: has ? colors.accent : colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                  {has ? 'UNLOCKED' : 'LOCKED'}
                </Text>
              </View>
            );
          })}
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
  levelHero: { alignItems: 'center', marginVertical: SPACING.md },
  rewardBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    marginBottom: SPACING.lg,
  },
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 10 },
  leagueRow: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  leaguePill: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12, marginTop: 2 },
});

import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { AvatarView } from '../../components/AvatarView';
import { CelebrationBanner } from '../../components/CelebrationBanner';
import { useSocialGamification } from '../../context/SocialGamificationContext';
import { LEAGUE_META } from '../../data/phase2Catalog';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';

export const SocialHubScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    level,
    totalXp,
    leagueTier,
    avatarConfig,
    rewardClaimedToday,
    celebrationMessage,
    dismissCelebration,
    realtimeConnected,
    groups,
    friendships,
  } = useSocialGamification();

  const league = LEAGUE_META[leagueTier];

  const items: Array<{
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    route: keyof RootStackParamList;
    badge?: string;
  }> = [
    {
      title: 'Friends & Buddy Streaks',
      subtitle: `${friendships.filter((f) => f.status === 'accepted').length} friends · Rest-day friendly streaks`,
      icon: 'people-outline',
      color: colors.accent,
      route: 'Friends',
    },
    {
      title: 'Squad Groups',
      subtitle: `${groups.length} active · Up to 12 members each`,
      icon: 'shield-outline',
      color: colors.info,
      route: 'Groups',
    },
    {
      title: 'Global Leaderboards',
      subtitle: 'Global, country & friends rankings',
      icon: 'podium-outline',
      color: '#F59E0B',
      route: 'Leaderboards',
    },
    {
      title: 'XP, Missions & Leagues',
      subtitle: `${league.label} League · ${totalXp.toLocaleString()} XP`,
      icon: 'trophy-outline',
      color: league.color,
      route: 'Gamification',
      badge: rewardClaimedToday ? undefined : 'Reward',
    },
    {
      title: 'Avatar & Virtual Pet',
      subtitle: 'Customize look & care for your companion',
      icon: 'happy-outline',
      color: '#8B5CF6',
      route: 'AvatarPet',
    },
    {
      title: 'Territory & Story Mode',
      subtitle: 'Capture grid cells & Zombie Escape chapters',
      icon: 'map-outline',
      color: '#F97316',
      route: 'TerritoryStory',
    },
    {
      title: 'Monthly Wrapped',
      subtitle: 'Your shareable monthly fitness recap',
      icon: 'sparkles-outline',
      color: '#F43F5E',
      route: 'MonthlyWrapped',
    },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Social & Play</Text>
          <View style={styles.liveDotWrap}>
            <View
              style={[
                styles.liveDot,
                { backgroundColor: realtimeConnected ? colors.accent : colors.textMuted },
              ]}
            />
            <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
              {realtimeConnected ? 'Live' : 'Offline'}
            </Text>
          </View>
        </View>

        <CelebrationBanner message={celebrationMessage} onDismiss={dismissCelebration} />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <AvatarView config={avatarConfig} level={level} size={88} />
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>Level {level}</Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                {totalXp.toLocaleString()} XP · {league.label} League
              </Text>
            </View>
          </View>

          {items.map((item) => (
            <TouchableOpacity
              key={item.title}
              onPress={() => navigation.navigate(item.route as never)}
              style={[styles.row, { borderBottomColor: colors.divider }]}
            >
              <View style={[styles.iconCircle, { backgroundColor: colors.surface }]}>
                <Ionicons name={item.icon} size={22} color={item.color} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.titleLine}>
                  <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
                  {item.badge ? (
                    <View style={[styles.pill, { backgroundColor: colors.accentSoft }]}>
                      <Text style={{ color: colors.accent, fontSize: 10, fontWeight: '700' }}>
                        {item.badge}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.sub, { color: colors.textMuted }]}>{item.subtitle}</Text>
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
  liveDotWrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 48 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: SPACING.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '600' },
  sub: { fontSize: 12, marginTop: 2 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
});

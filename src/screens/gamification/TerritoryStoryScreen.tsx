import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { TerritoryGridMap } from '../../components/TerritoryGridMap';
import { useAuth } from '../../context/AuthContext';
import { useSocialGamification } from '../../context/SocialGamificationContext';
import { ZOMBIE_ESCAPE_MISSIONS } from '../../data/phase2Catalog';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

export const TerritoryStoryScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const { user } = useAuth();
  const { territories, captureTerritoriesFromLatestGps, storyProgress } = useSocialGamification();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Territory & Story</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Territory Capture Game */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>
            TERRITORY CAPTURE GAME
          </Text>
          <TerritoryGridMap
            cells={territories}
            currentUserId={user?.id ?? 'local'}
            height={200}
          />
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 8, lineHeight: 18 }]}>
            Safety first: only walk or run in safe public areas. Never enter private property or hazardous roads. Coarse grid cells protect your home address.
          </Text>
          <Button
            title="Claim Territories from Latest GPS Route"
            onPress={async () => {
              const res = await captureTerritoriesFromLatestGps();
              Alert.alert('Territory Update', res.message);
            }}
            style={{ marginTop: 12, marginBottom: SPACING.xl }}
          />

          {/* Zombie Escape Story Mode */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>
            STORY MODE · ZOMBIE ESCAPE ({storyProgress.totalKm} KM LOGGED)
          </Text>
          {storyProgress.nextMission ? (
            <View style={[styles.nextBanner, { backgroundColor: colors.surface }]}>
              <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700' }}>
                NEXT CHAPTER
              </Text>
              <Text style={[styles.missionTitle, { color: colors.text, marginTop: 2 }]}>
                Ch. {storyProgress.nextMission.chapter}: {storyProgress.nextMission.title}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>
                Log {(storyProgress.nextMission.requiredKm - storyProgress.totalKm).toFixed(2)} more km to unlock.
              </Text>
            </View>
          ) : null}

          {ZOMBIE_ESCAPE_MISSIONS.map((m) => {
            const unlocked = storyProgress.totalKm >= m.requiredKm;
            return (
              <View
                key={m.id}
                style={[styles.missionRow, { borderBottomColor: colors.divider, opacity: unlocked ? 1 : 0.5 }]}
              >
                <View style={[styles.chapterBadge, { backgroundColor: unlocked ? colors.accentSoft : colors.surface }]}>
                  <Text style={{ color: unlocked ? colors.accent : colors.textMuted, fontWeight: '700' }}>
                    {m.chapter}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.missionTitle, { color: colors.text }]}>{m.title}</Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {m.character} · Unlocks at {m.requiredKm} km · +{m.rewardXp} XP
                  </Text>
                  <Text style={[styles.dialogue, { color: colors.textSecondary }]}>
                    {unlocked ? m.dialogue : m.summary}
                  </Text>
                </View>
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
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 10 },
  nextBanner: { borderRadius: 18, padding: 16, marginBottom: SPACING.md },
  missionRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chapterBadge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  missionTitle: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12, marginTop: 2 },
  dialogue: { fontSize: 13, marginTop: 6, fontStyle: 'italic', lineHeight: 19 },
});

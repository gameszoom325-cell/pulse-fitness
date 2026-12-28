import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { useSocialGamification } from '../../context/SocialGamificationContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

export const MonthlyWrappedScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const { monthlyWrapped } = useSocialGamification();

  const handleShare = async () => {
    const summary = [
      `PULSE Monthly Wrapped — ${monthlyWrapped.monthLabel}`,
      `Workouts: ${monthlyWrapped.totalWorkouts}`,
      `Steps: ${monthlyWrapped.totalSteps.toLocaleString()}`,
      `Distance: ${monthlyWrapped.totalDistanceKm} km`,
      `Most Active Day: ${monthlyWrapped.mostActiveDayLabel}`,
      `Favorite Exercise: ${monthlyWrapped.favoriteExercise}`,
      `Personal Records: ${monthlyWrapped.personalRecordsCount}`,
      `XP Earned: ${monthlyWrapped.xpEarned.toLocaleString()}`,
      `Badges Unlocked: ${monthlyWrapped.unlockedBadgesCount}`,
    ].join('\n');
    await Share.share({ message: summary });
  };

  const rows: Array<{ label: string; value: string; accent?: string }> = [
    { label: 'Total Workouts', value: String(monthlyWrapped.totalWorkouts), accent: colors.accent },
    { label: 'Total Steps', value: monthlyWrapped.totalSteps.toLocaleString(), accent: colors.info },
    { label: 'Total Distance', value: `${monthlyWrapped.totalDistanceKm} km`, accent: '#F97316' },
    { label: 'Most Active Day', value: monthlyWrapped.mostActiveDayLabel },
    { label: 'Favorite Exercise', value: monthlyWrapped.favoriteExercise },
    { label: 'Personal Records', value: String(monthlyWrapped.personalRecordsCount), accent: '#F59E0B' },
    { label: 'Verified XP Earned', value: monthlyWrapped.xpEarned.toLocaleString(), accent: '#8B5CF6' },
    { label: 'Badges Unlocked', value: String(monthlyWrapped.unlockedBadgesCount) },
    { label: 'Group Achievements', value: String(monthlyWrapped.groupAchievementsCount) },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Monthly Wrapped</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[TYPOGRAPHY.caption, { color: colors.accent, letterSpacing: 1 }]}>
            {monthlyWrapped.monthLabel.toUpperCase()}
          </Text>
          <Text style={[TYPOGRAPHY.hero, { color: colors.text, marginTop: 4, marginBottom: SPACING.lg }]}>
            Your Month in Motion
          </Text>

          {rows.map((item) => (
            <View key={item.label} style={[styles.row, { borderBottomColor: colors.divider }]}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>{item.label}</Text>
              <Text style={[styles.value, { color: item.accent ?? colors.text }]}>{item.value}</Text>
            </View>
          ))}

          <Button
            title="Share Monthly Recap"
            onPress={handleShare}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 48 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 14, fontWeight: '500' },
  value: { fontSize: 16, fontWeight: '700', textAlign: 'right', maxWidth: '58%' },
});

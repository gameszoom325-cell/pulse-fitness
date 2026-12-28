import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { MetricBadge } from '../../components/MetricBadge';
import { useAuth } from '../../context/AuthContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';
import { formatDurationShort, formatWeight } from '../../utils/formatters';

export const WorkoutSummaryScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'WorkoutSummary'>>();
  const { session, newPrCount } = route.params;
  const weightUnit = user?.weightUnit ?? 'kg';

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.badgeCircle, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="trophy" size={40} color={colors.accent} />
          </View>
          <Text style={[TYPOGRAPHY.title, { color: colors.text, textAlign: 'center' }]}>
            Workout Complete
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginTop: 4, textAlign: 'center' }]}>
            {session.name}
          </Text>

          {newPrCount > 0 ? (
            <View style={[styles.prPill, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="sparkles" size={16} color={colors.accent} />
              <Text style={[styles.prText, { color: colors.accent }]}>
                {newPrCount} New Personal Record{newPrCount > 1 ? 's' : ''}!
              </Text>
            </View>
          ) : null}

          <View style={[styles.statsGrid, { borderTopColor: colors.divider, borderBottomColor: colors.divider }]}>
            <View style={styles.stat}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {formatDurationShort(session.durationSec)}
              </Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Duration</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {session.completedSets}/{session.totalSets}
              </Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Sets</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {formatWeight(session.totalVolumeKg, weightUnit)}
              </Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Volume</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {session.estimatedCalories} kcal
              </Text>
              <View style={{ marginTop: 4 }}>
                <MetricBadge source="estimated" />
              </View>
            </View>
          </View>

          <Button
            title="Done"
            onPress={() => navigation.popToTop()}
            style={{ width: '100%', marginTop: SPACING.xl }}
          />
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  badgeCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  prPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginTop: SPACING.md,
  },
  prText: { fontSize: 13, fontWeight: '700' },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    marginTop: SPACING.xl,
    paddingVertical: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stat: {
    width: '50%',
    alignItems: 'center',
    paddingVertical: 14,
  },
  statVal: { fontSize: 22, fontWeight: '700' },
  statLbl: { fontSize: 12, marginTop: 4 },
});

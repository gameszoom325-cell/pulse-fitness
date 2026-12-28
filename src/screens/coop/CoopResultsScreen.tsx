import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';
import { formatDurationShort } from '../../utils/formatters';

export const CoopResultsScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'CoopResults'>>();
  const { result } = route.params;

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="people" size={38} color={colors.accent} />
          </View>
          <Text style={[TYPOGRAPHY.title, { color: colors.text, textAlign: 'center' }]}>
            Co-op Session Complete!
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginTop: 4, textAlign: 'center' }]}>
            {result.roomName} · {formatDurationShort(result.durationSec)}
          </Text>

          <View style={[styles.summary, { borderTopColor: colors.divider, borderBottomColor: colors.divider }]}>
            <View style={styles.stat}>
              <Text style={[styles.val, { color: colors.accent }]}>{result.teamTotalReps}</Text>
              <Text style={[styles.lbl, { color: colors.textMuted }]}>Team Reps</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.val, { color: colors.text }]}>{result.teamRepGoal}</Text>
              <Text style={[styles.lbl, { color: colors.textMuted }]}>Goal</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.val, { color: colors.text }]}>{result.participantCount}</Text>
              <Text style={[styles.lbl, { color: colors.textMuted }]}>Squad</Text>
            </View>
          </View>

          {result.participantSummaries.map((p) => (
            <View key={p.userId} style={[styles.row, { borderBottomColor: colors.divider }]}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600', flex: 1 }}>
                {p.displayName}
              </Text>
              <Text style={{ color: colors.accent, fontWeight: '700' }}>{p.reps} reps</Text>
            </View>
          ))}

          <Button
            title="Done"
            onPress={() => navigation.navigate('CoopLobby')}
            style={{ width: '100%', marginTop: SPACING.xl }}
          />
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: SPACING.lg },
  badge: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  summary: {
    flexDirection: 'row',
    width: '100%',
    paddingVertical: 18,
    marginVertical: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stat: { flex: 1, alignItems: 'center' },
  val: { fontSize: 24, fontWeight: '700' },
  lbl: { fontSize: 12, marginTop: 2 },
  row: { flexDirection: 'row', width: '100%', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});

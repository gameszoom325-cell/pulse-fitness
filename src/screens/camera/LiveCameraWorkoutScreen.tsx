import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { getPoseDetectorStatus } from '../../services/pose/poseDetector';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';

export const LiveCameraWorkoutScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const detector = getPoseDetectorStatus();

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Live Camera Workout</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={[styles.heroIcon, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="videocam-outline" size={34} color={colors.accent} />
          </View>
          <Text style={[TYPOGRAPHY.title, { color: colors.text }]}>
            On-Device Pose Tracking
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginTop: 6, marginBottom: SPACING.lg }]}>
            Track 7 exercises with front or rear camera preview, joint-angle rep detection, form cues, and instant privacy controls.
          </Text>

          <View style={[styles.statusBox, { backgroundColor: colors.surface }]}>
            <Text style={[styles.badgeLabel, { color: detector.nativeModelLinked ? colors.accent : colors.warning }]}>
              {detector.modeLabel.toUpperCase()}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 4, lineHeight: 19 }]}>
              {detector.note}
            </Text>
          </View>

          <View style={styles.privacyList}>
            {[
              'Camera activates only when you tap Start',
              'Processed locally on your device — zero uploads',
              'Stop camera access instantly at any time',
            ].map((line) => (
              <View key={line} style={styles.privacyRow}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.accent} />
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, flex: 1 }]}>
                  {line}
                </Text>
              </View>
            ))}
          </View>

          <Button
            title="Choose Exercise"
            onPress={() => navigation.navigate('ExerciseSelection')}
            style={{ marginBottom: 12 }}
          />
          <Button
            title="Open Co-op Lobby"
            variant="secondary"
            onPress={() => navigation.navigate('CoopLobby')}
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
  heroIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  statusBox: { borderRadius: 18, padding: 16, marginBottom: SPACING.lg },
  badgeLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  privacyList: { gap: 10, marginBottom: SPACING.xl },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';

const PRIVACY_SECTIONS = [
  {
    title: '1. Private by Default',
    body: 'Your personal health metrics (age, height, weight, workouts, steps, and GPS routes) are strictly private by default. Row Level Security (RLS) isolates every user record in Supabase.',
  },
  {
    title: '2. Location & Territory Privacy',
    body: 'Live GPS coordinates are only collected when you explicitly start a walk/run/hike. Territory capture uses coarse ~110 m grid cells to avoid exposing exact home addresses.',
  },
  {
    title: '3. Local Gallery Backgrounds',
    body: 'Images selected from your device gallery for app backgrounds remain strictly on your device and are never uploaded to PULSE servers unless you explicitly choose to share them.',
  },
  {
    title: '4. Data Export & Account Deletion',
    body: 'You can export your complete fitness history (JSON or CSV) and permanently delete your account and all associated data directly from Profile settings at any time.',
  },
];

const TERMS_SECTIONS = [
  {
    title: '1. Health & Safety Disclaimer',
    body: 'PULSE provides fitness tracking and estimated calorie metrics for informational purposes only, not medical advice. Always follow local laws and stay in safe public areas during outdoor activities.',
  },
  {
    title: '2. Fair Play & Anti-Cheat',
    body: 'Leaderboard entries and territory captures are checked for impossible speeds or implausible jumps. Accounts attempting to manipulate rankings may be flagged or suspended.',
  },
  {
    title: '3. Community Conduct',
    body: 'Harassment, spam, impersonation, or sharing unsafe routes is not permitted. Use the in-app Safety screen to block or report users.',
  },
  {
    title: '4. Open-Source License',
    body: 'PULSE v1.0.0 is released under the MIT License without mandatory paid subscriptions for core tracking features.',
  },
];

export const LegalScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'Legal'>>();
  const isPrivacy = route.params.doc === 'privacy';
  const sections = isPrivacy ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  return (
    <AppBackground screen="profile">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>
            {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
          </Text>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginBottom: SPACING.lg }]}>
            Effective: December 2026 · PULSE v1.0.0
          </Text>
          {sections.map((s) => (
            <View key={s.title} style={{ marginBottom: SPACING.lg }}>
              <Text style={[TYPOGRAPHY.subtitle, { color: colors.text, marginBottom: 6 }]}>
                {s.title}
              </Text>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, lineHeight: 23 }]}>
                {s.body}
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
});

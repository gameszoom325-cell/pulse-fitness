import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { PulseLogo } from '../../components/PulseLogo';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

export const AboutPulseScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();

  return (
    <AppBackground screen="profile">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>About PULSE</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.hero}>
            <PulseLogo size={136} />
            <Text style={[styles.title, { color: colors.text }]}>PULSE</Text>
            <Text style={[styles.tagline, { color: colors.accent }]}>
              TRACK · TRAIN · LEVEL UP
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 6 }]}>
              Version 1.0.3 (Build 4) · MIT Open Source
            </Text>
          </View>

          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, textAlign: 'center', lineHeight: 23, marginBottom: SPACING.xl }]}>
            Privacy-first fitness tracking combining GPS activities, strength logging, live camera workout guidance, social squads, shared streaks, competitions, and co-op sessions.
          </Text>

          {[
            ['Brand Palette', 'Midnight Black · Neon Purple · Electric Cyan · White'],
            ['Privacy', 'Health & camera data stay private by default'],
            ['Backend', 'Supabase Auth, PostgreSQL RLS & Realtime'],
            ['Source', 'github.com/gameszoom325-cell/pulse-fitness'],
          ].map(([k, v]) => (
            <View key={k} style={[styles.row, { borderBottomColor: colors.divider }]}>
              <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '600' }}>{k}</Text>
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: '500', textAlign: 'right', maxWidth: '62%' }}>
                {v}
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
  hero: { alignItems: 'center', marginVertical: SPACING.xl },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: 2, marginTop: 14 },
  tagline: { fontSize: 12, fontWeight: '700', letterSpacing: 2, marginTop: 4 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

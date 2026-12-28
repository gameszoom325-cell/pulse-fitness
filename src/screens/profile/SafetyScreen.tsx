import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { getSupabaseClient } from '../../config/supabase';
import { useAuth } from '../../context/AuthContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

const REPORT_CATEGORIES = [
  'harassment',
  'cheating',
  'spam',
  'unsafe_route',
  'impersonation',
  'other',
] as const;

export const SafetyScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();

  const [reportUser, setReportUser] = useState('');
  const [category, setCategory] = useState<(typeof REPORT_CATEGORIES)[number]>('cheating');
  const [details, setDetails] = useState('');
  const [blockedList, setBlockedList] = useState<string[]>([]);

  const handleSubmitReport = async () => {
    if (!details.trim()) {
      Alert.alert('Details Required', 'Please briefly describe the issue you are reporting.');
      return;
    }
    const supabase = getSupabaseClient();
    if (supabase && user) {
      await supabase.from('user_reports').insert({
        reporter_id: user.id,
        category,
        details: `${reportUser ? `[Target: ${reportUser}] ` : ''}${details.trim()}`,
      }).then(() => undefined, () => undefined);
    }
    Alert.alert('Report Submitted', 'Thank you for helping keep PULSE safe and fair.');
    setReportUser('');
    setDetails('');
  };

  const handleBlock = () => {
    const target = reportUser.trim();
    if (!target) {
      Alert.alert('Enter Username', 'Enter the display name or ID of the user to block.');
      return;
    }
    if (!blockedList.includes(target)) {
      setBlockedList((prev) => [target, ...prev]);
    }
    Alert.alert('User Blocked', `${target} has been added to your blocked list.`);
  };

  return (
    <AppBackground screen="profile">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Safety & Reporting</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>REPORT OR BLOCK A USER</Text>
          <Input
            label="User Display Name or ID (optional for route reports)"
            value={reportUser}
            onChangeText={setReportUser}
            placeholder="e.g. username"
          />

          <Text style={[styles.label, { color: colors.textSecondary }]}>Reason</Text>
          <View style={styles.pills}>
            {REPORT_CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                onPress={() => setCategory(c)}
                style={[styles.pill, { backgroundColor: category === c ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: category === c ? colors.accentText : colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                  {c.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Input
            label="Details"
            value={details}
            onChangeText={setDetails}
            placeholder="Describe what happened..."
            multiline
            style={{ minHeight: 84, textAlignVertical: 'top', paddingTop: 12 }}
          />

          <View style={styles.btnRow}>
            <Button title="Submit Report" onPress={handleSubmitReport} style={{ flex: 1 }} />
            <Button title="Block User" variant="secondary" onPress={handleBlock} style={{ flex: 1 }} />
          </View>

          {blockedList.length > 0 ? (
            <>
              <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
                BLOCKED USERS ({blockedList.length})
              </Text>
              {blockedList.map((name) => (
                <View key={name} style={[styles.row, { borderBottomColor: colors.divider }]}>
                  <Text style={{ color: colors.text, fontSize: 15 }}>{name}</Text>
                  <TouchableOpacity onPress={() => setBlockedList((prev) => prev.filter((x) => x !== name))}>
                    <Text style={{ color: colors.accent, fontWeight: '600' }}>Unblock</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </>
          ) : null}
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
  label: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

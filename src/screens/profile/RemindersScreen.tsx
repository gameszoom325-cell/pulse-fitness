import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { Input } from '../../components/Input';
import { WEEKDAY_LABELS } from '../../config/constants';
import { useData } from '../../context/DataContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { ReminderType } from '../../types/database';
import { formatTimeOfDay } from '../../utils/formatters';
import { validateReminderInput } from '../../utils/validation';

const REMINDER_TYPES: { value: ReminderType; label: string; defaultTitle: string; defaultBody: string }[] = [
  { value: 'workout', label: 'Workout', defaultTitle: 'Workout Time', defaultBody: 'Ready to train with PULSE?' },
  { value: 'walking', label: 'Walking', defaultTitle: 'Take a Walk', defaultBody: 'A short walk boosts energy and focus.' },
  { value: 'water', label: 'Water', defaultTitle: 'Hydration Check', defaultBody: 'Drink a glass of water.' },
  { value: 'custom', label: 'Custom', defaultTitle: 'Move Reminder', defaultBody: '' },
];

export const RemindersScreen: React.FC = () => {
  const { colors } = useTheme();
  const { reminders, saveReminder, toggleReminder, deleteReminder } = useData();
  const navigation = useNavigation();

  const [showModal, setShowModal] = useState(false);
  const [type, setType] = useState<ReminderType>('workout');
  const [title, setTitle] = useState('Workout Time');
  const [body, setBody] = useState('Ready to train with PULSE?');
  const [hour, setHour] = useState('7');
  const [minute, setMinute] = useState('30');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [error, setError] = useState<string | null>(null);

  const toggleDay = (day: number) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleSave = async () => {
    const h = Number(hour);
    const m = Number(minute);
    const err = validateReminderInput({ title, hour: h, minute: m, daysOfWeek: days });
    if (err) {
      setError(err);
      return;
    }
    await saveReminder({
      type,
      title,
      body,
      hour: h,
      minute: m,
      daysOfWeek: days,
      intervalMinutes: null,
      enabled: true,
    });
    setShowModal(false);
    setError(null);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Reminders</Text>
          <TouchableOpacity onPress={() => setShowModal(true)}>
            <Ionicons name="add" size={26} color={colors.accent} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginBottom: SPACING.md }]}>
            All reminders are optional and scheduled locally on your device.
          </Text>

          {reminders.length === 0 ? (
            <EmptyState
              icon="notifications-outline"
              title="No reminders configured"
              description="Add optional workout, walking, water, or custom reminders."
              actionLabel="Add Reminder"
              onAction={() => setShowModal(true)}
            />
          ) : (
            reminders.map((rem) => (
              <View key={rem.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.time, { color: colors.text }]}>
                    {formatTimeOfDay(rem.hour, rem.minute)}
                  </Text>
                  <Text style={[styles.title, { color: colors.textSecondary }]}>
                    {rem.title} · {rem.type}
                  </Text>
                  <Text style={[styles.days, { color: colors.textMuted }]}>
                    {rem.daysOfWeek.map((d) => WEEKDAY_LABELS[d]).join(', ')}
                  </Text>
                </View>
                <Switch
                  value={rem.enabled}
                  onValueChange={(val) => toggleReminder(rem.id, val)}
                  trackColor={{ true: colors.accent, false: colors.surfaceElevated }}
                />
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert('Delete Reminder', `Remove "${rem.title}"?`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteReminder(rem.id) },
                    ])
                  }
                  style={{ marginLeft: 10 }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>

        <Modal visible={showModal} animationType="slide" transparent>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: colors.backgroundSecondary }]}>
              <View style={styles.modalHeader}>
                <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>New Reminder</Text>
                <TouchableOpacity onPress={() => setShowModal(false)}>
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.typeRow}>
                {REMINDER_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t.value}
                    onPress={() => {
                      setType(t.value);
                      setTitle(t.defaultTitle);
                      setBody(t.defaultBody);
                    }}
                    style={[
                      styles.pill,
                      { backgroundColor: type === t.value ? colors.accent : colors.surface },
                    ]}
                  >
                    <Text style={{ color: type === t.value ? colors.accentText : colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Input label="Title" value={title} onChangeText={setTitle} />
              <Input label="Message" value={body} onChangeText={setBody} />

              <View style={styles.timeRow}>
                <View style={{ flex: 1 }}>
                  <Input label="Hour (0-23)" value={hour} onChangeText={setHour} keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Minute (0-59)" value={minute} onChangeText={setMinute} keyboardType="number-pad" />
                </View>
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Days</Text>
              <View style={styles.daysRow}>
                {WEEKDAY_LABELS.map((lbl, idx) => {
                  const active = days.includes(idx);
                  return (
                    <TouchableOpacity
                      key={lbl}
                      onPress={() => toggleDay(idx)}
                      style={[
                        styles.dayChip,
                        { backgroundColor: active ? colors.accent : colors.surface },
                      ]}
                    >
                      <Text style={{ color: active ? colors.accentText : colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
                        {lbl.slice(0, 2)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {error ? <Text style={{ color: colors.danger, marginVertical: 8 }}>{error}</Text> : null}

              <Button title="Save Reminder" onPress={handleSave} style={{ marginTop: 14 }} />
            </View>
          </View>
        </Modal>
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
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 40 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  time: { fontSize: 22, fontWeight: '700' },
  title: { fontSize: 14, fontWeight: '500', marginTop: 2 },
  days: { fontSize: 12, marginTop: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: SPACING.lg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  timeRow: { flexDirection: 'row', gap: 10 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  dayChip: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});

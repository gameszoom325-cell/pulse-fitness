import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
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
import { Input } from '../../components/Input';
import { ACCENT_PRESETS, ACTIVITY_LEVELS, FITNESS_GOALS } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { getHealthPlatformService, type HealthPlatformStatus } from '../../services/health';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { AccentColorKey, ThemeMode } from '../../types/database';
import type { RootStackParamList } from '../../types/navigation';
import { validateProfileInput } from '../../utils/validation';

export const ProfileScreen: React.FC = () => {
  const { colors, preferences, setMode, setAccentColor, setBackgroundImage, setBackgroundScrimOpacity } = useTheme();
  const { user, updateProfile, signOut, deleteAccount } = useAuth();
  const { syncStatus, syncNow } = useData();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [age, setAge] = useState(user?.age ? String(user.age) : '');
  const [heightCm, setHeightCm] = useState(user?.heightCm ? String(user.heightCm) : '');
  const [weightKg, setWeightKg] = useState(user?.weightKg ? String(user.weightKg) : '');
  const [dailyStepGoal, setDailyStepGoal] = useState(String(user?.dailyStepGoal ?? 8000));
  const [saving, setSaving] = useState(false);
  const [healthStatus, setHealthStatus] = useState<HealthPlatformStatus | null>(null);

  useEffect(() => {
    getHealthPlatformService().getStatus().then(setHealthStatus).catch(() => undefined);
  }, []);

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Allow gallery access to choose a profile picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await updateProfile({ avatarUrl: result.assets[0].uri });
    }
  };

  const pickBackgroundImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Allow gallery access to choose a background image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      const uri = result.assets[0].uri;
      setBackgroundImage(uri);
      await updateProfile({
        themePreferences: { ...preferences, backgroundImageUri: uri },
      });
    }
  };

  const handleSaveProfile = async () => {
    const err = validateProfileInput({ displayName, age, heightCm, weightKg, dailyStepGoal });
    if (err) {
      Alert.alert('Check Your Details', err);
      return;
    }
    setSaving(true);
    try {
      const res = await updateProfile({
        displayName: displayName.trim(),
        age: age.trim() ? Number(age) : null,
        heightCm: heightCm.trim() ? Number(heightCm) : null,
        weightKg: weightKg.trim() ? Number(weightKg) : null,
        dailyStepGoal: dailyStepGoal.trim() ? Number(dailyStepGoal) : 8000,
      });
      Alert.alert('Saved', res.message ?? 'Profile updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This permanently deletes your profile, workouts, GPS routes, and personal records. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteAccount();
            if (!res.ok) Alert.alert('Error', res.error ?? 'Could not delete account.');
          },
        },
      ]
    );
  };

  return (
    <AppBackground screen="profile">
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={[TYPOGRAPHY.title, { color: colors.text, marginBottom: SPACING.lg }]}>
            Profile
          </Text>

          {/* Avatar + Name Header */}
          <View style={styles.avatarRow}>
            <TouchableOpacity onPress={pickAvatar} style={[styles.avatarWrap, { backgroundColor: colors.surfaceElevated }]}>
              {user?.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.avatarImg} />
              ) : (
                <Ionicons name="person" size={32} color={colors.textMuted} />
              )}
              <View style={[styles.camBadge, { backgroundColor: colors.accent }]}>
                <Ionicons name="camera" size={12} color={colors.accentText} />
              </View>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>
                {user?.displayName || 'Athlete'}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>{user?.email}</Text>
            </View>
          </View>

          {/* Body Metrics & Goals */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>PERSONAL METRICS</Text>
          <Input label="Display Name" value={displayName} onChangeText={setDisplayName} />
          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <Input label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="—" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Height (cm)" value={heightCm} onChangeText={setHeightCm} keyboardType="decimal-pad" placeholder="—" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Weight (kg)" value={weightKg} onChangeText={setWeightKg} keyboardType="decimal-pad" placeholder="—" />
            </View>
          </View>
          <Input
            label="Daily Step Goal"
            value={dailyStepGoal}
            onChangeText={setDailyStepGoal}
            keyboardType="number-pad"
          />

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Fitness Goal</Text>
          <View style={styles.wrapPills}>
            {FITNESS_GOALS.map((g) => {
              const active = user?.fitnessGoal === g.value;
              return (
                <TouchableOpacity
                  key={g.value}
                  onPress={() => updateProfile({ fitnessGoal: g.value })}
                  style={[styles.pill, { backgroundColor: active ? colors.accent : colors.surface }]}
                >
                  <Text style={{ color: active ? colors.accentText : colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                    {g.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Activity Level</Text>
          <View style={styles.wrapPills}>
            {ACTIVITY_LEVELS.map((lvl) => {
              const active = user?.activityLevel === lvl.value;
              return (
                <TouchableOpacity
                  key={lvl.value}
                  onPress={() => updateProfile({ activityLevel: lvl.value })}
                  style={[styles.pill, { backgroundColor: active ? colors.accent : colors.surface }]}
                >
                  <Text style={{ color: active ? colors.accentText : colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                    {lvl.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Button title="Save Profile" onPress={handleSaveProfile} loading={saving} style={{ marginTop: 10, marginBottom: SPACING.xl }} />

          {/* Units */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>UNITS</Text>
          <View style={[styles.settingRow, { borderBottomColor: colors.divider }]}>
            <Text style={[styles.settingText, { color: colors.text }]}>Weight Unit</Text>
            <View style={styles.dualToggle}>
              {(['kg', 'lb'] as const).map((u) => (
                <TouchableOpacity
                  key={u}
                  onPress={() => updateProfile({ weightUnit: u })}
                  style={[styles.smallSeg, { backgroundColor: user?.weightUnit === u ? colors.accent : colors.surface }]}
                >
                  <Text style={{ color: user?.weightUnit === u ? colors.accentText : colors.textSecondary, fontWeight: '600', fontSize: 12 }}>
                    {u.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={[styles.settingRow, { borderBottomColor: colors.divider }]}>
            <Text style={[styles.settingText, { color: colors.text }]}>Distance Unit</Text>
            <View style={styles.dualToggle}>
              {(['km', 'mi'] as const).map((u) => (
                <TouchableOpacity
                  key={u}
                  onPress={() => updateProfile({ distanceUnit: u })}
                  style={[styles.smallSeg, { backgroundColor: user?.distanceUnit === u ? colors.accent : colors.surface }]}
                >
                  <Text style={{ color: user?.distanceUnit === u ? colors.accentText : colors.textSecondary, fontWeight: '600', fontSize: 12 }}>
                    {u.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Theme & Appearance */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            APPEARANCE & THEME
          </Text>
          <View style={styles.wrapPills}>
            {(['dark', 'light', 'system'] as ThemeMode[]).map((m) => (
              <TouchableOpacity
                key={m}
                onPress={() => {
                  setMode(m);
                  updateProfile({ themePreferences: { ...preferences, mode: m } });
                }}
                style={[styles.pill, { backgroundColor: preferences.mode === m ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: preferences.mode === m ? colors.accentText : colors.textSecondary, fontSize: 13, fontWeight: '600', textTransform: 'capitalize' }}>
                  {m}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Accent Color</Text>
          <View style={styles.colorRow}>
            {(Object.keys(ACCENT_PRESETS) as AccentColorKey[]).map((key) => {
              const preset = ACCENT_PRESETS[key];
              const active = preferences.accentColor === key;
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => {
                    setAccentColor(key);
                    updateProfile({ themePreferences: { ...preferences, accentColor: key } });
                  }}
                  style={[
                    styles.swatch,
                    { backgroundColor: preset.primary, borderWidth: active ? 3 : 0, borderColor: colors.text },
                  ]}
                />
              );
            })}
          </View>

          <View style={styles.bgRow}>
            <Button
              title={preferences.backgroundImageUri ? 'Change Background' : 'Pick Gallery Background'}
              variant="secondary"
              onPress={pickBackgroundImage}
              style={{ flex: 1 }}
            />
            {preferences.backgroundImageUri ? (
              <Button
                title="Clear"
                variant="ghost"
                onPress={() => {
                  setBackgroundImage(null);
                  updateProfile({ themePreferences: { ...preferences, backgroundImageUri: null } });
                }}
              />
            ) : null}
          </View>

          {preferences.backgroundImageUri ? (
            <View style={styles.scrimRow}>
              <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                Readability Overlay: {Math.round(preferences.backgroundScrimOpacity * 100)}%
              </Text>
              <View style={styles.dualToggle}>
                {[0.6, 0.72, 0.85].map((op) => (
                  <TouchableOpacity
                    key={op}
                    onPress={() => {
                      setBackgroundScrimOpacity(op);
                      updateProfile({ themePreferences: { ...preferences, backgroundScrimOpacity: op } });
                    }}
                    style={[
                      styles.smallSeg,
                      {
                        backgroundColor:
                          Math.abs(preferences.backgroundScrimOpacity - op) < 0.04
                            ? colors.accent
                            : colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color:
                          Math.abs(preferences.backgroundScrimOpacity - op) < 0.04
                            ? colors.accentText
                            : colors.textSecondary,
                        fontSize: 12,
                        fontWeight: '600',
                      }}
                    >
                      {Math.round(op * 100)}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {/* Reminders & Health Integration */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            NOTIFICATIONS & HEALTH
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Reminders')}
            style={[styles.settingRow, { borderBottomColor: colors.divider }]}
          >
            <View style={styles.rowIconText}>
              <Ionicons name="notifications-outline" size={20} color={colors.accent} />
              <Text style={[styles.settingText, { color: colors.text }]}>Activity & Water Reminders</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={[styles.healthNote, { borderBottomColor: colors.divider }]}>
            <Text style={[styles.settingText, { color: colors.text }]}>
              {healthStatus?.displayName ?? 'Health Platform'}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 4, lineHeight: 18 }]}>
              {healthStatus?.note ?? 'Checking availability...'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => syncNow()}
            style={[styles.settingRow, { borderBottomColor: colors.divider }]}
          >
            <View style={styles.rowIconText}>
              <Ionicons name="sync-outline" size={20} color={colors.info} />
              <Text style={[styles.settingText, { color: colors.text }]}>
                Sync Queue ({syncStatus.pendingCount} pending)
              </Text>
            </View>
            <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600' }}>Sync</Text>
          </TouchableOpacity>

          {/* Privacy Settings */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            PRIVACY (PRIVATE BY DEFAULT)
          </Text>
          {(
            [
              ['shareActivityStats', 'Share activity summaries'],
              ['shareWorkoutHistory', 'Share workout history'],
              ['shareLocationRoutes', 'Share GPS route maps'],
            ] as const
          ).map(([key, label]) => (
            <View key={key} style={[styles.settingRow, { borderBottomColor: colors.divider }]}>
              <Text style={[styles.settingText, { color: colors.text }]}>{label}</Text>
              <Switch
                value={Boolean(user?.privacySettings[key])}
                onValueChange={(val) => {
                  void updateProfile({
                    privacySettings: {
                      ...(user?.privacySettings ?? {
                        profileVisibility: 'private',
                        shareActivityStats: false,
                        shareWorkoutHistory: false,
                        shareLocationRoutes: false,
                        analyticsOptIn: false,
                      }),
                      [key]: val,
                    },
                  });
                }}
                trackColor={{ true: colors.accent, false: colors.surfaceElevated }}
              />
            </View>
          ))}

          {/* Customization, Safety & Legal */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            CUSTOMIZATION & LEGAL
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Customization')}
            style={[styles.settingRow, { borderBottomColor: colors.divider }]}
          >
            <View style={styles.rowIconText}>
              <Ionicons name="color-palette-outline" size={20} color={colors.accent} />
              <Text style={[styles.settingText, { color: colors.text }]}>
                Customization Center & Export
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Safety')}
            style={[styles.settingRow, { borderBottomColor: colors.divider }]}
          >
            <View style={styles.rowIconText}>
              <Ionicons name="shield-outline" size={20} color={colors.warning} />
              <Text style={[styles.settingText, { color: colors.text }]}>
                Safety, Block & Report
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Legal', { doc: 'privacy' })}
            style={[styles.settingRow, { borderBottomColor: colors.divider }]}
          >
            <Text style={[styles.settingText, { color: colors.textSecondary }]}>Privacy Policy</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Legal', { doc: 'terms' })}
            style={[styles.settingRow, { borderBottomColor: colors.divider }]}
          >
            <Text style={[styles.settingText, { color: colors.textSecondary }]}>Terms of Service</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('AboutPulse')}
            style={[styles.settingRow, { borderBottomColor: colors.divider }]}
          >
            <Text style={[styles.settingText, { color: colors.textSecondary }]}>About PULSE</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Account Actions */}
          <View style={styles.accountActions}>
            <Button title="Sign Out" variant="secondary" onPress={signOut} />
            <Button title="Delete Account" variant="ghost" onPress={handleDeleteAccount} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: 110 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: SPACING.xl },
  avatarWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: 72, height: 72, borderRadius: 36 },
  camBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 12 },
  rowGap: { flexDirection: 'row', gap: 10 },
  subLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  wrapPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIconText: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingText: { fontSize: 15, fontWeight: '500' },
  dualToggle: { flexDirection: 'row', gap: 6 },
  smallSeg: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  colorRow: { flexDirection: 'row', gap: 14, marginBottom: SPACING.md },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  bgRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  scrimRow: { marginTop: 14 },
  healthNote: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  accountActions: { marginTop: SPACING.xl, gap: 10 },
});

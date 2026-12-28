import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { ACCENT_PRESETS } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import {
  SPACING,
  TYPOGRAPHY,
  type AnimationPreference,
  type BackgroundPosition,
  type BackgroundSlot,
  type ButtonStyleMode,
  type NavigationAppearance,
  type SurfaceThemePreset,
  type TypographyScale,
} from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { AccentColorKey, ThemeMode } from '../../types/database';
import { buildFitnessExportJson, buildWorkoutsCsv } from '../../utils/dataExport';

const RING_SWATCHES = ['#10B981', '#0EA5E9', '#F97316', '#8B5CF6', '#F59E0B', '#F43F5E'];
const BG_SLOTS: Array<{ id: BackgroundSlot; label: string }> = [
  { id: 'global', label: 'App-Wide' },
  { id: 'home', label: 'Home' },
  { id: 'workout', label: 'Workout' },
  { id: 'profile', label: 'Profile' },
];

export const CustomizationScreen: React.FC = () => {
  const {
    colors,
    preferences,
    customization,
    setMode,
    setAccentColor,
    updateCustomization,
    updateScreenBackground,
    resetScreenBackground,
    moveDashboardWidget,
    toggleDashboardWidget,
    resetCustomization,
  } = useTheme();
  const { user, updateProfile } = useAuth();
  const { sessions, gpsActivities, dailyActivities, personalRecords } = useData();
  const navigation = useNavigation();

  const [activeSlot, setActiveSlot] = useState<BackgroundSlot>('global');
  const slotBg = customization.screenBackgrounds[activeSlot];

  const pickSlotBackground = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Allow gallery access to choose a private local background.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.72,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      updateScreenBackground(activeSlot, { uri: result.assets[0].uri });
    }
  };

  const handleExport = async (format: 'json' | 'csv') => {
    const payload =
      format === 'json'
        ? buildFitnessExportJson({
            profile: user,
            sessions,
            gpsActivities,
            dailyActivities,
            personalRecords,
          })
        : buildWorkoutsCsv(sessions, gpsActivities);
    await Share.share({
      title: `PULSE Fitness Export (${format.toUpperCase()})`,
      message: payload,
    });
  };

  return (
    <AppBackground screen="profile">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Customization</Text>
          <TouchableOpacity
            onPress={() =>
              Alert.alert('Reset Appearance', 'Restore default theme, layout, and backgrounds?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Reset', style: 'destructive', onPress: resetCustomization },
              ])
            }
          >
            <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600' }}>Reset</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Theme Mode & Surface Presets */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>THEME MODE</Text>
          <View style={styles.pills}>
            {(['dark', 'light', 'system'] as ThemeMode[]).map((m) => (
              <TouchableOpacity
                key={m}
                onPress={() => {
                  setMode(m);
                  void updateProfile({ themePreferences: { ...preferences, mode: m } });
                }}
                style={[styles.pill, { backgroundColor: preferences.mode === m ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: preferences.mode === m ? colors.accentText : colors.textSecondary, fontWeight: '600', textTransform: 'capitalize' }}>
                  {m}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Primary Surface Theme</Text>
          <View style={styles.pills}>
            {(['minimal', 'midnight', 'aurora', 'sand'] as SurfaceThemePreset[]).map((p) => (
              <TouchableOpacity
                key={p}
                onPress={() => updateCustomization({ primaryTheme: p })}
                style={[styles.pill, { backgroundColor: customization.primaryTheme === p ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: customization.primaryTheme === p ? colors.accentText : colors.textSecondary, fontWeight: '600', textTransform: 'capitalize' }}>
                  {p}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Accent Color</Text>
          <View style={styles.swatchRow}>
            {(Object.keys(ACCENT_PRESETS) as AccentColorKey[]).map((key) => (
              <TouchableOpacity
                key={key}
                onPress={() => setAccentColor(key)}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: ACCENT_PRESETS[key].primary,
                    borderWidth: preferences.accentColor === key ? 3 : 0,
                    borderColor: colors.text,
                  },
                ]}
              />
            ))}
          </View>

          {/* Progress Ring Colors */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            PROGRESS RING COLORS
          </Text>
          {(['steps', 'active', 'calories', 'distance'] as const).map((ringKey) => (
            <View key={ringKey} style={styles.ringRow}>
              <Text style={[styles.ringLabel, { color: colors.text, textTransform: 'capitalize' }]}>
                {ringKey}
              </Text>
              <View style={styles.ringSwatches}>
                {RING_SWATCHES.map((hex) => (
                  <TouchableOpacity
                    key={hex}
                    onPress={() =>
                      updateCustomization({
                        ringColors: { ...customization.ringColors, [ringKey]: hex },
                      })
                    }
                    style={[
                      styles.smallSwatch,
                      {
                        backgroundColor: hex,
                        borderWidth: customization.ringColors[ringKey] === hex ? 2.5 : 0,
                        borderColor: colors.text,
                      },
                    ]}
                  />
                ))}
              </View>
            </View>
          ))}

          {/* Navigation, Button, Typography, Animation */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            INTERFACE & PERFORMANCE
          </Text>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Navigation Bar</Text>
          <View style={styles.pills}>
            {(['floating', 'classic', 'minimal'] as NavigationAppearance[]).map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => updateCustomization({ navigationAppearance: n })}
                style={[styles.pill, { backgroundColor: customization.navigationAppearance === n ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: customization.navigationAppearance === n ? colors.accentText : colors.textSecondary, fontWeight: '600', textTransform: 'capitalize' }}>
                  {n}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Button Style</Text>
          <View style={styles.pills}>
            {(['pill', 'rounded', 'sharp'] as ButtonStyleMode[]).map((b) => (
              <TouchableOpacity
                key={b}
                onPress={() => updateCustomization({ buttonStyle: b })}
                style={[styles.pill, { backgroundColor: customization.buttonStyle === b ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: customization.buttonStyle === b ? colors.accentText : colors.textSecondary, fontWeight: '600', textTransform: 'capitalize' }}>
                  {b}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Typography Scale</Text>
          <View style={styles.pills}>
            {(['compact', 'default', 'spacious'] as TypographyScale[]).map((t) => (
              <TouchableOpacity
                key={t}
                onPress={() => updateCustomization({ typographyScale: t })}
                style={[styles.pill, { backgroundColor: customization.typographyScale === t ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: customization.typographyScale === t ? colors.accentText : colors.textSecondary, fontWeight: '600', textTransform: 'capitalize' }}>
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Animations (optimize for low-end devices)
          </Text>
          <View style={styles.pills}>
            {(['full', 'reduced', 'none'] as AnimationPreference[]).map((a) => (
              <TouchableOpacity
                key={a}
                onPress={() => updateCustomization({ animationPreference: a })}
                style={[styles.pill, { backgroundColor: customization.animationPreference === a ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: customization.animationPreference === a ? colors.accentText : colors.textSecondary, fontWeight: '600', textTransform: 'capitalize' }}>
                  {a}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Per-Screen Gallery Backgrounds */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            PRIVATE GALLERY BACKGROUNDS
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginBottom: 10 }]}>
            Stored locally on your device only. Never uploaded to the backend.
          </Text>
          <View style={styles.pills}>
            {BG_SLOTS.map((slot) => (
              <TouchableOpacity
                key={slot.id}
                onPress={() => setActiveSlot(slot.id)}
                style={[styles.pill, { backgroundColor: activeSlot === slot.id ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: activeSlot === slot.id ? colors.accentText : colors.textSecondary, fontWeight: '600' }}>
                  {slot.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.rowGap}>
            <Button
              title={slotBg.uri ? 'Change Image' : `Pick ${activeSlot} Image`}
              variant="secondary"
              onPress={pickSlotBackground}
              style={{ flex: 1 }}
            />
            {slotBg.uri ? (
              <Button
                title="Reset"
                variant="ghost"
                onPress={() => resetScreenBackground(activeSlot)}
              />
            ) : null}
          </View>

          {slotBg.uri ? (
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Positioning</Text>
              <View style={styles.pills}>
                {(['cover', 'contain', 'center'] as BackgroundPosition[]).map((pos) => (
                  <TouchableOpacity
                    key={pos}
                    onPress={() => updateScreenBackground(activeSlot, { position: pos })}
                    style={[styles.pill, { backgroundColor: slotBg.position === pos ? colors.accentSoft : colors.surface }]}
                  >
                    <Text style={{ color: slotBg.position === pos ? colors.accent : colors.textSecondary, fontWeight: '600' }}>
                      {pos}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Blur: {slotBg.blurRadius}px
              </Text>
              <View style={styles.pills}>
                {[0, 4, 10, 18].map((blur) => (
                  <TouchableOpacity
                    key={blur}
                    onPress={() => updateScreenBackground(activeSlot, { blurRadius: blur })}
                    style={[styles.pill, { backgroundColor: slotBg.blurRadius === blur ? colors.accentSoft : colors.surface }]}
                  >
                    <Text style={{ color: slotBg.blurRadius === blur ? colors.accent : colors.textSecondary, fontWeight: '600' }}>
                      {blur}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Brightness: {Math.round(slotBg.brightness * 100)}%
              </Text>
              <View style={styles.pills}>
                {[0.65, 0.85, 1, 1.15].map((br) => (
                  <TouchableOpacity
                    key={br}
                    onPress={() => updateScreenBackground(activeSlot, { brightness: br })}
                    style={[styles.pill, { backgroundColor: Math.abs(slotBg.brightness - br) < 0.03 ? colors.accentSoft : colors.surface }]}
                  >
                    <Text style={{ color: Math.abs(slotBg.brightness - br) < 0.03 ? colors.accent : colors.textSecondary, fontWeight: '600' }}>
                      {Math.round(br * 100)}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Readability Overlay: {Math.round(slotBg.scrimOpacity * 100)}%
              </Text>
              <View style={styles.pills}>
                {[0.58, 0.72, 0.84, 0.92].map((op) => (
                  <TouchableOpacity
                    key={op}
                    onPress={() => updateScreenBackground(activeSlot, { scrimOpacity: op })}
                    style={[styles.pill, { backgroundColor: Math.abs(slotBg.scrimOpacity - op) < 0.03 ? colors.accentSoft : colors.surface }]}
                  >
                    <Text style={{ color: Math.abs(slotBg.scrimOpacity - op) < 0.03 ? colors.accent : colors.textSecondary, fontWeight: '600' }}>
                      {Math.round(op * 100)}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {/* Dashboard Widgets Reorder & Visibility */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            DASHBOARD LAYOUT
          </Text>
          {customization.dashboardWidgets.map((w, idx) => (
            <View key={w.id} style={[styles.widgetRow, { borderBottomColor: colors.divider }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '500' }}>{w.label}</Text>
              </View>
              <TouchableOpacity
                disabled={idx === 0}
                onPress={() => moveDashboardWidget(idx, 'up')}
                style={[styles.iconBtn, { opacity: idx === 0 ? 0.3 : 1 }]}
              >
                <Ionicons name="arrow-up" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity
                disabled={idx === customization.dashboardWidgets.length - 1}
                onPress={() => moveDashboardWidget(idx, 'down')}
                style={[
                  styles.iconBtn,
                  { opacity: idx === customization.dashboardWidgets.length - 1 ? 0.3 : 1 },
                ]}
              >
                <Ionicons name="arrow-down" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
              <Switch
                value={w.visible}
                onValueChange={() => toggleDashboardWidget(w.id)}
                trackColor={{ true: colors.accent, false: colors.surfaceElevated }}
              />
            </View>
          ))}

          {/* Sound, Vibration & Default Activity */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            FEEDBACK & DEFAULTS
          </Text>
          <View style={[styles.widgetRow, { borderBottomColor: colors.divider }]}>
            <Text style={{ color: colors.text, fontSize: 15, flex: 1 }}>Notification Sounds</Text>
            <Switch
              value={customization.notificationSoundEnabled}
              onValueChange={(val) => updateCustomization({ notificationSoundEnabled: val })}
              trackColor={{ true: colors.accent, false: colors.surfaceElevated }}
            />
          </View>
          <View style={[styles.widgetRow, { borderBottomColor: colors.divider }]}>
            <Text style={{ color: colors.text, fontSize: 15, flex: 1 }}>Vibration / Haptics</Text>
            <Switch
              value={customization.vibrationEnabled}
              onValueChange={(val) => updateCustomization({ vibrationEnabled: val })}
              trackColor={{ true: colors.accent, false: colors.surfaceElevated }}
            />
          </View>
          <Text style={[styles.label, { color: colors.textSecondary, marginTop: 12 }]}>
            Default Activity Mode
          </Text>
          <View style={styles.pills}>
            {(['walk', 'run', 'hike'] as const).map((act) => (
              <TouchableOpacity
                key={act}
                onPress={() => updateCustomization({ defaultActivityType: act })}
                style={[styles.pill, { backgroundColor: customization.defaultActivityType === act ? colors.accent : colors.surface }]}
              >
                <Text style={{ color: customization.defaultActivityType === act ? colors.accentText : colors.textSecondary, fontWeight: '600', textTransform: 'capitalize' }}>
                  {act}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Fitness History Export */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.xl }]}>
            EXPORT FITNESS HISTORY
          </Text>
          <View style={styles.rowGap}>
            <Button title="Export JSON" variant="secondary" onPress={() => handleExport('json')} style={{ flex: 1 }} />
            <Button title="Export CSV" variant="secondary" onPress={() => handleExport('csv')} style={{ flex: 1 }} />
          </View>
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
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 60 },
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 8, marginTop: 8 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  swatchRow: { flexDirection: 'row', gap: 14, marginTop: 4 },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  ringRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  ringLabel: { fontSize: 14, fontWeight: '500' },
  ringSwatches: { flexDirection: 'row', gap: 8 },
  smallSwatch: { width: 24, height: 24, borderRadius: 12 },
  rowGap: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 4 },
  widgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: { padding: 6 },
});

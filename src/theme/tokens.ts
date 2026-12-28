import { ACCENT_PRESETS } from '../config/constants';
import type { AccentColorKey } from '../types/database';

export type NavigationAppearance = 'floating' | 'classic' | 'minimal';
export type ButtonStyleMode = 'pill' | 'rounded' | 'sharp';
export type TypographyScale = 'compact' | 'default' | 'spacious';
export type AnimationPreference = 'full' | 'reduced' | 'none';
export type SurfaceThemePreset = 'minimal' | 'midnight' | 'aurora' | 'sand';
export type BackgroundSlot = 'global' | 'home' | 'workout' | 'profile';
export type BackgroundPosition = 'cover' | 'contain' | 'center';

export type DashboardWidgetId =
  | 'hero_steps'
  | 'sub_rings'
  | 'quick_start'
  | 'social_hub'
  | 'recent_activity';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  label: string;
  visible: boolean;
}

export interface ScreenBackgroundConfig {
  uri: string | null;
  position: BackgroundPosition;
  blurRadius: number; // 0..20
  brightness: number; // 0.5..1.25 (simulated via dark/light veil)
  scrimOpacity: number; // 0.55..0.92
}

export interface RingColorPreferences {
  steps: string;
  active: string;
  calories: string;
  distance: string;
}

export interface CustomizationPreferences {
  primaryTheme: SurfaceThemePreset;
  secondaryTheme: SurfaceThemePreset;
  navigationAppearance: NavigationAppearance;
  buttonStyle: ButtonStyleMode;
  typographyScale: TypographyScale;
  animationPreference: AnimationPreference;
  ringColors: RingColorPreferences;
  screenBackgrounds: Record<BackgroundSlot, ScreenBackgroundConfig>;
  dashboardWidgets: DashboardWidgetConfig[];
  defaultActivityType: 'walk' | 'run' | 'hike';
  notificationSoundEnabled: boolean;
  vibrationEnabled: boolean;
}

export interface ThemeColors {
  isDark: boolean;
  background: string;
  backgroundSecondary: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  divider: string;
  accent: string;
  accentSoft: string;
  accentLight: string;
  accentText: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  ringTrack: string;
  tabBarBg: string;
  scrimBase: string;
}

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 44,
} as const;

export const RADIUS = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  hero: { fontSize: 40, fontWeight: '700' as const, letterSpacing: -1.2 },
  title: { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.6 },
  section: { fontSize: 19, fontWeight: '600' as const, letterSpacing: -0.3 },
  subtitle: { fontSize: 16, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '500' as const },
  micro: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.6 },
} as const;

export const DEFAULT_SCREEN_BACKGROUND: ScreenBackgroundConfig = {
  uri: null,
  position: 'cover',
  blurRadius: 0,
  brightness: 1,
  scrimOpacity: 0.72,
};

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'hero_steps', label: 'Daily Step Ring', visible: true },
  { id: 'sub_rings', label: 'Activity Rings', visible: true },
  { id: 'quick_start', label: 'Quick Start Actions', visible: true },
  { id: 'social_hub', label: 'Social & Play Entry', visible: true },
  { id: 'recent_activity', label: 'Recent Activity Feed', visible: true },
];

export const DEFAULT_CUSTOMIZATION: CustomizationPreferences = {
  primaryTheme: 'minimal',
  secondaryTheme: 'midnight',
  navigationAppearance: 'floating',
  buttonStyle: 'pill',
  typographyScale: 'default',
  animationPreference: 'full',
  ringColors: {
    steps: '#10B981',
    active: '#38BDF8',
    calories: '#F97316',
    distance: '#34D399',
  },
  screenBackgrounds: {
    global: { ...DEFAULT_SCREEN_BACKGROUND },
    home: { ...DEFAULT_SCREEN_BACKGROUND },
    workout: { ...DEFAULT_SCREEN_BACKGROUND },
    profile: { ...DEFAULT_SCREEN_BACKGROUND },
  },
  dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })),
  defaultActivityType: 'run',
  notificationSoundEnabled: true,
  vibrationEnabled: true,
};

export function getButtonRadius(style: ButtonStyleMode): number {
  if (style === 'sharp') return 6;
  if (style === 'rounded') return 14;
  return RADIUS.pill;
}

export function getTypographyMultiplier(scale: TypographyScale): number {
  if (scale === 'compact') return 0.92;
  if (scale === 'spacious') return 1.08;
  return 1;
}

export function getAnimationDuration(baseMs: number, pref: AnimationPreference): number {
  if (pref === 'none') return 0;
  if (pref === 'reduced') return Math.round(baseMs * 0.45);
  return baseMs;
}

export function buildThemeColors(
  isDark: boolean,
  accentKey: AccentColorKey,
  surfacePreset: SurfaceThemePreset = 'minimal'
): ThemeColors {
  const accent = ACCENT_PRESETS[accentKey] ?? ACCENT_PRESETS.emerald;

  if (isDark) {
    const bgMap: Record<SurfaceThemePreset, { bg: string; bg2: string }> = {
      minimal: { bg: '#090C10', bg2: '#0F141B' },
      midnight: { bg: '#05070D', bg2: '#0B1020' },
      aurora: { bg: '#061114', bg2: '#0B1D22' },
      sand: { bg: '#12100E', bg2: '#1A1714' },
    };
    const palette = bgMap[surfacePreset] ?? bgMap.minimal;
    return {
      isDark: true,
      background: palette.bg,
      backgroundSecondary: palette.bg2,
      surface: 'rgba(255, 255, 255, 0.055)',
      surfaceElevated: 'rgba(255, 255, 255, 0.095)',
      text: '#F5F7FA',
      textSecondary: '#A8B3C2',
      textMuted: '#6E7B8B',
      divider: 'rgba(255, 255, 255, 0.09)',
      accent: accent.primary,
      accentSoft: accent.soft,
      accentLight: accent.light,
      accentText: '#07100D',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
      info: '#38BDF8',
      ringTrack: 'rgba(255, 255, 255, 0.10)',
      tabBarBg: 'rgba(11, 15, 20, 0.94)',
      scrimBase: palette.bg,
    };
  }

  const lightMap: Record<SurfaceThemePreset, { bg: string; bg2: string }> = {
    minimal: { bg: '#F7F8FA', bg2: '#FFFFFF' },
    midnight: { bg: '#EEF2F7', bg2: '#FFFFFF' },
    aurora: { bg: '#F0F9F8', bg2: '#FFFFFF' },
    sand: { bg: '#FAF7F2', bg2: '#FFFFFF' },
  };
  const palette = lightMap[surfacePreset] ?? lightMap.minimal;

  return {
    isDark: false,
    background: palette.bg,
    backgroundSecondary: palette.bg2,
    surface: 'rgba(15, 23, 42, 0.045)',
    surfaceElevated: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#7C8798',
    divider: 'rgba(15, 23, 42, 0.09)',
    accent: accent.primary,
    accentSoft: accent.soft,
    accentLight: accent.light,
    accentText: '#FFFFFF',
    success: '#059669',
    warning: '#D97706',
    danger: '#DC2626',
    info: '#0284C7',
    ringTrack: 'rgba(15, 23, 42, 0.08)',
    tabBarBg: 'rgba(255, 255, 255, 0.95)',
    scrimBase: palette.bg,
  };
}

/**
 * Clamp user-selected scrim opacity so custom gallery backgrounds never compromise readability.
 */
export function clampScrimOpacity(value: number): number {
  if (!Number.isFinite(value)) return 0.72;
  return Math.min(0.92, Math.max(0.55, value));
}

export function reorderWidgets(
  widgets: DashboardWidgetConfig[],
  index: number,
  direction: 'up' | 'down'
): DashboardWidgetConfig[] {
  const next = [...widgets];
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= next.length) return next;
  const temp = next[index];
  next[index] = next[target];
  next[target] = temp;
  return next;
}

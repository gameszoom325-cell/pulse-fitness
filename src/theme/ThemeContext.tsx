import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { DEFAULT_THEME_PREFERENCES, STORAGE_KEYS } from '../config/constants';
import type { AccentColorKey, ThemeMode, ThemePreferences } from '../types/database';
import {
  buildThemeColors,
  clampScrimOpacity,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_SCREEN_BACKGROUND,
  reorderWidgets,
  type BackgroundSlot,
  type CustomizationPreferences,
  type DashboardWidgetId,
  type ScreenBackgroundConfig,
  type ThemeColors,
} from './tokens';

const CUSTOMIZATION_KEY = `${STORAGE_KEYS.PREFIX}:customization_v3`;

interface ThemeContextValue {
  colors: ThemeColors;
  preferences: ThemePreferences;
  customization: CustomizationPreferences;
  setMode: (mode: ThemeMode) => void;
  setAccentColor: (accent: AccentColorKey) => void;
  setBackgroundImage: (uri: string | null) => void;
  setBackgroundScrimOpacity: (opacity: number) => void;
  applyPreferences: (prefs: Partial<ThemePreferences>) => void;
  updateCustomization: (patch: Partial<CustomizationPreferences>) => void;
  updateScreenBackground: (slot: BackgroundSlot, patch: Partial<ScreenBackgroundConfig>) => void;
  resetScreenBackground: (slot: BackgroundSlot) => void;
  getEffectiveBackground: (slot: BackgroundSlot) => ScreenBackgroundConfig;
  moveDashboardWidget: (index: number, direction: 'up' | 'down') => void;
  toggleDashboardWidget: (id: DashboardWidgetId) => void;
  resetCustomization: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [preferences, setPreferences] = useState<ThemePreferences>(DEFAULT_THEME_PREFERENCES);
  const [customization, setCustomization] = useState<CustomizationPreferences>(DEFAULT_CUSTOMIZATION);

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.THEME_PREFS),
      AsyncStorage.getItem(CUSTOMIZATION_KEY),
    ])
      .then(([rawPrefs, rawCustom]) => {
        if (!active) return;
        if (rawPrefs) {
          const parsed = JSON.parse(rawPrefs) as Partial<ThemePreferences>;
          setPreferences((prev) => ({
            ...prev,
            ...parsed,
            backgroundScrimOpacity: clampScrimOpacity(
              parsed.backgroundScrimOpacity ?? prev.backgroundScrimOpacity
            ),
          }));
        }
        if (rawCustom) {
          const parsed = JSON.parse(rawCustom) as Partial<CustomizationPreferences>;
          setCustomization((prev) => ({
            ...prev,
            ...parsed,
            ringColors: { ...prev.ringColors, ...parsed.ringColors },
            screenBackgrounds: {
              global: { ...DEFAULT_SCREEN_BACKGROUND, ...parsed.screenBackgrounds?.global },
              home: { ...DEFAULT_SCREEN_BACKGROUND, ...parsed.screenBackgrounds?.home },
              workout: { ...DEFAULT_SCREEN_BACKGROUND, ...parsed.screenBackgrounds?.workout },
              profile: { ...DEFAULT_SCREEN_BACKGROUND, ...parsed.screenBackgrounds?.profile },
            },
            dashboardWidgets:
              Array.isArray(parsed.dashboardWidgets) && parsed.dashboardWidgets.length > 0
                ? parsed.dashboardWidgets
                : prev.dashboardWidgets,
          }));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const persistPrefs = useCallback((next: ThemePreferences) => {
    AsyncStorage.setItem(STORAGE_KEYS.THEME_PREFS, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const persistCustomization = useCallback((next: CustomizationPreferences) => {
    AsyncStorage.setItem(CUSTOMIZATION_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const update = useCallback(
    (patch: Partial<ThemePreferences>) => {
      setPreferences((prev) => {
        const next: ThemePreferences = {
          ...prev,
          ...patch,
          backgroundScrimOpacity: clampScrimOpacity(
            patch.backgroundScrimOpacity ?? prev.backgroundScrimOpacity
          ),
        };
        persistPrefs(next);
        return next;
      });
    },
    [persistPrefs]
  );

  const updateCustomization = useCallback(
    (patch: Partial<CustomizationPreferences>) => {
      setCustomization((prev) => {
        const next: CustomizationPreferences = {
          ...prev,
          ...patch,
          ringColors: patch.ringColors ? { ...prev.ringColors, ...patch.ringColors } : prev.ringColors,
        };
        persistCustomization(next);
        return next;
      });
    },
    [persistCustomization]
  );

  const updateScreenBackground = useCallback(
    (slot: BackgroundSlot, patch: Partial<ScreenBackgroundConfig>) => {
      setCustomization((prev) => {
        const current = prev.screenBackgrounds[slot];
        const nextSlot: ScreenBackgroundConfig = {
          ...current,
          ...patch,
          scrimOpacity: clampScrimOpacity(patch.scrimOpacity ?? current.scrimOpacity),
          blurRadius: Math.min(20, Math.max(0, patch.blurRadius ?? current.blurRadius)),
          brightness: Math.min(1.25, Math.max(0.5, patch.brightness ?? current.brightness)),
        };
        const next: CustomizationPreferences = {
          ...prev,
          screenBackgrounds: { ...prev.screenBackgrounds, [slot]: nextSlot },
        };
        persistCustomization(next);
        return next;
      });
      if (slot === 'global' && patch.uri !== undefined) {
        update({ backgroundImageUri: patch.uri });
      }
      if (slot === 'global' && patch.scrimOpacity !== undefined) {
        update({ backgroundScrimOpacity: patch.scrimOpacity });
      }
    },
    [persistCustomization, update]
  );

  const resetScreenBackground = useCallback(
    (slot: BackgroundSlot) => {
      updateScreenBackground(slot, { ...DEFAULT_SCREEN_BACKGROUND });
    },
    [updateScreenBackground]
  );

  const getEffectiveBackground = useCallback(
    (slot: BackgroundSlot): ScreenBackgroundConfig => {
      const specific = customization.screenBackgrounds[slot];
      if (specific?.uri) return specific;
      const globalBg = customization.screenBackgrounds.global;
      if (globalBg?.uri) return globalBg;
      if (preferences.backgroundImageUri) {
        return {
          ...DEFAULT_SCREEN_BACKGROUND,
          uri: preferences.backgroundImageUri,
          scrimOpacity: preferences.backgroundScrimOpacity,
        };
      }
      return DEFAULT_SCREEN_BACKGROUND;
    },
    [customization.screenBackgrounds, preferences.backgroundImageUri, preferences.backgroundScrimOpacity]
  );

  const moveDashboardWidget = useCallback(
    (index: number, direction: 'up' | 'down') => {
      setCustomization((prev) => {
        const next = {
          ...prev,
          dashboardWidgets: reorderWidgets(prev.dashboardWidgets, index, direction),
        };
        persistCustomization(next);
        return next;
      });
    },
    [persistCustomization]
  );

  const toggleDashboardWidget = useCallback(
    (id: DashboardWidgetId) => {
      setCustomization((prev) => {
        const next = {
          ...prev,
          dashboardWidgets: prev.dashboardWidgets.map((w) =>
            w.id === id ? { ...w, visible: !w.visible } : w
          ),
        };
        persistCustomization(next);
        return next;
      });
    },
    [persistCustomization]
  );

  const resetCustomization = useCallback(() => {
    setPreferences(DEFAULT_THEME_PREFERENCES);
    setCustomization(DEFAULT_CUSTOMIZATION);
    persistPrefs(DEFAULT_THEME_PREFERENCES);
    persistCustomization(DEFAULT_CUSTOMIZATION);
  }, [persistCustomization, persistPrefs]);

  const setMode = useCallback((mode: ThemeMode) => update({ mode }), [update]);
  const setAccentColor = useCallback((accentColor: AccentColorKey) => update({ accentColor }), [update]);
  const setBackgroundImage = useCallback(
    (backgroundImageUri: string | null) => {
      update({ backgroundImageUri });
      updateScreenBackground('global', { uri: backgroundImageUri });
    },
    [update, updateScreenBackground]
  );
  const setBackgroundScrimOpacity = useCallback(
    (backgroundScrimOpacity: number) => {
      update({ backgroundScrimOpacity });
      updateScreenBackground('global', { scrimOpacity: backgroundScrimOpacity });
    },
    [update, updateScreenBackground]
  );

  const isDark =
    preferences.mode === 'system' ? systemScheme !== 'light' : preferences.mode === 'dark';

  const colors = useMemo(
    () => buildThemeColors(isDark, preferences.accentColor, customization.primaryTheme),
    [isDark, preferences.accentColor, customization.primaryTheme]
  );

  const value = useMemo(
    () => ({
      colors,
      preferences,
      customization,
      setMode,
      setAccentColor,
      setBackgroundImage,
      setBackgroundScrimOpacity,
      applyPreferences: update,
      updateCustomization,
      updateScreenBackground,
      resetScreenBackground,
      getEffectiveBackground,
      moveDashboardWidget,
      toggleDashboardWidget,
      resetCustomization,
    }),
    [
      colors,
      preferences,
      customization,
      setMode,
      setAccentColor,
      setBackgroundImage,
      setBackgroundScrimOpacity,
      update,
      updateCustomization,
      updateScreenBackground,
      resetScreenBackground,
      getEffectiveBackground,
      moveDashboardWidget,
      toggleDashboardWidget,
      resetCustomization,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}

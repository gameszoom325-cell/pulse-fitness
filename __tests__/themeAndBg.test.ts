import { describe, expect, it } from 'vitest';
import { ACCENT_PRESETS } from '../src/config/constants';
import { buildThemeColors, clampScrimOpacity } from '../src/theme/tokens';
import type { AccentColorKey } from '../src/types/database';

describe('Theme customization & readability scrim', () => {
  it('builds distinct light and dark palettes for every accent preset', () => {
    for (const key of Object.keys(ACCENT_PRESETS) as AccentColorKey[]) {
      const dark = buildThemeColors(true, key);
      const light = buildThemeColors(false, key);
      expect(dark.isDark).toBe(true);
      expect(light.isDark).toBe(false);
      expect(dark.accent).toBe(ACCENT_PRESETS[key].primary);
      expect(light.accent).toBe(ACCENT_PRESETS[key].primary);
      expect(dark.background).not.toBe(light.background);
    }
  });

  it('clamps gallery background scrim opacity to guarantee readable text', () => {
    expect(clampScrimOpacity(0.1)).toBe(0.55);
    expect(clampScrimOpacity(0.99)).toBe(0.92);
    expect(clampScrimOpacity(0.75)).toBe(0.75);
  });
});

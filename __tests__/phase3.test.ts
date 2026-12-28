import { describe, expect, it } from 'vitest';
import {
  buildThemeColors,
  DEFAULT_DASHBOARD_WIDGETS,
  getAnimationDuration,
  getButtonRadius,
  getTypographyMultiplier,
  reorderWidgets,
} from '../src/theme/tokens';
import { buildFitnessExportJson, buildWorkoutsCsv } from '../src/utils/dataExport';

describe('Phase 3 Customization & Performance helpers', () => {
  it('maps button style presets to expected border radii', () => {
    expect(getButtonRadius('pill')).toBe(999);
    expect(getButtonRadius('rounded')).toBe(14);
    expect(getButtonRadius('sharp')).toBe(6);
  });

  it('scales typography and animation durations for accessibility and low-end devices', () => {
    expect(getTypographyMultiplier('compact')).toBeLessThan(1);
    expect(getTypographyMultiplier('default')).toBe(1);
    expect(getTypographyMultiplier('spacious')).toBeGreaterThan(1);

    expect(getAnimationDuration(600, 'full')).toBe(600);
    expect(getAnimationDuration(600, 'reduced')).toBeLessThan(600);
    expect(getAnimationDuration(600, 'none')).toBe(0);
  });

  it('reorders dashboard widgets without losing entries', () => {
    const movedDown = reorderWidgets(DEFAULT_DASHBOARD_WIDGETS, 0, 'down');
    expect(movedDown[1].id).toBe(DEFAULT_DASHBOARD_WIDGETS[0].id);
    expect(movedDown).toHaveLength(DEFAULT_DASHBOARD_WIDGETS.length);

    const boundary = reorderWidgets(DEFAULT_DASHBOARD_WIDGETS, 0, 'up');
    expect(boundary[0].id).toBe(DEFAULT_DASHBOARD_WIDGETS[0].id);
  });

  it('builds distinct surface themes for light and dark modes', () => {
    const midnight = buildThemeColors(true, 'emerald', 'midnight');
    const aurora = buildThemeColors(true, 'emerald', 'aurora');
    const sandLight = buildThemeColors(false, 'emerald', 'sand');
    expect(midnight.background).not.toBe(aurora.background);
    expect(sandLight.isDark).toBe(false);
  });
});

describe('Fitness history data export', () => {
  it('exports structured JSON and escaped CSV', () => {
    const session = {
      id: 'ws_1',
      clientId: 'ws_1',
      userId: 'u1',
      routineId: null,
      name: 'Push, Pull & Core',
      startedAt: '2026-12-27T08:00:00Z',
      completedAt: '2026-12-27T08:45:00Z',
      durationSec: 2700,
      totalVolumeKg: 1200,
      totalSets: 4,
      completedSets: 4,
      estimatedCalories: 300,
      caloriesSource: 'estimated' as const,
      notes: '',
      sets: [],
    };
    const json = JSON.parse(
      buildFitnessExportJson({
        profile: null,
        sessions: [session],
        gpsActivities: [],
        dailyActivities: {},
        personalRecords: [],
      })
    );
    expect(json.appVersion).toBe('1.0.3');
    expect(json.workouts).toHaveLength(1);

    const csv = buildWorkoutsCsv([session], []);
    expect(csv).toContain('"Push, Pull & Core"');
    expect(csv).toContain('workout');
  });
});

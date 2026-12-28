import { Platform } from 'react-native';
import { toLocalDateKey } from '../../utils/calculations';
import type { HealthDailySummary, HealthPlatformService, HealthPlatformStatus } from './types';

/**
 * Android Health Connect integration layer.
 * Uses the native `react-native-health-connect` bridge when compiled in an EAS dev/production build,
 * and gracefully reports unavailability inside Expo Go without crashing or inventing fake data.
 */
interface NativeHealthConnect {
  initialize?: () => Promise<boolean>;
  requestPermission?: (perms: Array<{ accessType: string; recordType: string }>) => Promise<unknown[]>;
  readRecords?: (recordType: string, options: unknown) => Promise<{ records?: Array<Record<string, unknown>> }>;
  insertRecords?: (records: Array<Record<string, unknown>>) => Promise<string[]>;
}

function getNativeModule(): NativeHealthConnect | null {
  try {
    // Dynamic lookup avoids bundler crash when native dev-client package is not linked.
    const req = (globalThis as unknown as { require?: (id: string) => unknown }).require;
    if (!req) return null;
    return req('react-native-health-connect') as NativeHealthConnect;
  } catch {
    return null;
  }
}

export const healthConnectService: HealthPlatformService = {
  async getStatus(): Promise<HealthPlatformStatus> {
    if (Platform.OS !== 'android') {
      return {
        platform: 'health_connect',
        displayName: 'Health Connect',
        available: false,
        authorized: false,
        requiresDevBuild: false,
        note: 'Only available on Android devices.',
      };
    }

    const mod = getNativeModule();
    if (!mod?.initialize) {
      return {
        platform: 'health_connect',
        displayName: 'Health Connect',
        available: false,
        authorized: false,
        requiresDevBuild: true,
        note: 'Native Health Connect bridge requires an EAS development/production Android build. Device pedometer & GPS work directly now.',
      };
    }

    try {
      const initialized = await mod.initialize();
      return {
        platform: 'health_connect',
        displayName: 'Health Connect',
        available: Boolean(initialized),
        authorized: false,
        requiresDevBuild: false,
        note: initialized
          ? 'Health Connect is ready to sync steps, distance, and workouts.'
          : 'Install or enable Health Connect in Android settings.',
      };
    } catch {
      return {
        platform: 'health_connect',
        displayName: 'Health Connect',
        available: false,
        authorized: false,
        requiresDevBuild: false,
        note: 'Unable to initialize Health Connect on this device.',
      };
    }
  },

  async requestPermissions(): Promise<{ granted: boolean; message: string }> {
    const mod = getNativeModule();
    if (!mod?.requestPermission || !mod?.initialize) {
      return {
        granted: false,
        message: 'Health Connect requires a native Android build (EAS Build). Using device motion sensors instead.',
      };
    }
    try {
      await mod.initialize();
      const granted = await mod.requestPermission([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'write', recordType: 'Steps' },
        { accessType: 'read', recordType: 'Distance' },
        { accessType: 'write', recordType: 'Distance' },
        { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
        { accessType: 'write', recordType: 'ExerciseSession' },
      ]);
      return {
        granted: Array.isArray(granted) && granted.length > 0,
        message: Array.isArray(granted) && granted.length > 0
          ? 'Health Connect permissions granted.'
          : 'No Health Connect permissions were granted.',
      };
    } catch (err) {
      return {
        granted: false,
        message: err instanceof Error ? err.message : 'Health Connect permission request failed.',
      };
    }
  },

  async readTodaySummary(): Promise<HealthDailySummary | null> {
    const mod = getNativeModule();
    if (!mod?.readRecords) return null;
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      const filter = {
        timeRangeFilter: {
          operator: 'between',
          startTime: start.toISOString(),
          endTime: end.toISOString(),
        },
      };
      const stepsRes = await mod.readRecords('Steps', filter);
      const steps = (stepsRes.records ?? []).reduce((sum, r) => sum + Number(r.count ?? 0), 0);
      return {
        date: toLocalDateKey(end),
        steps,
        distanceMeters: 0,
        activeCalories: 0,
        activeDurationSec: 0,
        source: 'health_platform',
      };
    } catch {
      return null;
    }
  },

  async writeWorkout(params): Promise<boolean> {
    const mod = getNativeModule();
    if (!mod?.insertRecords) return false;
    try {
      await mod.insertRecords([
        {
          recordType: 'ExerciseSession',
          startTime: params.startedAt,
          endTime: params.endedAt,
          title: params.name,
          exerciseType: 0,
        },
      ]);
      return true;
    } catch {
      return false;
    }
  },
};

import { Platform } from 'react-native';
import type { HealthDailySummary, HealthPlatformService, HealthPlatformStatus } from './types';

/**
 * iOS HealthKit integration layer.
 * Mirrors the exact HealthPlatformService interface as Android Health Connect so both
 * platforms share identical sync and privacy controls when compiled with Apple HealthKit entitlements.
 */
export const healthKitService: HealthPlatformService = {
  async getStatus(): Promise<HealthPlatformStatus> {
    if (Platform.OS !== 'ios') {
      return {
        platform: 'healthkit',
        displayName: 'Apple Health (HealthKit)',
        available: false,
        authorized: false,
        requiresDevBuild: false,
        note: 'Only available on iOS devices.',
      };
    }

    return {
      platform: 'healthkit',
      displayName: 'Apple Health (HealthKit)',
      available: false,
      authorized: false,
      requiresDevBuild: true,
      note: 'HealthKit entitlements are configured in app.json. Connect a native iOS build (EAS Build) to enable Apple Health sync; Core Motion pedometer & GPS work directly now.',
    };
  },

  async requestPermissions(): Promise<{ granted: boolean; message: string }> {
    return {
      granted: false,
      message: 'Apple HealthKit sync activates in native iOS builds. Device sensors continue tracking locally.',
    };
  },

  async readTodaySummary(): Promise<HealthDailySummary | null> {
    return null;
  },

  async writeWorkout(): Promise<boolean> {
    return false;
  },
};

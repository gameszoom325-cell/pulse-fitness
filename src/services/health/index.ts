import { Platform } from 'react-native';
import { healthConnectService } from './healthConnect';
import { healthKitService } from './healthKit';
import type { HealthPlatformService } from './types';

export function getHealthPlatformService(): HealthPlatformService {
  if (Platform.OS === 'android') return healthConnectService;
  if (Platform.OS === 'ios') return healthKitService;
  return {
    async getStatus() {
      return {
        platform: 'unsupported',
        displayName: 'Health Platform',
        available: false,
        authorized: false,
        requiresDevBuild: false,
        note: 'Native health platform sync is available on Android (Health Connect) and iOS (HealthKit).',
      };
    },
    async requestPermissions() {
      return { granted: false, message: 'Not supported on this platform.' };
    },
    async readTodaySummary() {
      return null;
    },
    async writeWorkout() {
      return false;
    },
  };
}

export type { HealthDailySummary, HealthPlatformService, HealthPlatformStatus } from './types';

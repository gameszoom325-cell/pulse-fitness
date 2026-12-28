import type { DataSourceKind } from '../../types/database';

export interface HealthDailySummary {
  date: string;
  steps: number;
  distanceMeters: number;
  activeCalories: number;
  activeDurationSec: number;
  source: DataSourceKind;
}

export interface HealthPlatformStatus {
  platform: 'health_connect' | 'healthkit' | 'unsupported';
  displayName: string;
  available: boolean;
  authorized: boolean;
  requiresDevBuild: boolean;
  note: string;
}

export interface HealthPlatformService {
  getStatus(): Promise<HealthPlatformStatus>;
  requestPermissions(): Promise<{ granted: boolean; message: string }>;
  readTodaySummary(): Promise<HealthDailySummary | null>;
  writeWorkout(params: {
    name: string;
    startedAt: string;
    endedAt: string;
    calories: number;
  }): Promise<boolean>;
}

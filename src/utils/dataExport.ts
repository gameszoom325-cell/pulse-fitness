import type {
  DailyActivity,
  GpsActivity,
  PersonalRecord,
  UserProfile,
  WorkoutSession,
} from '../types/database';

export interface FitnessExportBundle {
  exportedAt: string;
  appVersion: string;
  profile: {
    displayName: string;
    weightUnit: string;
    distanceUnit: string;
    fitnessGoal: string;
  } | null;
  workouts: WorkoutSession[];
  gpsActivities: GpsActivity[];
  dailyActivities: DailyActivity[];
  personalRecords: PersonalRecord[];
}

export function buildFitnessExportJson(params: {
  profile: UserProfile | null;
  sessions: WorkoutSession[];
  gpsActivities: GpsActivity[];
  dailyActivities: Record<string, DailyActivity>;
  personalRecords: PersonalRecord[];
}): string {
  const bundle: FitnessExportBundle = {
    exportedAt: new Date().toISOString(),
    appVersion: '1.0.3',
    profile: params.profile
      ? {
          displayName: params.profile.displayName,
          weightUnit: params.profile.weightUnit,
          distanceUnit: params.profile.distanceUnit,
          fitnessGoal: params.profile.fitnessGoal,
        }
      : null,
    workouts: params.sessions,
    gpsActivities: params.gpsActivities,
    dailyActivities: Object.values(params.dailyActivities).sort((a, b) =>
      a.date.localeCompare(b.date)
    ),
    personalRecords: params.personalRecords,
  };
  return JSON.stringify(bundle, null, 2);
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const s = String(value ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildWorkoutsCsv(sessions: WorkoutSession[], gpsActivities: GpsActivity[]): string {
  const header = 'type,date,name,duration_sec,distance_m,volume_kg,sets_completed,estimated_calories';
  const workoutRows = sessions.map((s) =>
    [
      'workout',
      s.completedAt ?? s.startedAt,
      s.name,
      s.durationSec,
      0,
      s.totalVolumeKg,
      s.completedSets,
      s.estimatedCalories,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  const gpsRows = gpsActivities.map((g) =>
    [
      g.activityType,
      g.startedAt,
      `${g.activityType.toUpperCase()} GPS`,
      g.durationSec,
      g.distanceM,
      0,
      0,
      g.estimatedCalories,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header, ...workoutRows, ...gpsRows].join('\n');
}

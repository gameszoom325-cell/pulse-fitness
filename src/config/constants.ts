import type {
  AccentColorKey,
  ActivityLevel,
  ExerciseCategory,
  FitnessGoal,
  MuscleGroup,
  PrivacySettings,
  ThemePreferences,
} from '../types/database';

export const STORAGE_KEYS = {
  PREFIX: 'pulse_v1',
  AUTH_TOKEN_PREFIX: 'pulse_auth_',
  PROFILE: (uid: string) => `pulse_v1:${uid}:profile`,
  CUSTOM_EXERCISES: (uid: string) => `pulse_v1:${uid}:custom_exercises`,
  ROUTINES: (uid: string) => `pulse_v1:${uid}:routines`,
  WORKOUT_SESSIONS: (uid: string) => `pulse_v1:${uid}:workout_sessions`,
  GPS_ACTIVITIES: (uid: string) => `pulse_v1:${uid}:gps_activities`,
  DAILY_ACTIVITIES: (uid: string) => `pulse_v1:${uid}:daily_activities`,
  PERSONAL_RECORDS: (uid: string) => `pulse_v1:${uid}:personal_records`,
  REMINDERS: (uid: string) => `pulse_v1:${uid}:reminders`,
  SYNC_QUEUE: (uid: string) => `pulse_v1:${uid}:sync_queue`,
  LAST_SYNCED: (uid: string) => `pulse_v1:${uid}:last_synced`,
  THEME_PREFS: 'pulse_v1:theme_prefs',
  LOCAL_USER_SESSION: 'pulse_v1:local_session',
  LOCAL_ACCOUNTS: 'pulse_v1:local_accounts',
  ACTIVE_WORKOUT_DRAFT: (uid: string) => `pulse_v1:${uid}:active_workout_draft`,
  ACTIVE_GPS_SESSION: (uid: string) => `pulse_v1:${uid}:active_gps_session`,
};

export const GPS_BACKGROUND_TASK = 'PULSE_BACKGROUND_LOCATION_TASK';

export const ACCENT_PRESETS: Record<
  AccentColorKey,
  { label: string; primary: string; soft: string; light: string }
> = {
  emerald: { label: 'Emerald', primary: '#10B981', soft: 'rgba(16, 185, 129, 0.16)', light: '#34D399' },
  ocean: { label: 'Ocean', primary: '#0EA5E9', soft: 'rgba(14, 165, 233, 0.16)', light: '#38BDF8' },
  coral: { label: 'Coral', primary: '#F97316', soft: 'rgba(249, 115, 22, 0.16)', light: '#FB923C' },
  violet: { label: 'Violet', primary: '#8B5CF6', soft: 'rgba(139, 92, 246, 0.16)', light: '#A78BFA' },
  amber: { label: 'Amber', primary: '#F59E0B', soft: 'rgba(245, 158, 11, 0.16)', light: '#FBBF24' },
  rose: { label: 'Rose', primary: '#F43F5E', soft: 'rgba(244, 63, 94, 0.16)', light: '#FB7185' },
};

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  profileVisibility: 'private',
  shareActivityStats: false,
  shareWorkoutHistory: false,
  shareLocationRoutes: false,
  analyticsOptIn: false,
};

export const DEFAULT_THEME_PREFERENCES: ThemePreferences = {
  mode: 'dark',
  accentColor: 'emerald',
  backgroundImageUri: null,
  backgroundScrimOpacity: 0.72,
};

export const FITNESS_GOALS: { value: FitnessGoal; label: string; desc: string }[] = [
  { value: 'lose_weight', label: 'Lose Weight', desc: 'Sustainable calorie burn and movement' },
  { value: 'build_muscle', label: 'Build Muscle', desc: 'Progressive strength and volume' },
  { value: 'improve_endurance', label: 'Improve Endurance', desc: 'Cardio stamina, running and pacing' },
  { value: 'stay_active', label: 'Stay Active', desc: 'Daily steps and consistent habits' },
  { value: 'general_fitness', label: 'General Fitness', desc: 'Balanced strength, cardio and mobility' },
];

export const ACTIVITY_LEVELS: { value: ActivityLevel; label: string; multiplier: number }[] = [
  { value: 'sedentary', label: 'Sedentary', multiplier: 1.2 },
  { value: 'lightly_active', label: 'Lightly Active', multiplier: 1.375 },
  { value: 'moderately_active', label: 'Moderately Active', multiplier: 1.55 },
  { value: 'very_active', label: 'Very Active', multiplier: 1.725 },
  { value: 'athlete', label: 'Athlete', multiplier: 1.9 },
];

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Abs',
  'Legs',
  'Glutes',
  'Calves',
  'Full Body',
  'Cardio',
  'Mobility',
  'Stretching',
  'Yoga',
];

export const EXERCISE_CATEGORIES: ExerciseCategory[] = [
  'Weight Training',
  'Bodyweight',
  'Cardio',
  'Mobility',
  'Stretching',
  'Yoga',
  'Sports & Conditioning',
];

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

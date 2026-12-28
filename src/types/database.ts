export type WeightUnit = 'kg' | 'lb';
export type DistanceUnit = 'km' | 'mi';
export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentColorKey =
  | 'emerald'
  | 'ocean'
  | 'coral'
  | 'violet'
  | 'amber'
  | 'rose';

export type FitnessGoal =
  | 'lose_weight'
  | 'build_muscle'
  | 'improve_endurance'
  | 'stay_active'
  | 'general_fitness';

export type ActivityLevel =
  | 'sedentary'
  | 'lightly_active'
  | 'moderately_active'
  | 'very_active'
  | 'athlete';

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Forearms'
  | 'Abs'
  | 'Legs'
  | 'Glutes'
  | 'Calves'
  | 'Full Body'
  | 'Cardio'
  | 'Mobility'
  | 'Stretching'
  | 'Yoga';

export type ExerciseCategory =
  | 'Weight Training'
  | 'Bodyweight'
  | 'Cardio'
  | 'Mobility'
  | 'Stretching'
  | 'Yoga'
  | 'Sports & Conditioning';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type DataSourceKind = 'measured' | 'gps' | 'health_platform' | 'estimated' | 'manual';

export type ReminderType = 'workout' | 'walking' | 'water' | 'custom';

export interface PrivacySettings {
  profileVisibility: 'private' | 'friends';
  shareActivityStats: boolean;
  shareWorkoutHistory: boolean;
  shareLocationRoutes: boolean;
  analyticsOptIn: boolean;
}

export interface ThemePreferences {
  mode: ThemeMode;
  accentColor: AccentColorKey;
  backgroundImageUri: string | null;
  /** Darkness/lightness scrim overlay strength over custom background (0.4 - 0.92) to guarantee readability */
  backgroundScrimOpacity: number;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  fitnessGoal: FitnessGoal;
  activityLevel: ActivityLevel;
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  dailyStepGoal: number;
  dailyActiveMinutesGoal: number;
  dailyCalorieGoal: number;
  dailyDistanceGoalKm: number;
  privacySettings: PrivacySettings;
  themePreferences: ThemePreferences;
  healthSyncEnabled: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Exercise {
  id: string;
  clientId?: string;
  userId?: string | null;
  isCustom: boolean;
  name: string;
  muscleGroup: MuscleGroup;
  category: ExerciseCategory;
  equipment: string;
  difficulty: Difficulty;
  instructions: string;
  defaultSets: number;
  defaultReps: number;
  defaultWeightKg: number;
  defaultDurationSec: number;
  defaultRestSec: number;
  metValue: number;
}

export interface RoutineExerciseItem {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  sortOrder: number;
  sets: number;
  reps: number;
  weightKg: number;
  durationSec: number;
  restSec: number;
  notes?: string;
}

export interface WorkoutRoutine {
  id: string;
  clientId: string;
  userId: string;
  name: string;
  description: string;
  targetMuscleGroups: MuscleGroup[];
  estimatedDurationMin: number;
  exercises: RoutineExerciseItem[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutSetLog {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  setNumber: number;
  reps: number;
  weightKg: number;
  durationSec: number;
  restSec: number;
  completed: boolean;
  isPersonalRecord: boolean;
  completedAt: string | null;
}

export interface WorkoutSession {
  id: string;
  clientId: string;
  userId: string;
  routineId: string | null;
  name: string;
  startedAt: string;
  completedAt: string | null;
  durationSec: number;
  totalVolumeKg: number;
  totalSets: number;
  completedSets: number;
  estimatedCalories: number;
  caloriesSource: 'measured' | 'estimated';
  notes: string;
  sets: WorkoutSetLog[];
  synced?: boolean;
}

export interface GpsPoint {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number | null;
  speed: number | null;
  timestamp: number;
}

export type GpsActivityType = 'walk' | 'run' | 'hike';

export interface GpsActivity {
  id: string;
  clientId: string;
  userId: string;
  activityType: GpsActivityType;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  distanceM: number;
  avgPaceSecPerKm: number | null;
  steps: number;
  estimatedCalories: number;
  routePoints: GpsPoint[];
  dataSources: {
    distance: DataSourceKind;
    steps: DataSourceKind;
    calories: DataSourceKind;
  };
  synced?: boolean;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  steps: number;
  walkingDistanceM: number;
  runningDistanceM: number;
  activeDurationSec: number;
  estimatedCalories: number;
  stepsSource: DataSourceKind;
  distanceSource: DataSourceKind;
  caloriesSource: DataSourceKind;
  updatedAt: string;
}

export type RecordType = 'max_weight' | 'max_reps' | 'max_volume' | 'best_duration';

export interface PersonalRecord {
  id: string;
  userId: string;
  exerciseId: string;
  exerciseName: string;
  recordType: RecordType;
  value: number;
  unit: string;
  achievedAt: string;
  sessionId: string;
}

export interface Reminder {
  id: string;
  clientId: string;
  userId: string;
  type: ReminderType;
  title: string;
  body: string;
  hour: number;
  minute: number;
  daysOfWeek: number[]; // 0=Sun .. 6=Sat
  intervalMinutes: number | null;
  enabled: boolean;
  notificationIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type SyncEntity =
  | 'profile'
  | 'exercise'
  | 'routine'
  | 'workout_session'
  | 'gps_activity'
  | 'daily_activity'
  | 'personal_record'
  | 'reminder';

export interface SyncQueueItem {
  id: string;
  entity: SyncEntity;
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface SyncStatus {
  pendingCount: number;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  isOnline: boolean;
  supabaseConfigured: boolean;
}

export interface LiveWorkoutExerciseBlock {
  exercise: Exercise;
  sets: WorkoutSetLog[];
}

export interface LiveWorkoutDraft {
  name: string;
  routineId: string | null;
  startedAt: string;
  exercises: LiveWorkoutExerciseBlock[];
}

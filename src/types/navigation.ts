import type { Exercise, LiveWorkoutDraft, WorkoutRoutine, WorkoutSession } from './database';

export type MainTabParamList = {
  Home: undefined;
  Activity: { quickStart?: 'walk' | 'run' } | undefined;
  Workouts: undefined;
  Progress: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  LiveWorkout: {
    routine?: WorkoutRoutine;
    quickExercises?: Exercise[];
    draft?: LiveWorkoutDraft;
    name?: string;
  };
  ExerciseDetail: {
    exercise: Exercise;
  };
  RoutineBuilder: {
    routine?: WorkoutRoutine;
  };
  Reminders: undefined;
  WorkoutSummary: {
    session: WorkoutSession;
    newPrCount: number;
  };
  SocialHub: undefined;
  Friends: undefined;
  Groups: undefined;
  Leaderboards: undefined;
  Gamification: undefined;
  AvatarPet: undefined;
  TerritoryStory: undefined;
  MonthlyWrapped: undefined;
  Customization: undefined;
  Safety: undefined;
  Legal: { doc: 'privacy' | 'terms' };
  LiveCameraWorkout: undefined;
  ExerciseSelection: undefined;
  CameraCalibration: { exerciseId: import('./phase4').CameraExerciseId };
  LivePoseTracking: {
    exerciseId: import('./phase4').CameraExerciseId;
    facing: 'front' | 'back';
    useCamera: boolean;
  };
  CoopLobby: undefined;
  CreateRoom: undefined;
  JoinRoom: undefined;
  LiveCoopWorkout: undefined;
  CoopResults: { result: import('./phase4').CoopSessionResult };
  CoopHistory: undefined;
  AboutPulse: undefined;
};

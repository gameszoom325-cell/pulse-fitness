export type CameraExerciseId =
  | 'squats'
  | 'push_ups'
  | 'lunges'
  | 'jumping_jacks'
  | 'bicep_curls'
  | 'shoulder_presses'
  | 'sit_ups'
  | 'planks';

export type LandmarkName =
  | 'nose'
  | 'left_shoulder'
  | 'right_shoulder'
  | 'left_elbow'
  | 'right_elbow'
  | 'left_wrist'
  | 'right_wrist'
  | 'left_hip'
  | 'right_hip'
  | 'left_knee'
  | 'right_knee'
  | 'left_ankle'
  | 'right_ankle';

export interface PoseLandmark {
  name: LandmarkName;
  /** Normalized horizontal coordinate [0..1] */
  x: number;
  /** Normalized vertical coordinate [0..1] */
  y: number;
  /** Detection confidence [0..1] */
  confidence: number;
}

export type PoseFrame = Partial<Record<LandmarkName, PoseLandmark>>;

export interface CameraExerciseSpec {
  id: CameraExerciseId;
  name: string;
  targetType: 'reps' | 'hold_sec';
  defaultTarget: number;
  primaryMuscles: string;
  recommendedCamera: 'front' | 'back';
  recommendedAngle: 'front' | 'side' | '45deg';
  cameraPositionHint: string;
  cueStart: string;
  cueGoodForm: string;
}

export type RepStage = 'ready' | 'descending' | 'bottom' | 'ascending' | 'holding' | 'rest';

export type TrackingStatus = 'tracking' | 'body_not_detected' | 'reposition_camera';

export interface CalibrationProfile {
  /** Additive degree offset to adapt angle thresholds to user mobility / body proportions */
  angleOffsetDeg: number;
  /** Minimum average pose confidence required before reps can increment */
  minConfidence: number;
  /** Calibrated shoulder-to-ankle height span in normalized coordinates */
  baselineSpanY: number | null;
}

export interface ExerciseTrackerState {
  exerciseId: CameraExerciseId;
  stage: RepStage;
  trackingStatus: TrackingStatus;
  avgConfidence: number;
  repCount: number;
  incompleteRepCount: number;
  holdDurationSec: number;
  lastTimestampMs: number | null;
  lastRepTimestampMs: number | null;
  peakMetric: number;
  minMetric: number;
  formFeedback: string;
  consistencyScore: number; // 0..100
  recentRepDurationsMs: number[];
  repCompletedThisFrame: boolean;
  incompleteDetectedThisFrame: boolean;
  smoothedFrame: PoseFrame | null;
}

export interface CalibrationStatus {
  fullBodyVisible: boolean;
  missingLandmarks: LandmarkName[];
  lightingOk: boolean;
  distanceHint: string;
  ready: boolean;
}

export interface PoseDetectorStatus {
  nativeModelLinked: boolean;
  engineName: string;
  modeLabel: string;
  note: string;
}

export type CoopRoomStatus = 'lobby' | 'active' | 'paused' | 'completed' | 'cancelled';
export type CoopConnectionStatus = 'connected' | 'reconnecting' | 'left';

export interface CoopExercisePlanItem {
  exerciseId: CameraExerciseId;
  name: string;
  targetType: 'reps' | 'hold_sec';
  targetValue: number;
}

export interface CoopParticipant {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'host' | 'participant';
  isReady: boolean;
  cameraActive: boolean;
  connectionStatus: CoopConnectionStatus;
  currentReps: number;
  completedExercises: number;
  progressPct: number;
  consistencyScore: number;
  isCompleted: boolean;
  lastSeenAt: string;
}

export interface CoopReaction {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  kind: 'reaction' | 'encouragement';
  content: string;
  createdAt: string;
}

export interface CoopRoom {
  id: string;
  hostId: string;
  name: string;
  roomCode: string;
  workoutType: string;
  exercises: CoopExercisePlanItem[];
  currentExerciseIndex: number;
  targetDurationSec: number;
  teamRepGoal: number;
  maxParticipants: 6;
  status: CoopRoomStatus;
  startedAt: string | null;
  endedAt: string | null;
  participants: CoopParticipant[];
  reactions: CoopReaction[];
  createdAt: string;
}

export interface CoopSessionResult {
  id: string;
  roomId: string;
  roomName: string;
  workoutType: string;
  durationSec: number;
  teamTotalReps: number;
  teamRepGoal: number;
  participantCount: number;
  participantSummaries: Array<{
    userId: string;
    displayName: string;
    reps: number;
    progressPct: number;
    consistencyScore: number;
  }>;
  verified: boolean;
  completedAt: string;
}

import { REQUIRED_LANDMARKS } from '../data/cameraExercises';
import type {
  CalibrationProfile,
  CalibrationStatus,
  CameraExerciseId,
  ExerciseTrackerState,
  LandmarkName,
  PoseFrame,
  PoseLandmark,
  TrackingStatus,
} from '../types/phase4';

const DEFAULT_MIN_CONFIDENCE = 0.5;
const MIN_REP_COOLDOWN_MS = 550;
const EMA_ALPHA = 0.42;

export const DEFAULT_CALIBRATION: CalibrationProfile = {
  angleOffsetDeg: 0,
  minConfidence: DEFAULT_MIN_CONFIDENCE,
  baselineSpanY: null,
};

export function createTrackerState(exerciseId: CameraExerciseId): ExerciseTrackerState {
  return {
    exerciseId,
    stage: 'ready',
    trackingStatus: 'body_not_detected',
    avgConfidence: 0,
    repCount: 0,
    incompleteRepCount: 0,
    holdDurationSec: 0,
    lastTimestampMs: null,
    lastRepTimestampMs: null,
    peakMetric: 0,
    minMetric: 180,
    formFeedback: 'Position your full body in the camera frame to begin.',
    consistencyScore: 100,
    recentRepDurationsMs: [],
    repCompletedThisFrame: false,
    incompleteDetectedThisFrame: false,
    smoothedFrame: null,
  };
}

/**
 * Exponential Moving Average (EMA) low-pass smoother for stable skeleton rendering
 * and jitter-free joint angle math on real Android camera streams.
 */
export function smoothPoseFrame(
  prev: PoseFrame | null,
  next: PoseFrame,
  alpha: number = EMA_ALPHA
): PoseFrame {
  if (!prev) return { ...next };
  const smoothed: PoseFrame = {};
  for (const name of REQUIRED_LANDMARKS) {
    const curr = next[name];
    if (!curr) continue;
    const old = prev[name];
    if (!old || old.confidence < 0.25) {
      smoothed[name] = curr;
    } else {
      smoothed[name] = {
        name,
        x: old.x + alpha * (curr.x - old.x),
        y: old.y + alpha * (curr.y - old.y),
        confidence: old.confidence + 0.5 * (curr.confidence - old.confidence),
      };
    }
  }
  return smoothed;
}

/**
 * Interior joint angle in degrees at vertex `b` formed by segments `a-b` and `c-b`.
 */
export function calculateAngle(a: PoseLandmark, b: PoseLandmark, c: PoseLandmark): number {
  const rad =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let deg = Math.abs((rad * 180) / Math.PI);
  if (deg > 180) deg = 360 - deg;
  return deg;
}

function getLm(
  frame: PoseFrame,
  name: LandmarkName,
  minConf: number = DEFAULT_MIN_CONFIDENCE
): PoseLandmark | null {
  const lm = frame[name];
  if (!lm || lm.confidence < minConf) return null;
  return lm;
}

function computeAvgConfidence(frame: PoseFrame): number {
  const vals = Object.values(frame).filter((lm): lm is PoseLandmark => Boolean(lm));
  if (vals.length === 0) return 0;
  return vals.reduce((s, lm) => s + lm.confidence, 0) / vals.length;
}

function averageAngle(
  frame: PoseFrame,
  left: [LandmarkName, LandmarkName, LandmarkName],
  right: [LandmarkName, LandmarkName, LandmarkName],
  minConf: number
): number | null {
  const la = getLm(frame, left[0], minConf);
  const lb = getLm(frame, left[1], minConf);
  const lc = getLm(frame, left[2], minConf);
  const ra = getLm(frame, right[0], minConf);
  const rb = getLm(frame, right[1], minConf);
  const rc = getLm(frame, right[2], minConf);

  const vals: number[] = [];
  if (la && lb && lc) vals.push(calculateAngle(la, lb, lc));
  if (ra && rb && rc) vals.push(calculateAngle(ra, rb, rc));
  if (vals.length === 0) return null;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function updateConsistency(durations: number[]): number {
  if (durations.length < 2) return 100;
  const mean = durations.reduce((s, v) => s + v, 0) / durations.length;
  if (mean <= 0) return 100;
  const variance =
    durations.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / durations.length;
  const cv = Math.sqrt(variance) / mean;
  return Math.max(40, Math.min(100, Math.round((1 - cv) * 100)));
}

function registerRep(
  prev: ExerciseTrackerState,
  timestampMs: number,
  feedback: string
): ExerciseTrackerState {
  // Cooldown prevents duplicate counts from jitter or bounce at top of movement
  if (
    prev.lastRepTimestampMs !== null &&
    timestampMs - prev.lastRepTimestampMs < MIN_REP_COOLDOWN_MS
  ) {
    return { ...prev, repCompletedThisFrame: false, incompleteDetectedThisFrame: false };
  }
  const repDuration =
    prev.lastRepTimestampMs !== null
      ? Math.max(400, timestampMs - prev.lastRepTimestampMs)
      : 0;
  const recent =
    repDuration > 0
      ? [...prev.recentRepDurationsMs.slice(-7), repDuration]
      : prev.recentRepDurationsMs;

  return {
    ...prev,
    repCount: prev.repCount + 1,
    lastRepTimestampMs: timestampMs,
    lastTimestampMs: timestampMs,
    recentRepDurationsMs: recent,
    consistencyScore: updateConsistency(recent),
    formFeedback: feedback,
    repCompletedThisFrame: true,
    incompleteDetectedThisFrame: false,
    minMetric: 180,
    peakMetric: 0,
  };
}

/**
 * Classifies tracking status for clear UI badge:
 * Tracking / Body Not Detected / Reposition Camera
 */
export function evaluateTrackingStatus(
  frame: PoseFrame,
  exerciseId: CameraExerciseId,
  minConf: number = DEFAULT_MIN_CONFIDENCE
): { status: TrackingStatus; avgConfidence: number; hint?: string } {
  const avgConfidence = computeAvgConfidence(frame);
  if (Object.keys(frame).length === 0 || avgConfidence < 0.25) {
    return {
      status: 'body_not_detected',
      avgConfidence,
      hint: 'Body not detected — step into the camera frame.',
    };
  }

  const requiredForExercise: Record<CameraExerciseId, LandmarkName[]> = {
    squats: ['left_hip', 'left_knee', 'left_ankle', 'right_hip', 'right_knee', 'right_ankle'],
    push_ups: ['left_shoulder', 'left_elbow', 'left_wrist'],
    lunges: ['left_hip', 'left_knee', 'left_ankle'],
    jumping_jacks: ['left_shoulder', 'right_shoulder', 'left_wrist', 'right_wrist', 'left_ankle', 'right_ankle'],
    bicep_curls: ['left_shoulder', 'left_elbow', 'left_wrist'],
    shoulder_presses: ['left_shoulder', 'left_elbow', 'left_wrist'],
    sit_ups: ['left_shoulder', 'left_hip', 'left_knee'],
    planks: ['left_shoulder', 'left_hip', 'left_ankle'],
  };

  const keys = requiredForExercise[exerciseId];
  const visibleCount = keys.filter((k) => Boolean(getLm(frame, k, minConf))).length;

  // Support right-side profile views for floor exercises (push_ups, sit_ups, planks)
  let altVisibleCount = visibleCount;
  if (exerciseId === 'push_ups' || exerciseId === 'sit_ups' || exerciseId === 'planks' || exerciseId === 'bicep_curls') {
    const rightKeys = keys.map((k) => k.replace('left_', 'right_') as LandmarkName);
    altVisibleCount = Math.max(
      visibleCount,
      rightKeys.filter((k) => Boolean(getLm(frame, k, minConf))).length
    );
  }

  if (altVisibleCount < Math.min(3, keys.length) || avgConfidence < minConf) {
    return {
      status: 'reposition_camera',
      avgConfidence,
      hint: 'Reposition camera so your working joints stay fully visible.',
    };
  }

  return { status: 'tracking', avgConfidence };
}

/**
 * Checks if required body joints are visible for accurate calibration.
 */
export function evaluateCalibration(frame: PoseFrame): CalibrationStatus {
  const missingLandmarks = REQUIRED_LANDMARKS.filter((name) => !getLm(frame, name, 0.45));
  const shoulders = [getLm(frame, 'left_shoulder', 0.45), getLm(frame, 'right_shoulder', 0.45)].filter(Boolean);
  const ankles = [getLm(frame, 'left_ankle', 0.45), getLm(frame, 'right_ankle', 0.45)].filter(Boolean);

  let distanceHint = 'Distance looks great.';
  if (shoulders.length > 0 && ankles.length > 0) {
    const spanY = Math.abs((ankles[0]?.y ?? 0.9) - (shoulders[0]?.y ?? 0.2));
    if (spanY < 0.35) distanceHint = 'Step closer to the camera.';
    else if (spanY > 0.85) distanceHint = 'Step back slightly so your full body fits.';
  } else if (missingLandmarks.length > 0) {
    distanceHint = 'Ensure your full body is inside the frame.';
  }

  const fullBodyVisible = missingLandmarks.length <= 2;
  const ready = fullBodyVisible && distanceHint === 'Distance looks great.';
  return {
    fullBodyVisible,
    missingLandmarks,
    lightingOk: missingLandmarks.length <= 4,
    distanceHint,
    ready,
  };
}

// ============================================================================
// 8 EXERCISE-SPECIFIC STATE MACHINES (start -> descending -> bottom -> ascending -> complete)
// ============================================================================

function stepSquats(
  prev: ExerciseTrackerState,
  frame: PoseFrame,
  ts: number,
  cal: CalibrationProfile
): ExerciseTrackerState {
  const kneeAngle = averageAngle(
    frame,
    ['left_hip', 'left_knee', 'left_ankle'],
    ['right_hip', 'right_knee', 'right_ankle'],
    cal.minConfidence
  );
  if (kneeAngle === null) {
    return { ...prev, trackingStatus: 'reposition_camera', formFeedback: 'Keep hips, knees, and ankles visible.' };
  }
  const bottomThreshold = 105 + cal.angleOffsetDeg;
  const startThreshold = 160;
  const descendThreshold = 138;
  const minMetric = Math.min(prev.minMetric, kneeAngle);

  if (prev.stage === 'ready' && kneeAngle < descendThreshold) {
    return { ...prev, stage: 'descending', minMetric, formFeedback: 'Descending — keep chest up.' };
  }
  if (prev.stage === 'descending') {
    if (kneeAngle <= bottomThreshold) {
      return { ...prev, stage: 'bottom', minMetric, formFeedback: 'Good depth — drive up!' };
    }
    if (kneeAngle > startThreshold) {
      return {
        ...prev,
        stage: 'ready',
        incompleteRepCount: prev.incompleteRepCount + 1,
        incompleteDetectedThisFrame: true,
        minMetric: 180,
        formFeedback: 'Partial squat — bend knees deeper toward parallel.',
      };
    }
    return { ...prev, minMetric };
  }
  if (prev.stage === 'bottom' && kneeAngle > bottomThreshold + 12) {
    return { ...prev, stage: 'ascending', minMetric, formFeedback: 'Stand tall to finish rep.' };
  }
  if (prev.stage === 'ascending' && kneeAngle >= startThreshold) {
    return { ...registerRep(prev, ts, 'Squat rep complete!'), stage: 'ready' };
  }
  return { ...prev, minMetric };
}

function stepPushUps(
  prev: ExerciseTrackerState,
  frame: PoseFrame,
  ts: number,
  cal: CalibrationProfile
): ExerciseTrackerState {
  const elbowAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow', 'right_wrist'],
    cal.minConfidence
  );
  if (elbowAngle === null) {
    return { ...prev, trackingStatus: 'reposition_camera', formFeedback: 'Show shoulder, elbow, and wrist from the side.' };
  }
  const bottomThreshold = 95 + cal.angleOffsetDeg;
  const startThreshold = 156;
  const descendThreshold = 132;
  const minMetric = Math.min(prev.minMetric, elbowAngle);

  if (prev.stage === 'ready' && elbowAngle < descendThreshold) {
    return { ...prev, stage: 'descending', minMetric, formFeedback: 'Lowering — keep core tight.' };
  }
  if (prev.stage === 'descending') {
    if (elbowAngle <= bottomThreshold) {
      return { ...prev, stage: 'bottom', minMetric, formFeedback: 'Bottom reached — press up!' };
    }
    if (elbowAngle > startThreshold) {
      return {
        ...prev,
        stage: 'ready',
        incompleteRepCount: prev.incompleteRepCount + 1,
        incompleteDetectedThisFrame: true,
        minMetric: 180,
        formFeedback: 'Partial push-up — lower chest closer to the floor.',
      };
    }
    return { ...prev, minMetric };
  }
  if (prev.stage === 'bottom' && elbowAngle > bottomThreshold + 12) {
    return { ...prev, stage: 'ascending', minMetric, formFeedback: 'Press all the way up.' };
  }
  if (prev.stage === 'ascending' && elbowAngle >= startThreshold) {
    return { ...registerRep(prev, ts, 'Push-up rep complete!'), stage: 'ready' };
  }
  return { ...prev, minMetric };
}

function stepLunges(
  prev: ExerciseTrackerState,
  frame: PoseFrame,
  ts: number,
  cal: CalibrationProfile
): ExerciseTrackerState {
  const lH = getLm(frame, 'left_hip', cal.minConfidence);
  const lK = getLm(frame, 'left_knee', cal.minConfidence);
  const lA = getLm(frame, 'left_ankle', cal.minConfidence);
  const rH = getLm(frame, 'right_hip', cal.minConfidence);
  const rK = getLm(frame, 'right_knee', cal.minConfidence);
  const rA = getLm(frame, 'right_ankle', cal.minConfidence);

  const leftKnee = lH && lK && lA ? calculateAngle(lH, lK, lA) : null;
  const rightKnee = rH && rK && rA ? calculateAngle(rH, rK, rA) : null;
  const activeKnee =
    leftKnee !== null && rightKnee !== null ? Math.min(leftKnee, rightKnee) : leftKnee ?? rightKnee;
  if (activeKnee === null) {
    return { ...prev, trackingStatus: 'reposition_camera', formFeedback: 'Angle camera slightly to see both knees.' };
  }
  const bottomThreshold = 102 + cal.angleOffsetDeg;
  const startThreshold = 158;
  const minMetric = Math.min(prev.minMetric, activeKnee);

  if (prev.stage === 'ready' && activeKnee < 130) {
    return { ...prev, stage: 'descending', minMetric, formFeedback: 'Lower gently into lunge.' };
  }
  if (prev.stage === 'descending') {
    if (activeKnee <= bottomThreshold) {
      return { ...prev, stage: 'bottom', minMetric, formFeedback: 'Good depth — drive back up!' };
    }
    if (activeKnee > startThreshold) {
      return {
        ...prev,
        stage: 'ready',
        incompleteRepCount: prev.incompleteRepCount + 1,
        incompleteDetectedThisFrame: true,
        minMetric: 180,
        formFeedback: 'Partial lunge — drop knee closer to 90°.',
      };
    }
    return { ...prev, minMetric };
  }
  if (prev.stage === 'bottom' && activeKnee > bottomThreshold + 12) {
    return { ...prev, stage: 'ascending', minMetric };
  }
  if (prev.stage === 'ascending' && activeKnee >= startThreshold) {
    return { ...registerRep(prev, ts, 'Lunge rep complete! Switch legs.'), stage: 'ready' };
  }
  return { ...prev, minMetric };
}

function stepJumpingJacks(
  prev: ExerciseTrackerState,
  frame: PoseFrame,
  ts: number,
  cal: CalibrationProfile
): ExerciseTrackerState {
  const ls = getLm(frame, 'left_shoulder', cal.minConfidence);
  const rs = getLm(frame, 'right_shoulder', cal.minConfidence);
  const lw = getLm(frame, 'left_wrist', cal.minConfidence);
  const rw = getLm(frame, 'right_wrist', cal.minConfidence);
  const la = getLm(frame, 'left_ankle', cal.minConfidence);
  const ra = getLm(frame, 'right_ankle', cal.minConfidence);
  if (!ls || !rs || !lw || !rw || !la || !ra) {
    return { ...prev, trackingStatus: 'reposition_camera', formFeedback: 'Step back so hands and ankles fit in frame.' };
  }
  const handsOverhead = lw.y < ls.y - 0.02 && rw.y < rs.y - 0.02;
  const shoulderWidth = Math.max(0.05, Math.abs(rs.x - ls.x));
  const feetWide = Math.abs(ra.x - la.x) > shoulderWidth * 1.25;
  const handsDown = lw.y > ls.y + 0.07 && rw.y > rs.y + 0.07;

  if (prev.stage === 'ready' && handsOverhead && feetWide) {
    return { ...prev, stage: 'bottom', formFeedback: 'Arms up — jump back to start!' };
  }
  if (prev.stage === 'bottom' && handsDown && !feetWide) {
    return { ...registerRep(prev, ts, 'Jumping jack complete!'), stage: 'ready' };
  }
  return prev;
}

function stepBicepCurls(
  prev: ExerciseTrackerState,
  frame: PoseFrame,
  ts: number,
  cal: CalibrationProfile
): ExerciseTrackerState {
  const elbowAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow', 'right_wrist'],
    cal.minConfidence
  );
  if (elbowAngle === null) {
    return { ...prev, trackingStatus: 'reposition_camera', formFeedback: 'Keep shoulders, elbows, and wrists visible.' };
  }
  const topCurlThreshold = 62 + cal.angleOffsetDeg;
  const extendedThreshold = 150;
  const minMetric = Math.min(prev.minMetric, elbowAngle);

  if (prev.stage === 'ready' && elbowAngle < 120) {
    return { ...prev, stage: 'descending', minMetric, formFeedback: 'Curling up — keep elbows pinned.' };
  }
  if (prev.stage === 'descending') {
    if (elbowAngle <= topCurlThreshold) {
      return { ...prev, stage: 'bottom', minMetric, formFeedback: 'Squeeze at the top — lower slowly.' };
    }
    if (elbowAngle >= extendedThreshold) {
      return {
        ...prev,
        stage: 'ready',
        incompleteRepCount: prev.incompleteRepCount + 1,
        incompleteDetectedThisFrame: true,
        minMetric: 180,
        formFeedback: 'Partial curl — bring wrists higher toward shoulders.',
      };
    }
    return { ...prev, minMetric };
  }
  if (prev.stage === 'bottom' && elbowAngle > topCurlThreshold + 18) {
    return { ...prev, stage: 'ascending', minMetric, formFeedback: 'Extend fully to complete rep.' };
  }
  if (prev.stage === 'ascending' && elbowAngle >= extendedThreshold) {
    return { ...registerRep(prev, ts, 'Bicep curl complete!'), stage: 'ready' };
  }
  return { ...prev, minMetric };
}

function stepShoulderPresses(
  prev: ExerciseTrackerState,
  frame: PoseFrame,
  ts: number,
  cal: CalibrationProfile
): ExerciseTrackerState {
  const ls = getLm(frame, 'left_shoulder', cal.minConfidence);
  const rs = getLm(frame, 'right_shoulder', cal.minConfidence);
  const lw = getLm(frame, 'left_wrist', cal.minConfidence);
  const rw = getLm(frame, 'right_wrist', cal.minConfidence);
  const elbowAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow', 'right_wrist'],
    cal.minConfidence
  );
  if (!ls || !rs || !lw || !rw || elbowAngle === null) {
    return { ...prev, trackingStatus: 'reposition_camera', formFeedback: 'Keep shoulders, elbows, and wrists in view.' };
  }
  const wristsOverhead = lw.y < ls.y - 0.08 && rw.y < rs.y - 0.08;
  const lockoutThreshold = 158 - cal.angleOffsetDeg;
  const peakMetric = Math.max(prev.peakMetric, elbowAngle);

  if (prev.stage === 'ready' && wristsOverhead && elbowAngle > 135) {
    return { ...prev, stage: 'descending', peakMetric, formFeedback: 'Pressing overhead.' };
  }
  if (prev.stage === 'descending') {
    if (elbowAngle >= lockoutThreshold) {
      return { ...prev, stage: 'bottom', peakMetric, formFeedback: 'Full lockout — lower back to shoulders.' };
    }
    if (lw.y >= ls.y - 0.02 && rw.y >= rs.y - 0.02) {
      return {
        ...prev,
        stage: 'ready',
        incompleteRepCount: prev.incompleteRepCount + 1,
        incompleteDetectedThisFrame: true,
        peakMetric: 0,
        formFeedback: 'Partial press — extend arms fully overhead.',
      };
    }
    return { ...prev, peakMetric };
  }
  if (prev.stage === 'bottom' && lw.y >= ls.y - 0.02 && rw.y >= rs.y - 0.02) {
    return { ...registerRep(prev, ts, 'Shoulder press complete!'), stage: 'ready' };
  }
  return { ...prev, peakMetric };
}

function stepSitUps(
  prev: ExerciseTrackerState,
  frame: PoseFrame,
  ts: number,
  cal: CalibrationProfile
): ExerciseTrackerState {
  const hipAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_hip', 'left_knee'],
    ['right_shoulder', 'right_hip', 'right_knee'],
    cal.minConfidence
  );
  if (hipAngle === null) {
    return { ...prev, trackingStatus: 'reposition_camera', formFeedback: 'Place camera to your side showing torso and knees.' };
  }
  const topThreshold = 75 + cal.angleOffsetDeg;
  const flatThreshold = 128;
  const minMetric = Math.min(prev.minMetric, hipAngle);

  if (prev.stage === 'ready' && hipAngle < 108) {
    return { ...prev, stage: 'descending', minMetric, formFeedback: 'Curling up — keep feet planted.' };
  }
  if (prev.stage === 'descending') {
    if (hipAngle <= topThreshold) {
      return { ...prev, stage: 'bottom', minMetric, formFeedback: 'Top reached — lower back with control.' };
    }
    if (hipAngle >= flatThreshold) {
      return {
        ...prev,
        stage: 'ready',
        incompleteRepCount: prev.incompleteRepCount + 1,
        incompleteDetectedThisFrame: true,
        minMetric: 180,
        formFeedback: 'Partial sit-up — lift torso closer to your knees.',
      };
    }
    return { ...prev, minMetric };
  }
  if (prev.stage === 'bottom' && hipAngle > topThreshold + 12) {
    return { ...prev, stage: 'ascending', minMetric };
  }
  if (prev.stage === 'ascending' && hipAngle >= flatThreshold) {
    return { ...registerRep(prev, ts, 'Sit-up rep complete!'), stage: 'ready' };
  }
  return { ...prev, minMetric };
}

function stepPlanks(
  prev: ExerciseTrackerState,
  frame: PoseFrame,
  ts: number,
  cal: CalibrationProfile
): ExerciseTrackerState {
  const bodyAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_hip', 'left_ankle'],
    ['right_shoulder', 'right_hip', 'right_ankle'],
    cal.minConfidence
  );
  if (bodyAngle === null) {
    return {
      ...prev,
      stage: 'rest',
      trackingStatus: 'reposition_camera',
      lastTimestampMs: ts,
      formFeedback: 'Position camera to your side for alignment.',
    };
  }
  const aligned = bodyAngle >= 156 - cal.angleOffsetDeg && bodyAngle <= 190;
  if (!aligned) {
    return {
      ...prev,
      stage: 'rest',
      lastTimestampMs: ts,
      formFeedback: bodyAngle < 156 ? 'Straighten hips — avoid sagging or piking.' : 'Reset body line.',
    };
  }
  const dtSec =
    prev.lastTimestampMs !== null ? Math.min(2, Math.max(0, (ts - prev.lastTimestampMs) / 1000)) : 0;
  return {
    ...prev,
    stage: 'holding',
    lastTimestampMs: ts,
    holdDurationSec: Math.round((prev.holdDurationSec + dtSec) * 10) / 10,
    formFeedback: 'Strong plank alignment — keep breathing!',
  };
}

export function processPoseFrame(
  prev: ExerciseTrackerState,
  rawFrame: PoseFrame,
  timestampMs: number,
  calibration: CalibrationProfile = DEFAULT_CALIBRATION
): ExerciseTrackerState {
  const smoothed = smoothPoseFrame(prev.smoothedFrame, rawFrame);
  const tracking = evaluateTrackingStatus(smoothed, prev.exerciseId, calibration.minConfidence);

  const base: ExerciseTrackerState = {
    ...prev,
    smoothedFrame: smoothed,
    trackingStatus: tracking.status,
    avgConfidence: tracking.avgConfidence,
    repCompletedThisFrame: false,
    incompleteDetectedThisFrame: false,
  };

  // Never increment reps when confidence is low or user is outside camera frame
  if (tracking.status !== 'tracking') {
    return {
      ...base,
      lastTimestampMs: prev.exerciseId === 'planks' ? timestampMs : prev.lastTimestampMs,
      formFeedback: tracking.hint ?? prev.formFeedback,
    };
  }

  switch (prev.exerciseId) {
    case 'squats':
      return stepSquats(base, smoothed, timestampMs, calibration);
    case 'push_ups':
      return stepPushUps(base, smoothed, timestampMs, calibration);
    case 'lunges':
      return stepLunges(base, smoothed, timestampMs, calibration);
    case 'jumping_jacks':
      return stepJumpingJacks(base, smoothed, timestampMs, calibration);
    case 'bicep_curls':
      return stepBicepCurls(base, smoothed, timestampMs, calibration);
    case 'shoulder_presses':
      return stepShoulderPresses(base, smoothed, timestampMs, calibration);
    case 'sit_ups':
      return stepSitUps(base, smoothed, timestampMs, calibration);
    case 'planks':
      return stepPlanks(base, smoothed, timestampMs, calibration);
  }
}

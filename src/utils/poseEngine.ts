import { REQUIRED_LANDMARKS } from '../data/cameraExercises';
import type {
  CalibrationStatus,
  CameraExerciseId,
  ExerciseTrackerState,
  LandmarkName,
  PoseFrame,
  PoseLandmark,
} from '../types/phase4';

const MIN_CONFIDENCE = 0.45;
const MIN_REP_INTERVAL_MS = 450;

export function createTrackerState(exerciseId: CameraExerciseId): ExerciseTrackerState {
  return {
    exerciseId,
    stage: exerciseId === 'planks' ? 'ready' : 'up',
    repCount: 0,
    incompleteRepCount: 0,
    holdDurationSec: 0,
    lastTimestampMs: null,
    peakMetric: 0,
    minMetric: 180,
    formFeedback: 'Position yourself in frame to begin.',
    consistencyScore: 100,
    recentRepDurationsMs: [],
    repCompletedThisFrame: false,
    incompleteDetectedThisFrame: false,
  };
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

function getLm(frame: PoseFrame, name: LandmarkName): PoseLandmark | null {
  const lm = frame[name];
  if (!lm || lm.confidence < MIN_CONFIDENCE) return null;
  return lm;
}

function averageAngle(
  frame: PoseFrame,
  left: [LandmarkName, LandmarkName, LandmarkName],
  right: [LandmarkName, LandmarkName, LandmarkName]
): number | null {
  const la = getLm(frame, left[0]);
  const lb = getLm(frame, left[1]);
  const lc = getLm(frame, left[2]);
  const ra = getLm(frame, right[0]);
  const rb = getLm(frame, right[1]);
  const rc = getLm(frame, right[2]);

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
  if (prev.lastTimestampMs !== null && timestampMs - prev.lastTimestampMs < MIN_REP_INTERVAL_MS) {
    return { ...prev, repCompletedThisFrame: false, incompleteDetectedThisFrame: false };
  }
  const repDuration =
    prev.lastTimestampMs !== null ? Math.max(300, timestampMs - prev.lastTimestampMs) : 0;
  const recent =
    repDuration > 0
      ? [...prev.recentRepDurationsMs.slice(-7), repDuration]
      : prev.recentRepDurationsMs;

  return {
    ...prev,
    repCount: prev.repCount + 1,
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
 * Checks if required body joints are visible for accurate calibration.
 */
export function evaluateCalibration(frame: PoseFrame): CalibrationStatus {
  const missingLandmarks = REQUIRED_LANDMARKS.filter((name) => !getLm(frame, name));
  const shoulders = [getLm(frame, 'left_shoulder'), getLm(frame, 'right_shoulder')].filter(Boolean);
  const ankles = [getLm(frame, 'left_ankle'), getLm(frame, 'right_ankle')].filter(Boolean);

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
// 7 EXERCISE-SPECIFIC DETECTION ENGINES
// ============================================================================

function stepSquats(prev: ExerciseTrackerState, frame: PoseFrame, ts: number): ExerciseTrackerState {
  const kneeAngle = averageAngle(
    frame,
    ['left_hip', 'left_knee', 'left_ankle'],
    ['right_hip', 'right_knee', 'right_ankle']
  );
  if (kneeAngle === null) {
    return { ...prev, formFeedback: 'Keep hips, knees, and ankles visible.' };
  }
  const minMetric = Math.min(prev.minMetric, kneeAngle);
  if (prev.stage === 'up' && kneeAngle < 135) {
    return { ...prev, stage: 'down', minMetric, formFeedback: 'Lower hips toward parallel.' };
  }
  if (prev.stage === 'down' && kneeAngle > 162) {
    if (minMetric <= 105) {
      return { ...registerRep(prev, ts, 'Great squat depth!'), stage: 'up' };
    }
    return {
      ...prev,
      stage: 'up',
      incompleteRepCount: prev.incompleteRepCount + 1,
      incompleteDetectedThisFrame: true,
      minMetric: 180,
      formFeedback: 'Incomplete rep — bend knees a bit deeper next time.',
    };
  }
  return { ...prev, minMetric, formFeedback: kneeAngle <= 105 ? 'Good depth — drive up!' : prev.formFeedback };
}

function stepPushUps(prev: ExerciseTrackerState, frame: PoseFrame, ts: number): ExerciseTrackerState {
  const elbowAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow', 'right_wrist']
  );
  if (elbowAngle === null) {
    return { ...prev, formFeedback: 'Show shoulders, elbows, and wrists from the side.' };
  }
  const minMetric = Math.min(prev.minMetric, elbowAngle);
  if (prev.stage === 'up' && elbowAngle < 130) {
    return { ...prev, stage: 'down', minMetric, formFeedback: 'Keep core tight as you lower.' };
  }
  if (prev.stage === 'down' && elbowAngle > 158) {
    if (minMetric <= 95) {
      return { ...registerRep(prev, ts, 'Solid push-up!'), stage: 'up' };
    }
    return {
      ...prev,
      stage: 'up',
      incompleteRepCount: prev.incompleteRepCount + 1,
      incompleteDetectedThisFrame: true,
      minMetric: 180,
      formFeedback: 'Incomplete rep — lower chest closer to the floor.',
    };
  }
  return { ...prev, minMetric };
}

function stepLunges(prev: ExerciseTrackerState, frame: PoseFrame, ts: number): ExerciseTrackerState {
  const leftKnee = getLm(frame, 'left_hip') && getLm(frame, 'left_knee') && getLm(frame, 'left_ankle')
    ? calculateAngle(getLm(frame, 'left_hip')!, getLm(frame, 'left_knee')!, getLm(frame, 'left_ankle')!)
    : null;
  const rightKnee = getLm(frame, 'right_hip') && getLm(frame, 'right_knee') && getLm(frame, 'right_ankle')
    ? calculateAngle(getLm(frame, 'right_hip')!, getLm(frame, 'right_knee')!, getLm(frame, 'right_ankle')!)
    : null;
  const activeKnee =
    leftKnee !== null && rightKnee !== null ? Math.min(leftKnee, rightKnee) : leftKnee ?? rightKnee;
  if (activeKnee === null) {
    return { ...prev, formFeedback: 'Angle camera slightly to see both knees.' };
  }
  const minMetric = Math.min(prev.minMetric, activeKnee);
  if (prev.stage === 'up' && activeKnee < 130) {
    return { ...prev, stage: 'down', minMetric, formFeedback: 'Hold torso upright as you lunge.' };
  }
  if (prev.stage === 'down' && activeKnee > 160) {
    if (minMetric <= 102) {
      return { ...registerRep(prev, ts, 'Clean lunge! Switch legs.'), stage: 'up' };
    }
    return {
      ...prev,
      stage: 'up',
      incompleteRepCount: prev.incompleteRepCount + 1,
      incompleteDetectedThisFrame: true,
      minMetric: 180,
      formFeedback: 'Drop front knee closer to 90°.',
    };
  }
  return { ...prev, minMetric };
}

function stepJumpingJacks(prev: ExerciseTrackerState, frame: PoseFrame, ts: number): ExerciseTrackerState {
  const ls = getLm(frame, 'left_shoulder');
  const rs = getLm(frame, 'right_shoulder');
  const lw = getLm(frame, 'left_wrist');
  const rw = getLm(frame, 'right_wrist');
  const la = getLm(frame, 'left_ankle');
  const ra = getLm(frame, 'right_ankle');
  if (!ls || !rs || !lw || !rw || !la || !ra) {
    return { ...prev, formFeedback: 'Stand back so hands and ankles fit in frame.' };
  }
  const handsOverhead = lw.y < ls.y && rw.y < rs.y;
  const shoulderWidth = Math.max(0.05, Math.abs(rs.x - ls.x));
  const feetWide = Math.abs(ra.x - la.x) > shoulderWidth * 1.25;
  const handsDown = lw.y > ls.y + 0.08 && rw.y > rs.y + 0.08;

  if (prev.stage === 'up' && handsOverhead && feetWide) {
    return { ...prev, stage: 'down', formFeedback: 'Jump back to start.' };
  }
  if (prev.stage === 'down' && handsDown && !feetWide) {
    return { ...registerRep(prev, ts, 'Nice rhythm!'), stage: 'up' };
  }
  return prev;
}

function stepBicepCurls(prev: ExerciseTrackerState, frame: PoseFrame, ts: number): ExerciseTrackerState {
  const elbowAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow', 'right_wrist']
  );
  if (elbowAngle === null) {
    return { ...prev, formFeedback: 'Keep upper arms and wrists visible.' };
  }
  const minMetric = Math.min(prev.minMetric, elbowAngle);
  if (prev.stage === 'up' && elbowAngle < 110) {
    return { ...prev, stage: 'down', minMetric, formFeedback: 'Squeeze biceps at the top.' };
  }
  if (prev.stage === 'down' && elbowAngle > 150) {
    if (minMetric <= 62) {
      return { ...registerRep(prev, ts, 'Full curl!'), stage: 'up' };
    }
    return {
      ...prev,
      stage: 'up',
      incompleteRepCount: prev.incompleteRepCount + 1,
      incompleteDetectedThisFrame: true,
      minMetric: 180,
      formFeedback: 'Curl wrists higher toward shoulders.',
    };
  }
  return { ...prev, minMetric };
}

function stepShoulderPresses(prev: ExerciseTrackerState, frame: PoseFrame, ts: number): ExerciseTrackerState {
  const ls = getLm(frame, 'left_shoulder');
  const rs = getLm(frame, 'right_shoulder');
  const lw = getLm(frame, 'left_wrist');
  const rw = getLm(frame, 'right_wrist');
  const elbowAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow', 'right_wrist']
  );
  if (!ls || !rs || !lw || !rw || elbowAngle === null) {
    return { ...prev, formFeedback: 'Keep shoulders, elbows, and wrists in view.' };
  }
  const wristsOverhead = lw.y < ls.y - 0.08 && rw.y < rs.y - 0.08;
  const peakMetric = Math.max(prev.peakMetric, elbowAngle);

  if (prev.stage === 'up' && wristsOverhead && elbowAngle > 145) {
    return { ...prev, stage: 'down', peakMetric, formFeedback: 'Lower with control back to shoulders.' };
  }
  if (prev.stage === 'down' && lw.y >= ls.y - 0.02 && rw.y >= rs.y - 0.02) {
    if (peakMetric >= 158) {
      return { ...registerRep(prev, ts, 'Strong overhead press!'), stage: 'up' };
    }
    return {
      ...prev,
      stage: 'up',
      incompleteRepCount: prev.incompleteRepCount + 1,
      incompleteDetectedThisFrame: true,
      peakMetric: 0,
      formFeedback: 'Press arms straighter overhead.',
    };
  }
  return { ...prev, peakMetric };
}

function stepPlanks(prev: ExerciseTrackerState, frame: PoseFrame, ts: number): ExerciseTrackerState {
  const bodyAngle = averageAngle(
    frame,
    ['left_shoulder', 'left_hip', 'left_ankle'],
    ['right_shoulder', 'right_hip', 'right_ankle']
  );
  if (bodyAngle === null) {
    return { ...prev, stage: 'rest', formFeedback: 'Position camera to your side for alignment.' };
  }
  const aligned = bodyAngle >= 158 && bodyAngle <= 190;
  if (!aligned) {
    return {
      ...prev,
      stage: 'rest',
      lastTimestampMs: ts,
      formFeedback: bodyAngle < 158 ? 'Straighten hips — avoid sagging or piking.' : 'Reset body line.',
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
  frame: PoseFrame,
  timestampMs: number
): ExerciseTrackerState {
  const cleared: ExerciseTrackerState = {
    ...prev,
    repCompletedThisFrame: false,
    incompleteDetectedThisFrame: false,
  };
  switch (prev.exerciseId) {
    case 'squats':
      return stepSquats(cleared, frame, timestampMs);
    case 'push_ups':
      return stepPushUps(cleared, frame, timestampMs);
    case 'lunges':
      return stepLunges(cleared, frame, timestampMs);
    case 'jumping_jacks':
      return stepJumpingJacks(cleared, frame, timestampMs);
    case 'bicep_curls':
      return stepBicepCurls(cleared, frame, timestampMs);
    case 'shoulder_presses':
      return stepShoulderPresses(cleared, frame, timestampMs);
    case 'planks':
      return stepPlanks(cleared, frame, timestampMs);
  }
}

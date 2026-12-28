import { describe, expect, it } from 'vitest';
import { CAMERA_EXERCISES, MAX_COOP_PARTICIPANTS, REQUIRED_LANDMARKS } from '../src/data/cameraExercises';
import type { LandmarkName, PoseFrame } from '../src/types/phase4';
import {
  calculateAngle,
  createTrackerState,
  evaluateCalibration,
  processPoseFrame,
} from '../src/utils/poseEngine';

function makeFrame(overrides: Partial<Record<LandmarkName, [number, number]>> = {}): PoseFrame {
  const base: Record<LandmarkName, [number, number]> = {
    nose: [0.5, 0.12],
    left_shoulder: [0.42, 0.25],
    right_shoulder: [0.58, 0.25],
    left_elbow: [0.38, 0.4],
    right_elbow: [0.62, 0.4],
    left_wrist: [0.38, 0.55],
    right_wrist: [0.62, 0.55],
    left_hip: [0.44, 0.52],
    right_hip: [0.56, 0.52],
    left_knee: [0.44, 0.72],
    right_knee: [0.56, 0.72],
    left_ankle: [0.44, 0.9],
    right_ankle: [0.56, 0.9],
  };
  const merged = { ...base, ...overrides };
  const frame: PoseFrame = {};
  for (const name of REQUIRED_LANDMARKS) {
    const [x, y] = merged[name];
    frame[name] = { name, x, y, confidence: 0.95 };
  }
  return frame;
}

describe('Pose geometry & calibration', () => {
  it('computes 90-degree and 180-degree joint angles accurately', () => {
    const a = { name: 'left_hip' as const, x: 0, y: 1, confidence: 1 };
    const b = { name: 'left_knee' as const, x: 0, y: 0, confidence: 1 };
    const c = { name: 'left_ankle' as const, x: 1, y: 0, confidence: 1 };
    expect(calculateAngle(a, b, c)).toBeCloseTo(90, 1);

    const d = { name: 'left_ankle' as const, x: 0, y: -1, confidence: 1 };
    expect(calculateAngle(a, b, d)).toBeCloseTo(180, 1);
  });

  it('evaluates full-body calibration cleanly', () => {
    const full = makeFrame();
    expect(evaluateCalibration(full).ready).toBe(true);
    expect(evaluateCalibration({}).ready).toBe(false);
  });
});

describe('Exercise-specific repetition & form detection (all 7 exercises)', () => {
  it('defines all 7 required exercises and max 6 co-op participants', () => {
    expect(CAMERA_EXERCISES).toHaveLength(7);
    expect(MAX_COOP_PARTICIPANTS).toBe(6);
  });

  it('counts valid squats and flags incomplete squats', () => {
    let st = createTrackerState('squats');
    // Standing -> deep squat (knee angle ~90°) -> standing
    const deep = makeFrame({
      left_hip: [0.4, 0.68],
      right_hip: [0.6, 0.68],
      left_knee: [0.58, 0.68],
      right_knee: [0.78, 0.68],
      left_ankle: [0.58, 0.9],
      right_ankle: [0.78, 0.9],
    });
    const stand = makeFrame();

    st = processPoseFrame(st, stand, 1000);
    st = processPoseFrame(st, deep, 1500);
    st = processPoseFrame(st, stand, 2200);
    expect(st.repCount).toBe(1);
    expect(st.repCompletedThisFrame).toBe(true);

    // Shallow squat (~125°) should count as incomplete
    const shallow = makeFrame({
      left_hip: [0.42, 0.56],
      right_hip: [0.58, 0.56],
      left_knee: [0.54, 0.72],
      right_knee: [0.7, 0.72],
    });
    st = processPoseFrame(st, shallow, 3000);
    st = processPoseFrame(st, stand, 3800);
    expect(st.repCount).toBe(1);
    expect(st.incompleteRepCount).toBe(1);
  });

  it('counts push-ups using elbow angle transitions', () => {
    let st = createTrackerState('push_ups');
    const up = makeFrame();
    const down = makeFrame({
      left_elbow: [0.3, 0.4],
      right_elbow: [0.7, 0.4],
      left_wrist: [0.3, 0.25],
      right_wrist: [0.7, 0.25],
    });
    st = processPoseFrame(st, up, 1000);
    st = processPoseFrame(st, down, 1600);
    st = processPoseFrame(st, up, 2300);
    expect(st.repCount).toBe(1);
  });

  it('counts jumping jacks with overhead wrists and wide ankles', () => {
    let st = createTrackerState('jumping_jacks');
    const closed = makeFrame({
      left_wrist: [0.42, 0.55],
      right_wrist: [0.58, 0.55],
      left_ankle: [0.47, 0.9],
      right_ankle: [0.53, 0.9],
    });
    const open = makeFrame({
      left_wrist: [0.35, 0.1],
      right_wrist: [0.65, 0.1],
      left_ankle: [0.28, 0.9],
      right_ankle: [0.72, 0.9],
    });
    st = processPoseFrame(st, closed, 1000);
    st = processPoseFrame(st, open, 1500);
    st = processPoseFrame(st, closed, 2100);
    expect(st.repCount).toBe(1);
  });

  it('tracks plank hold duration when body is aligned', () => {
    let st = createTrackerState('planks');
    const aligned = makeFrame({
      left_shoulder: [0.2, 0.5],
      right_shoulder: [0.2, 0.52],
      left_hip: [0.5, 0.5],
      right_hip: [0.5, 0.52],
      left_ankle: [0.8, 0.5],
      right_ankle: [0.8, 0.52],
    });
    st = processPoseFrame(st, aligned, 1000);
    st = processPoseFrame(st, aligned, 2000);
    st = processPoseFrame(st, aligned, 3000);
    expect(st.stage).toBe('holding');
    expect(st.holdDurationSec).toBeCloseTo(2, 1);
  });

  it('prevents duplicate reps inside the debounce window', () => {
    let st = createTrackerState('squats');
    const deep = makeFrame({
      left_hip: [0.4, 0.68],
      right_hip: [0.6, 0.68],
      left_knee: [0.58, 0.68],
      right_knee: [0.78, 0.68],
      left_ankle: [0.58, 0.9],
      right_ankle: [0.78, 0.9],
    });
    const stand = makeFrame();
    st = processPoseFrame(st, deep, 1000);
    st = processPoseFrame(st, stand, 1500); // rep 1 at 1500
    st = processPoseFrame(st, deep, 1600);
    st = processPoseFrame(st, stand, 1700); // within 450ms debounce
    expect(st.repCount).toBe(1);
  });
});

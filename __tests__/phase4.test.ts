import { describe, expect, it } from 'vitest';
import { CAMERA_EXERCISES, MAX_COOP_PARTICIPANTS, REQUIRED_LANDMARKS } from '../src/data/cameraExercises';
import type { LandmarkName, PoseFrame } from '../src/types/phase4';
import {
  calculateAngle,
  createTrackerState,
  evaluateCalibration,
  evaluateTrackingStatus,
  processPoseFrame,
  smoothPoseFrame,
} from '../src/utils/poseEngine';

function makeFrame(
  overrides: Partial<Record<LandmarkName, [number, number]>> = {},
  confidence = 0.95
): PoseFrame {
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
    frame[name] = { name, x, y, confidence };
  }
  return frame;
}

describe('Pose geometry, smoothing, status & calibration', () => {
  it('defines all 8 required exercises including sit-ups and planks', () => {
    const ids = CAMERA_EXERCISES.map((e) => e.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'push_ups',
        'squats',
        'jumping_jacks',
        'bicep_curls',
        'lunges',
        'shoulder_presses',
        'sit_ups',
        'planks',
      ])
    );
    expect(MAX_COOP_PARTICIPANTS).toBe(6);
  });

  it('computes 90-degree and 180-degree joint angles accurately', () => {
    const a = { name: 'left_hip' as const, x: 0, y: 1, confidence: 1 };
    const b = { name: 'left_knee' as const, x: 0, y: 0, confidence: 1 };
    const c = { name: 'left_ankle' as const, x: 1, y: 0, confidence: 1 };
    expect(calculateAngle(a, b, c)).toBeCloseTo(90, 1);

    const d = { name: 'left_ankle' as const, x: 0, y: -1, confidence: 1 };
    expect(calculateAngle(a, b, d)).toBeCloseTo(180, 1);
  });

  it('smooths noisy frames with EMA without losing joints', () => {
    const f1 = makeFrame({ left_knee: [0.4, 0.7] });
    const f2 = makeFrame({ left_knee: [0.5, 0.7] });
    const smoothed = smoothPoseFrame(f1, f2, 0.5);
    expect(smoothed.left_knee?.x).toBeCloseTo(0.45, 2);
  });

  it('classifies tracking / body_not_detected / reposition_camera accurately', () => {
    expect(evaluateTrackingStatus(makeFrame(), 'squats').status).toBe('tracking');
    expect(evaluateTrackingStatus({}, 'squats').status).toBe('body_not_detected');
    expect(evaluateTrackingStatus(makeFrame({}, 0.35), 'squats').status).toBe('reposition_camera');
    expect(evaluateCalibration(makeFrame()).ready).toBe(true);
    expect(evaluateCalibration({}).ready).toBe(false);
  });
});

describe('Exercise-specific state machines (synthetic sequence tests)', () => {
  it('10 squats = 10 detected reps (no counting when standing still)', () => {
    const stand = makeFrame();
    const mid = makeFrame({
      left_hip: [0.42, 0.6],
      right_hip: [0.58, 0.6],
      left_knee: [0.55, 0.7],
      right_knee: [0.71, 0.7],
    });
    const deep = makeFrame({
      left_hip: [0.38, 0.7],
      right_hip: [0.58, 0.7],
      left_knee: [0.58, 0.7],
      right_knee: [0.78, 0.7],
      left_ankle: [0.58, 0.9],
      right_ankle: [0.78, 0.9],
    });

    let st = createTrackerState('squats');
    let t = 1000;

    // Standing still for 10 frames should count 0
    for (let i = 0; i < 10; i += 1) {
      st = processPoseFrame(st, stand, t);
      t += 100;
    }
    expect(st.repCount).toBe(0);

    // Perform 10 full squats
    for (let rep = 0; rep < 10; rep += 1) {
      for (let i = 0; i < 4; i += 1) st = processPoseFrame(st, mid, (t += 100));
      for (let i = 0; i < 6; i += 1) st = processPoseFrame(st, deep, (t += 120));
      for (let i = 0; i < 4; i += 1) st = processPoseFrame(st, mid, (t += 100));
      for (let i = 0; i < 6; i += 1) st = processPoseFrame(st, stand, (t += 120));
    }
    expect(st.repCount).toBe(10);
  });

  it('10 push-ups = 10 detected reps', () => {
    const up = makeFrame();
    const down = makeFrame({
      left_elbow: [0.28, 0.4],
      right_elbow: [0.72, 0.4],
      left_wrist: [0.28, 0.25],
      right_wrist: [0.72, 0.25],
    });
    let st = createTrackerState('push_ups');
    let t = 1000;
    for (let rep = 0; rep < 10; rep += 1) {
      for (let i = 0; i < 6; i += 1) st = processPoseFrame(st, down, (t += 120));
      for (let i = 0; i < 6; i += 1) st = processPoseFrame(st, up, (t += 120));
    }
    expect(st.repCount).toBe(10);
  });

  it('10 bicep curls = 10 detected reps', () => {
    const extended = makeFrame({
      left_elbow: [0.38, 0.4],
      right_elbow: [0.62, 0.4],
      left_wrist: [0.38, 0.58],
      right_wrist: [0.62, 0.58],
    });
    const curled = makeFrame({
      left_elbow: [0.38, 0.4],
      right_elbow: [0.62, 0.4],
      left_wrist: [0.43, 0.28],
      right_wrist: [0.57, 0.28],
    });
    let st = createTrackerState('bicep_curls');
    let t = 1000;
    for (let rep = 0; rep < 10; rep += 1) {
      for (let i = 0; i < 7; i += 1) st = processPoseFrame(st, curled, (t += 120));
      for (let i = 0; i < 7; i += 1) st = processPoseFrame(st, extended, (t += 120));
    }
    expect(st.repCount).toBe(10);
  });

  it('counts sit-ups and tracks plank hold duration', () => {
    const flat = makeFrame({
      left_shoulder: [0.2, 0.72],
      right_shoulder: [0.2, 0.74],
      left_hip: [0.5, 0.72],
      right_hip: [0.5, 0.74],
      left_knee: [0.68, 0.56],
      right_knee: [0.68, 0.58],
    });
    const up = makeFrame({
      left_shoulder: [0.55, 0.42],
      right_shoulder: [0.55, 0.44],
      left_hip: [0.5, 0.72],
      right_hip: [0.5, 0.74],
      left_knee: [0.68, 0.56],
      right_knee: [0.68, 0.58],
    });
    let sit = createTrackerState('sit_ups');
    let t = 1000;
    for (let i = 0; i < 6; i += 1) sit = processPoseFrame(sit, flat, (t += 100));
    for (let i = 0; i < 7; i += 1) sit = processPoseFrame(sit, up, (t += 120));
    for (let i = 0; i < 7; i += 1) sit = processPoseFrame(sit, flat, (t += 120));
    expect(sit.repCount).toBe(1);

    const plank = makeFrame({
      left_shoulder: [0.2, 0.5],
      right_shoulder: [0.2, 0.52],
      left_hip: [0.5, 0.5],
      right_hip: [0.5, 0.52],
      left_ankle: [0.8, 0.5],
      right_ankle: [0.8, 0.52],
    });
    let pl = createTrackerState('planks');
    pl = processPoseFrame(pl, plank, 1000);
    pl = processPoseFrame(pl, plank, 2000);
    pl = processPoseFrame(pl, plank, 3000);
    expect(pl.stage).toBe('holding');
    expect(pl.holdDurationSec).toBeCloseTo(2, 1);
  });

  it('never counts during low confidence and resumes after temporary tracking loss', () => {
    const stand = makeFrame();
    const deep = makeFrame({
      left_hip: [0.38, 0.7],
      right_hip: [0.58, 0.7],
      left_knee: [0.58, 0.7],
      right_knee: [0.78, 0.7],
      left_ankle: [0.58, 0.9],
      right_ankle: [0.78, 0.9],
    });
    let st = createTrackerState('squats');
    let t = 1000;

    // Complete 1 rep
    for (let i = 0; i < 6; i += 1) st = processPoseFrame(st, deep, (t += 120));
    for (let i = 0; i < 6; i += 1) st = processPoseFrame(st, stand, (t += 120));
    expect(st.repCount).toBe(1);

    // Temporary tracking loss
    st = processPoseFrame(st, {}, (t += 200));
    expect(st.trackingStatus).toBe('body_not_detected');
    expect(st.repCount).toBe(1);

    // Low confidence frame should not increment
    st = processPoseFrame(st, makeFrame({}, 0.2), (t += 200));
    expect(st.repCount).toBe(1);

    // Resume rep 2 cleanly
    for (let i = 0; i < 6; i += 1) st = processPoseFrame(st, deep, (t += 120));
    for (let i = 0; i < 6; i += 1) st = processPoseFrame(st, stand, (t += 120));
    expect(st.repCount).toBe(2);
  });
});

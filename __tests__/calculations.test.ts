import { describe, expect, it } from 'vitest';
import type { GpsPoint, PersonalRecord, WorkoutSession } from '../src/types/database';
import {
  buildMonthlySeries,
  buildWeeklySeries,
  calculatePaceSecPerKm,
  calculateWorkoutStreak,
  calculateWorkoutVolumeKg,
  clampProgress,
  computeRouteDistanceMeters,
  displayToKg,
  estimateCaloriesFromMET,
  estimateCaloriesFromSteps,
  estimateDistanceMetersFromSteps,
  estimateStepsFromDistanceMeters,
  evaluatePersonalRecords,
  haversineMeters,
  kgToDisplay,
  metersToDisplayDistance,
  toLocalDateKey,
} from '../src/utils/calculations';

describe('Unit conversions', () => {
  it('converts kg to lb and back accurately', () => {
    expect(kgToDisplay(100, 'kg')).toBe(100);
    expect(kgToDisplay(100, 'lb')).toBeCloseTo(220.5, 1);
    expect(displayToKg(220.46, 'lb')).toBeCloseTo(100, 1);
  });

  it('converts meters to km and miles', () => {
    expect(metersToDisplayDistance(5000, 'km')).toBe(5);
    expect(metersToDisplayDistance(5000, 'mi')).toBeCloseTo(3.11, 2);
  });
});

describe('GPS distance & pace', () => {
  it('computes Haversine distance accurately (~111m per 0.001 deg latitude)', () => {
    const d = haversineMeters(
      { latitude: 12.9716, longitude: 77.5946 },
      { latitude: 12.9726, longitude: 77.5946 }
    );
    expect(d).toBeGreaterThan(105);
    expect(d).toBeLessThan(118);
  });

  it('filters inaccurate GPS spikes and jitter', () => {
    const base = 1700000000000;
    const points: GpsPoint[] = [
      { latitude: 12.9716, longitude: 77.5946, altitude: 900, accuracy: 5, speed: 2, timestamp: base },
      // Poor accuracy spike should be ignored
      { latitude: 12.9999, longitude: 77.6999, altitude: 900, accuracy: 120, speed: 2, timestamp: base + 2000 },
      // Valid step (~111m in 40s ~ 2.78 m/s)
      { latitude: 12.9726, longitude: 77.5946, altitude: 900, accuracy: 6, speed: 2.8, timestamp: base + 40000 },
    ];
    const dist = computeRouteDistanceMeters(points);
    expect(dist).toBeGreaterThan(105);
    expect(dist).toBeLessThan(120);
  });

  it('calculates pace sec/km', () => {
    expect(calculatePaceSecPerKm(5000, 1500)).toBe(300); // 5:00 /km
    expect(calculatePaceSecPerKm(5, 10)).toBeNull();
  });
});

describe('Calories & step estimation', () => {
  it('estimates MET calories proportionally to weight and duration', () => {
    expect(estimateCaloriesFromMET(6, 70, 3600)).toBe(420);
    expect(estimateCaloriesFromMET(6, 70, 0)).toBe(0);
  });

  it('estimates steps, distance, and calories consistently', () => {
    expect(estimateCaloriesFromSteps(10000, 70)).toBeGreaterThan(300);
    const dist = estimateDistanceMetersFromSteps(1000, 170);
    expect(dist).toBeGreaterThan(600);
    expect(estimateStepsFromDistanceMeters(1000, 170, 'walk')).toBeGreaterThan(1000);
  });
});

describe('Workout volume & personal records', () => {
  const sampleSession: WorkoutSession = {
    id: 'ws_1',
    clientId: 'ws_1',
    userId: 'u1',
    routineId: null,
    name: 'Push Day',
    startedAt: '2026-12-27T08:00:00Z',
    completedAt: '2026-12-27T08:45:00Z',
    durationSec: 2700,
    totalVolumeKg: 0,
    totalSets: 2,
    completedSets: 2,
    estimatedCalories: 280,
    caloriesSource: 'estimated',
    notes: '',
    sets: [
      {
        id: 's1',
        exerciseId: 'ex_bench_press',
        exerciseName: 'Barbell Bench Press',
        muscleGroup: 'Chest',
        setNumber: 1,
        reps: 10,
        weightKg: 60,
        durationSec: 0,
        restSec: 90,
        completed: true,
        isPersonalRecord: false,
        completedAt: '2026-12-27T08:10:00Z',
      },
      {
        id: 's2',
        exerciseId: 'ex_bench_press',
        exerciseName: 'Barbell Bench Press',
        muscleGroup: 'Chest',
        setNumber: 2,
        reps: 8,
        weightKg: 70,
        durationSec: 0,
        restSec: 90,
        completed: true,
        isPersonalRecord: false,
        completedAt: '2026-12-27T08:15:00Z',
      },
    ],
  };

  it('calculates total lifted volume', () => {
    expect(calculateWorkoutVolumeKg(sampleSession)).toBe(1160);
  });

  it('detects new personal records against history', () => {
    const existing: PersonalRecord[] = [
      {
        id: 'pr1',
        userId: 'u1',
        exerciseId: 'ex_bench_press',
        exerciseName: 'Barbell Bench Press',
        recordType: 'max_weight',
        value: 65,
        unit: 'kg',
        achievedAt: '2026-12-01T00:00:00Z',
        sessionId: 'old',
      },
    ];
    const res = evaluatePersonalRecords('u1', sampleSession, existing);
    expect(res.newPrCount).toBeGreaterThanOrEqual(1);
    expect(res.flaggedSetIds.has('s2')).toBe(true);
    const maxWeight = res.updatedRecords.find((r) => r.recordType === 'max_weight');
    expect(maxWeight?.value).toBe(70);
  });
});

describe('Streaks and period series', () => {
  it('computes consecutive workout streaks correctly', () => {
    const now = new Date('2026-12-28T10:00:00');
    const makeSession = (offsetDays: number): WorkoutSession => {
      const d = new Date(now);
      d.setDate(d.getDate() - offsetDays);
      return {
        id: `s_${offsetDays}`,
        clientId: `s_${offsetDays}`,
        userId: 'u1',
        routineId: null,
        name: 'W',
        startedAt: d.toISOString(),
        completedAt: d.toISOString(),
        durationSec: 1800,
        totalVolumeKg: 0,
        totalSets: 1,
        completedSets: 1,
        estimatedCalories: 200,
        caloriesSource: 'estimated',
        notes: '',
        sets: [],
      };
    };
    expect(calculateWorkoutStreak([makeSession(0), makeSession(1), makeSession(2)], [], now)).toBe(3);
    expect(calculateWorkoutStreak([makeSession(1), makeSession(2)], [], now)).toBe(2);
    expect(calculateWorkoutStreak([], [], now)).toBe(0);
  });

  it('builds 7-day weekly and 4-bucket monthly series', () => {
    const now = new Date('2026-12-28T10:00:00');
    const todayKey = toLocalDateKey(now);
    const dailyMap = {
      [todayKey]: {
        date: todayKey,
        steps: 6500,
        walkingDistanceM: 4800,
        runningDistanceM: 0,
        activeDurationSec: 2400,
        estimatedCalories: 260,
        stepsSource: 'measured' as const,
        distanceSource: 'estimated' as const,
        caloriesSource: 'estimated' as const,
        updatedAt: now.toISOString(),
      },
    };
    const weekly = buildWeeklySeries(dailyMap, [], [], now);
    expect(weekly).toHaveLength(7);
    expect(weekly[6].steps).toBe(6500);

    const monthly = buildMonthlySeries(dailyMap, [], [], now);
    expect(monthly).toHaveLength(4);
    expect(monthly[3].steps).toBe(6500);
  });

  it('clamps progress ratios cleanly between 0 and 1', () => {
    expect(clampProgress(4000, 8000)).toBe(0.5);
    expect(clampProgress(12000, 8000)).toBe(1);
    expect(clampProgress(-5, 8000)).toBe(0);
    expect(clampProgress(100, 0)).toBe(0);
  });
});

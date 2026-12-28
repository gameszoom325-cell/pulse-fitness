import { describe, expect, it } from 'vitest';
import type { GpsPoint, WorkoutSession } from '../src/types/database';
import type { BuddyStreak } from '../src/types/phase2';
import {
  applyBuddyCheckIn,
  buildMissions,
  buildMonthlyWrapped,
  calculateEarnedXp,
  canAddGroupMember,
  computeLeagueTier,
  computeLevelInfo,
  computePetMood,
  evaluateStoryProgress,
  evaluateUnlockedBadges,
  extractTerritoryCellsFromPoints,
  generateDailyMysteryReward,
  MAX_GROUP_MEMBERS,
  validateGpsAntiCheat,
} from '../src/utils/gamification';

describe('Phase 2 XP, Levels, Badges & Missions', () => {
  const sampleWorkout: WorkoutSession = {
    id: 'w1',
    clientId: 'w1',
    userId: 'u1',
    routineId: null,
    name: 'Strength Day',
    startedAt: '2026-12-27T08:00:00Z',
    completedAt: '2026-12-27T08:40:00Z',
    durationSec: 2400,
    totalVolumeKg: 1000,
    totalSets: 5,
    completedSets: 5,
    estimatedCalories: 260,
    caloriesSource: 'estimated',
    notes: '',
    sets: [
      {
        id: 's1',
        exerciseId: 'ex_squat',
        exerciseName: 'Barbell Back Squat',
        muscleGroup: 'Legs',
        setNumber: 1,
        reps: 8,
        weightKg: 80,
        durationSec: 0,
        restSec: 90,
        completed: true,
        isPersonalRecord: true,
        completedAt: '2026-12-27T08:15:00Z',
      },
    ],
  };

  it('awards XP only for real activities and computes levels', () => {
    const xp = calculateEarnedXp({
      sessions: [sampleWorkout],
      gpsActivities: [],
      dailyActivities: {
        '2026-12-27': {
          date: '2026-12-27',
          steps: 10000,
          walkingDistanceM: 7000,
          runningDistanceM: 0,
          activeDurationSec: 3600,
          estimatedCalories: 400,
          stepsSource: 'measured',
          distanceSource: 'gps',
          caloriesSource: 'estimated',
          updatedAt: '2026-12-27T20:00:00Z',
        },
      },
      personalRecords: [
        {
          id: 'pr1',
          userId: 'u1',
          exerciseId: 'ex_squat',
          exerciseName: 'Barbell Back Squat',
          recordType: 'max_weight',
          value: 80,
          unit: 'kg',
          achievedAt: '2026-12-27T08:15:00Z',
          sessionId: 'w1',
        },
      ],
    });
    expect(xp).toBeGreaterThan(300);
    const info = computeLevelInfo(xp);
    expect(info.level).toBeGreaterThanOrEqual(2);
    expect(info.progress).toBeGreaterThanOrEqual(0);
    expect(info.progress).toBeLessThanOrEqual(1);
  });

  it('unlocks badges based on real milestones', () => {
    const badges = evaluateUnlockedBadges({
      sessions: [sampleWorkout],
      gpsActivities: [],
      dailyActivities: {
        '2026-12-27': {
          date: '2026-12-27',
          steps: 10500,
          walkingDistanceM: 7500,
          runningDistanceM: 0,
          activeDurationSec: 3600,
          estimatedCalories: 420,
          stepsSource: 'measured',
          distanceSource: 'gps',
          caloriesSource: 'estimated',
          updatedAt: '2026-12-27T20:00:00Z',
        },
      },
      personalRecords: [
        {
          id: 'pr1',
          userId: 'u1',
          exerciseId: 'ex_squat',
          exerciseName: 'Barbell Back Squat',
          recordType: 'max_weight',
          value: 80,
          unit: 'kg',
          achievedAt: '2026-12-27T08:15:00Z',
          sessionId: 'w1',
        },
      ],
      streak: 7,
      groupCount: 1,
      territoryCount: 2,
    });
    expect(badges).toContain('badge_first_workout');
    expect(badges).toContain('badge_10k_steps');
    expect(badges).toContain('badge_streak_7');
    expect(badges).toContain('badge_group_founder');
    expect(badges).toContain('badge_territory_scout');
  });

  it('tracks daily, weekly, and monthly mission completion', () => {
    const missions = buildMissions({
      todaySteps: 6500,
      weeklyDistanceKm: 12,
      weeklyWorkouts: 2,
      monthlyWorkouts: 12,
    });
    expect(missions.find((m) => m.id === 'm_daily_steps')?.completed).toBe(true);
    expect(missions.find((m) => m.id === 'm_weekly_km')?.completed).toBe(true);
    expect(missions.find((m) => m.id === 'm_weekly_workouts')?.completed).toBe(false);
    expect(missions.find((m) => m.id === 'm_monthly_consistency')?.completed).toBe(true);
  });
});

describe('Group limit, Leagues, Buddy Streaks, Pet & Daily Reward', () => {
  it('strictly enforces the 12-member group cap including creator', () => {
    expect(MAX_GROUP_MEMBERS).toBe(12);
    expect(canAddGroupMember(11)).toBe(true);
    expect(canAddGroupMember(12)).toBe(false);
    expect(canAddGroupMember(13)).toBe(false);
  });

  it('assigns Bronze through Diamond weekly league tiers accurately', () => {
    expect(computeLeagueTier(0)).toBe('bronze');
    expect(computeLeagueTier(350)).toBe('silver');
    expect(computeLeagueTier(800)).toBe('gold');
    expect(computeLeagueTier(1500)).toBe('platinum');
    expect(computeLeagueTier(2400)).toBe('diamond');
  });

  it('computes gentle, non-punitive pet moods', () => {
    expect(computePetMood(8000, 1, 14)).toBe('energized');
    expect(computePetMood(2000, 0, 14)).toBe('happy');
    expect(computePetMood(200, 0, 14)).toBe('resting');
    expect(computePetMood(8000, 1, 23)).toBe('sleeping');
  });

  it('generates deterministic free daily mystery rewards', () => {
    const r1 = generateDailyMysteryReward('2026-12-27');
    const r2 = generateDailyMysteryReward('2026-12-27');
    expect(r1).toEqual(r2);
    expect(r1.title.length).toBeGreaterThan(2);
  });

  it('updates buddy streaks cleanly on check-in without double counting', () => {
    const initial: BuddyStreak = {
      id: 'b1',
      friendId: 'f1',
      friendName: 'Sam',
      goalLabel: 'Move daily',
      dailyTargetSteps: 6000,
      streakDays: 3,
      myCheckedInToday: false,
      friendCheckedInToday: true,
      restDayFriendly: true,
      historyDates: ['2026-12-25', '2026-12-26'],
    };
    const once = applyBuddyCheckIn(initial, '2026-12-27');
    expect(once.streakDays).toBe(4);
    const twice = applyBuddyCheckIn(once, '2026-12-27');
    expect(twice.streakDays).toBe(4);
  });
});

describe('Territory anti-cheat, Story Mode & Monthly Wrapped', () => {
  it('validates real GPS routes and rejects teleportation spikes', () => {
    const base = 1700000000000;
    const legit: GpsPoint[] = [
      { latitude: 12.9716, longitude: 77.5946, altitude: null, accuracy: 5, speed: 2.5, timestamp: base },
      { latitude: 12.9726, longitude: 77.5946, altitude: null, accuracy: 5, speed: 2.5, timestamp: base + 45000 },
    ];
    expect(validateGpsAntiCheat(legit).valid).toBe(true);
    const cells = extractTerritoryCellsFromPoints({
      points: legit,
      ownerId: 'u1',
      ownerName: 'Alex',
      groupId: null,
    });
    expect(cells.verified).toBe(true);
    expect(cells.cells.length).toBeGreaterThanOrEqual(2);

    const cheat: GpsPoint[] = [
      { latitude: 12.9716, longitude: 77.5946, altitude: null, accuracy: 5, speed: 2, timestamp: base },
      { latitude: 13.5, longitude: 78.5, altitude: null, accuracy: 5, speed: 2, timestamp: base + 5000 },
    ];
    expect(validateGpsAntiCheat(cheat).valid).toBe(false);
  });

  it('unlocks Zombie Escape story chapters from real recorded km', () => {
    expect(evaluateStoryProgress(0.5).unlockedMissions).toHaveLength(0);
    expect(evaluateStoryProgress(3.2).unlockedMissions).toHaveLength(2);
    expect(evaluateStoryProgress(20).unlockedMissions).toHaveLength(5);
  });

  it('aggregates Monthly Wrapped recap metrics', () => {
    const wrapped = buildMonthlyWrapped({
      sessions: [],
      gpsActivities: [],
      dailyActivities: {
        '2026-12-27': {
          date: '2026-12-27',
          steps: 9000,
          walkingDistanceM: 6500,
          runningDistanceM: 0,
          activeDurationSec: 3600,
          estimatedCalories: 350,
          stepsSource: 'measured',
          distanceSource: 'gps',
          caloriesSource: 'estimated',
          updatedAt: '2026-12-27T12:00:00Z',
        },
      },
      personalRecords: [],
      xpEarned: 420,
      unlockedBadgesCount: 3,
      groupAchievementsCount: 1,
      now: new Date('2026-12-27T12:00:00'),
    });
    expect(wrapped.totalSteps).toBe(9000);
    expect(wrapped.totalDistanceKm).toBe(6.5);
    expect(wrapped.xpEarned).toBe(420);
  });
});

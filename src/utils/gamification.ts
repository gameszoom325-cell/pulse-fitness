import { BADGE_CATALOG, LEAGUE_META, LEAGUE_ORDER, ZOMBIE_ESCAPE_MISSIONS } from '../data/phase2Catalog';
import type { DailyActivity, GpsActivity, GpsPoint, PersonalRecord, WorkoutSession } from '../types/database';
import type {
  BuddyStreak,
  DailyMysteryReward,
  LeagueTier,
  MissionProgress,
  MonthlyWrappedData,
  PetMood,
  StoryMission,
  TerritoryCell,
} from '../types/phase2';
import { toLocalDateKey } from './calculations';

export const MAX_GROUP_MEMBERS = 12;

/**
 * Computes XP exclusively from real recorded workouts, GPS activities, steps, and PRs.
 * Never awards XP simply for opening the app.
 */
export function calculateEarnedXp(params: {
  sessions: WorkoutSession[];
  gpsActivities: GpsActivity[];
  dailyActivities: Record<string, DailyActivity>;
  personalRecords: PersonalRecord[];
  bonusXp?: number;
}): number {
  const workoutXp = params.sessions.reduce(
    (sum, s) => sum + 40 + s.completedSets * 8 + Math.min(80, Math.round(s.durationSec / 60)),
    0
  );
  const gpsXp = params.gpsActivities.reduce(
    (sum, g) => sum + Math.round((g.distanceM / 1000) * 50) + Math.min(60, Math.round(g.durationSec / 60)),
    0
  );
  const totalSteps = Object.values(params.dailyActivities).reduce((sum, d) => sum + d.steps, 0);
  const stepXp = Math.floor(totalSteps / 1000) * 15;
  const prXp = params.personalRecords.length * 60;
  return Math.max(0, workoutXp + gpsXp + stepXp + prXp + (params.bonusXp ?? 0));
}

export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(150 * Math.pow(level - 1, 1.45));
}

export function computeLevelInfo(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
} {
  let level = 1;
  while (xpRequiredForLevel(level + 1) <= totalXp && level < 100) {
    level += 1;
  }
  const base = xpRequiredForLevel(level);
  const next = xpRequiredForLevel(level + 1);
  const span = Math.max(1, next - base);
  return {
    level,
    currentLevelXp: totalXp - base,
    nextLevelXp: span,
    progress: Math.min(1, Math.max(0, (totalXp - base) / span)),
  };
}

export function evaluateUnlockedBadges(params: {
  sessions: WorkoutSession[];
  gpsActivities: GpsActivity[];
  dailyActivities: Record<string, DailyActivity>;
  personalRecords: PersonalRecord[];
  streak: number;
  groupCount: number;
  territoryCount: number;
  extraUnlockedIds?: string[];
}): string[] {
  const unlocked = new Set<string>(params.extraUnlockedIds ?? []);
  const totalKm = params.gpsActivities.reduce((sum, g) => sum + g.distanceM / 1000, 0);
  const maxDailySteps = Math.max(
    0,
    ...Object.values(params.dailyActivities).map((d) => d.steps)
  );

  if (params.sessions.length >= 1) unlocked.add('badge_first_workout');
  if (params.sessions.length >= 5) unlocked.add('badge_5_workouts');
  if (params.gpsActivities.length >= 1) unlocked.add('badge_first_run');
  if (maxDailySteps >= 10000) unlocked.add('badge_10k_steps');
  if (params.streak >= 7) unlocked.add('badge_streak_7');
  if (params.personalRecords.length >= 1) unlocked.add('badge_pr_hunter');
  if (params.groupCount >= 1) unlocked.add('badge_group_founder');
  if (totalKm >= 1) unlocked.add('badge_story_ch1');
  if (totalKm >= 5) unlocked.add('badge_story_ch3');
  if (params.territoryCount >= 1) unlocked.add('badge_territory_scout');

  return BADGE_CATALOG.filter((b) => unlocked.has(b.id)).map((b) => b.id);
}

export function buildMissions(params: {
  todaySteps: number;
  weeklyDistanceKm: number;
  weeklyWorkouts: number;
  monthlyWorkouts: number;
}): MissionProgress[] {
  return [
    {
      id: 'm_daily_steps',
      title: 'Reach 6,000 steps today',
      cadence: 'daily',
      target: 6000,
      current: params.todaySteps,
      xpReward: 75,
      completed: params.todaySteps >= 6000,
    },
    {
      id: 'm_weekly_km',
      title: 'Log 10 km outdoors this week',
      cadence: 'weekly',
      target: 10,
      current: Math.round(params.weeklyDistanceKm * 10) / 10,
      xpReward: 200,
      completed: params.weeklyDistanceKm >= 10,
    },
    {
      id: 'm_weekly_workouts',
      title: 'Complete 3 workouts this week',
      cadence: 'weekly',
      target: 3,
      current: params.weeklyWorkouts,
      xpReward: 180,
      completed: params.weeklyWorkouts >= 3,
    },
    {
      id: 'm_monthly_consistency',
      title: 'Complete 12 sessions this month',
      cadence: 'monthly',
      target: 12,
      current: params.monthlyWorkouts,
      xpReward: 450,
      completed: params.monthlyWorkouts >= 12,
    },
  ];
}

/**
 * Calm, positive pet mood calculation — encourages consistency without guilt or punishment.
 */
export function computePetMood(todaySteps: number, sessionsToday: number, hourOfDay = new Date().getHours()): PetMood {
  if (hourOfDay >= 22 || hourOfDay < 6) return 'sleeping';
  if (sessionsToday > 0 || todaySteps >= 6000) return 'energized';
  if (todaySteps >= 1500) return 'happy';
  return 'resting';
}

export function computeLeagueTier(weeklyXp: number): LeagueTier {
  let tier: LeagueTier = 'bronze';
  for (const candidate of LEAGUE_ORDER) {
    if (weeklyXp >= LEAGUE_META[candidate].minWeeklyXp) {
      tier = candidate;
    }
  }
  return tier;
}

/**
 * Deterministic, free, non-gambling daily mystery reward based on date key.
 */
export function generateDailyMysteryReward(dateKey: string = toLocalDateKey()): DailyMysteryReward {
  const hash = dateKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rotation: Omit<DailyMysteryReward, 'id' | 'dateKey'>[] = [
    { kind: 'xp', title: 'Daily Momentum Boost', description: '+50 bonus XP toward your next level.', xpAmount: 50 },
    { kind: 'xp', title: 'Consistency Spark', description: '+75 bonus XP for checking in after activity.', xpAmount: 75 },
    { kind: 'pet_item', title: 'Trail Bandana', description: 'Unlocked a cozy Trail Bandana for your companion!', itemId: 'bandana' },
    { kind: 'xp', title: 'Recovery Bonus', description: 'Rest matters too! +40 bonus XP.', xpAmount: 40 },
    { kind: 'avatar_item', title: 'Runner Headband', description: 'Unlocked the Runner Headband for your avatar!', itemId: 'headband' },
  ];
  const pick = rotation[hash % rotation.length];
  return {
    id: `reward_${dateKey}`,
    dateKey,
    ...pick,
  };
}

/**
 * Anti-cheat check for GPS routes and territory capture.
 * Uses coarse ~110m x 110m grid cells (0.001 deg) for privacy and fairness.
 */
export function validateGpsAntiCheat(points: GpsPoint[]): { valid: boolean; reason?: string } {
  if (points.length < 2) return { valid: false, reason: 'Need at least 2 GPS points.' };
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const dtSec = (curr.timestamp - prev.timestamp) / 1000;
    if (dtSec <= 0) continue;
    const dLat = (curr.latitude - prev.latitude) * 111000;
    const dLng = (curr.longitude - prev.longitude) * 111000 * Math.cos((curr.latitude * Math.PI) / 180);
    const dist = Math.hypot(dLat, dLng);
    const speedMs = dist / dtSec;
    if (speedMs > 15) {
      return {
        valid: false,
        reason: 'Route flagged by anti-cheat (speed exceeds running/walking threshold).',
      };
    }
  }
  return { valid: true };
}

export function extractTerritoryCellsFromPoints(params: {
  points: GpsPoint[];
  ownerId: string;
  ownerName: string;
  groupId: string | null;
}): { cells: TerritoryCell[]; verified: boolean; warning?: string } {
  const check = validateGpsAntiCheat(params.points);
  if (!check.valid) {
    return { cells: [], verified: false, warning: check.reason };
  }

  const seen = new Map<string, TerritoryCell>();
  const now = new Date().toISOString();

  for (const pt of params.points) {
    if (pt.accuracy !== null && pt.accuracy > 45) continue;
    // Coarse ~110m grid cell hides exact home address while keeping territory play fair.
    const latCell = Math.round(pt.latitude * 1000) / 1000;
    const lngCell = Math.round(pt.longitude * 1000) / 1000;
    const cellId = `${latCell.toFixed(3)}_${lngCell.toFixed(3)}`;
    if (!seen.has(cellId)) {
      seen.set(cellId, {
        cellId,
        ownerId: params.ownerId,
        ownerName: params.ownerName,
        groupId: params.groupId,
        centerLat: latCell,
        centerLng: lngCell,
        areaSqm: 12100,
        capturedAt: now,
        verified: true,
      });
    }
  }

  return { cells: Array.from(seen.values()), verified: true };
}

export function evaluateStoryProgress(totalRecordedKm: number): {
  totalKm: number;
  unlockedMissions: StoryMission[];
  nextMission: StoryMission | null;
  progressToNext: number;
} {
  const unlockedMissions = ZOMBIE_ESCAPE_MISSIONS.filter((m) => totalRecordedKm >= m.requiredKm);
  const nextMission = ZOMBIE_ESCAPE_MISSIONS.find((m) => totalRecordedKm < m.requiredKm) ?? null;
  const prevKm = unlockedMissions[unlockedMissions.length - 1]?.requiredKm ?? 0;
  const progressToNext = nextMission
    ? Math.min(1, Math.max(0, (totalRecordedKm - prevKm) / Math.max(0.1, nextMission.requiredKm - prevKm)))
    : 1;

  return {
    totalKm: Math.round(totalRecordedKm * 100) / 100,
    unlockedMissions,
    nextMission,
    progressToNext,
  };
}

/**
 * Checks whether a new member can join a group (strictly <= 12 members including creator).
 */
export function canAddGroupMember(currentMemberCount: number): boolean {
  return currentMemberCount < MAX_GROUP_MEMBERS;
}

/**
 * Friendly buddy check-in updater — rest days never reset a streak harshly.
 */
export function applyBuddyCheckIn(streak: BuddyStreak, todayKey: string = toLocalDateKey()): BuddyStreak {
  if (streak.myCheckedInToday) return streak;
  const history = Array.from(new Set([...streak.historyDates, todayKey]));
  return {
    ...streak,
    myCheckedInToday: true,
    streakDays: streak.streakDays + 1,
    historyDates: history,
  };
}

export function buildMonthlyWrapped(params: {
  sessions: WorkoutSession[];
  gpsActivities: GpsActivity[];
  dailyActivities: Record<string, DailyActivity>;
  personalRecords: PersonalRecord[];
  xpEarned: number;
  unlockedBadgesCount: number;
  groupAchievementsCount: number;
  now?: Date;
}): MonthlyWrappedData {
  const now = params.now ?? new Date();
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthLabel = now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const monthSessions = params.sessions.filter((s) =>
    (s.completedAt ?? s.startedAt).startsWith(monthPrefix)
  );
  const monthGps = params.gpsActivities.filter((g) => g.startedAt.startsWith(monthPrefix));
  const monthDaily = Object.values(params.dailyActivities).filter((d) =>
    d.date.startsWith(monthPrefix)
  );

  const totalSteps = monthDaily.reduce((sum, d) => sum + d.steps, 0);
  const gpsKm = monthGps.reduce((sum, g) => sum + g.distanceM / 1000, 0);
  const dailyKm = monthDaily.reduce(
    (sum, d) => sum + (d.walkingDistanceM + d.runningDistanceM) / 1000,
    0
  );

  const mostActive = monthDaily.sort((a, b) => b.steps - a.steps)[0];
  const exerciseCounts = new Map<string, number>();
  for (const s of monthSessions) {
    for (const set of s.sets) {
      if (set.completed) {
        exerciseCounts.set(set.exerciseName, (exerciseCounts.get(set.exerciseName) ?? 0) + 1);
      }
    }
  }
  const favoriteExercise =
    Array.from(exerciseCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'None yet';

  return {
    monthLabel,
    totalWorkouts: monthSessions.length,
    totalSteps,
    totalDistanceKm: Math.round(Math.max(gpsKm, dailyKm) * 100) / 100,
    mostActiveDayLabel: mostActive
      ? `${mostActive.date} (${mostActive.steps.toLocaleString()} steps)`
      : 'No active days yet',
    favoriteExercise,
    personalRecordsCount: params.personalRecords.length,
    xpEarned: params.xpEarned,
    unlockedBadgesCount: params.unlockedBadgesCount,
    groupAchievementsCount: params.groupAchievementsCount,
  };
}

import type {
  DailyActivity,
  DistanceUnit,
  GpsActivity,
  GpsPoint,
  PersonalRecord,
  WeightUnit,
  WorkoutSession,
} from '../types/database';

const EARTH_RADIUS_M = 6371000;
const KG_TO_LB = 2.2046226218;
const KM_TO_MI = 0.6213711922;

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  const val = unit === 'lb' ? kg * KG_TO_LB : kg;
  return Math.round(val * 10) / 10;
}

export function displayToKg(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  const kg = unit === 'lb' ? value / KG_TO_LB : value;
  return Math.round(kg * 100) / 100;
}

export function metersToDisplayDistance(meters: number, unit: DistanceUnit): number {
  const km = Math.max(0, meters) / 1000;
  const val = unit === 'mi' ? km * KM_TO_MI : km;
  return Math.round(val * 100) / 100;
}

export function kmToDisplay(km: number, unit: DistanceUnit): number {
  const val = unit === 'mi' ? km * KM_TO_MI : km;
  return Math.round(val * 100) / 100;
}

/**
 * Haversine distance in meters between two geographic coordinates.
 */
export function haversineMeters(
  a: Pick<GpsPoint, 'latitude' | 'longitude'>,
  b: Pick<GpsPoint, 'latitude' | 'longitude'>
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Filters GPS jitter and computes total distance in meters for a sequence of points.
 */
export function computeRouteDistanceMeters(points: GpsPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  let prev = points[0];
  for (let i = 1; i < points.length; i += 1) {
    const curr = points[i];
    // Ignore poor-accuracy points (> 45m)
    if (curr.accuracy !== null && curr.accuracy > 45) continue;
    const d = haversineMeters(prev, curr);
    const dtSec = Math.max(0.5, (curr.timestamp - prev.timestamp) / 1000);
    const speedMs = d / dtSec;
    // Ignore micro-jitter (< 1.5m) and impossible jumps (> 15 m/s ~ 54 km/h for walk/run)
    if (d >= 1.5 && speedMs <= 15) {
      total += d;
      prev = curr;
    }
  }
  return Math.round(total * 10) / 10;
}

/**
 * Average pace in seconds per km (or null if distance is too small).
 */
export function calculatePaceSecPerKm(distanceMeters: number, durationSec: number): number | null {
  if (distanceMeters < 10 || durationSec <= 0) return null;
  const km = distanceMeters / 1000;
  return durationSec / km;
}

export function estimateCaloriesFromMET(
  met: number,
  weightKg: number | null,
  durationSec: number
): number {
  if (durationSec <= 0 || met <= 0) return 0;
  const w = weightKg && weightKg >= 20 ? weightKg : 70;
  const hours = durationSec / 3600;
  return Math.max(0, Math.round(met * w * hours));
}

export function estimateCaloriesFromSteps(steps: number, weightKg: number | null): number {
  if (steps <= 0) return 0;
  const w = weightKg && weightKg >= 20 ? weightKg : 70;
  // Approximate ~0.00057 kcal per step per kg body weight
  return Math.round(steps * w * 0.00057);
}

export function estimateDistanceMetersFromSteps(steps: number, heightCm: number | null): number {
  if (steps <= 0) return 0;
  const h = heightCm && heightCm >= 100 ? heightCm : 170;
  const strideM = (h * 0.415) / 100;
  return Math.round(steps * strideM);
}

export function estimateStepsFromDistanceMeters(
  distanceMeters: number,
  heightCm: number | null,
  activityType: 'walk' | 'run' | 'hike' = 'walk'
): number {
  if (distanceMeters <= 0) return 0;
  const h = heightCm && heightCm >= 100 ? heightCm : 170;
  const strideFactor = activityType === 'run' ? 0.65 : activityType === 'hike' ? 0.40 : 0.415;
  const strideM = (h * strideFactor) / 100;
  return Math.round(distanceMeters / strideM);
}

export function calculateWorkoutVolumeKg(session: Pick<WorkoutSession, 'sets'>): number {
  let volume = 0;
  for (const s of session.sets) {
    if (s.completed && s.reps > 0 && s.weightKg > 0) {
      volume += s.reps * s.weightKg;
    }
  }
  return Math.round(volume * 10) / 10;
}

/**
 * Evaluates a completed workout session against existing PRs and returns updated PRs and count of new records.
 */
export function evaluatePersonalRecords(
  userId: string,
  session: WorkoutSession,
  existing: PersonalRecord[]
): { updatedRecords: PersonalRecord[]; newPrCount: number; flaggedSetIds: Set<string> } {
  const map = new Map<string, PersonalRecord>();
  for (const rec of existing) {
    map.set(`${rec.exerciseId}::${rec.recordType}`, rec);
  }

  let newPrCount = 0;
  const flaggedSetIds = new Set<string>();
  const achievedAt = session.completedAt ?? new Date().toISOString();

  for (const set of session.sets) {
    if (!set.completed) continue;

    if (set.weightKg > 0) {
      const key = `${set.exerciseId}::max_weight`;
      const prev = map.get(key);
      if (!prev || set.weightKg > prev.value) {
        map.set(key, {
          id: prev?.id ?? `pr_${set.exerciseId}_max_weight`,
          userId,
          exerciseId: set.exerciseId,
          exerciseName: set.exerciseName,
          recordType: 'max_weight',
          value: set.weightKg,
          unit: 'kg',
          achievedAt,
          sessionId: session.clientId,
        });
        flaggedSetIds.add(set.id);
        newPrCount += 1;
      }
    }

    if (set.reps > 0 && set.weightKg === 0) {
      const key = `${set.exerciseId}::max_reps`;
      const prev = map.get(key);
      if (!prev || set.reps > prev.value) {
        map.set(key, {
          id: prev?.id ?? `pr_${set.exerciseId}_max_reps`,
          userId,
          exerciseId: set.exerciseId,
          exerciseName: set.exerciseName,
          recordType: 'max_reps',
          value: set.reps,
          unit: 'reps',
          achievedAt,
          sessionId: session.clientId,
        });
        flaggedSetIds.add(set.id);
        newPrCount += 1;
      }
    }

    const volume = set.reps * set.weightKg;
    if (volume > 0) {
      const key = `${set.exerciseId}::max_volume`;
      const prev = map.get(key);
      if (!prev || volume > prev.value) {
        map.set(key, {
          id: prev?.id ?? `pr_${set.exerciseId}_max_volume`,
          userId,
          exerciseId: set.exerciseId,
          exerciseName: set.exerciseName,
          recordType: 'max_volume',
          value: Math.round(volume * 10) / 10,
          unit: 'kg',
          achievedAt,
          sessionId: session.clientId,
        });
        if (!flaggedSetIds.has(set.id)) {
          flaggedSetIds.add(set.id);
          newPrCount += 1;
        }
      }
    }

    if (set.durationSec > 0 && set.reps === 0) {
      const key = `${set.exerciseId}::best_duration`;
      const prev = map.get(key);
      if (!prev || set.durationSec > prev.value) {
        map.set(key, {
          id: prev?.id ?? `pr_${set.exerciseId}_best_duration`,
          userId,
          exerciseId: set.exerciseId,
          exerciseName: set.exerciseName,
          recordType: 'best_duration',
          value: set.durationSec,
          unit: 'sec',
          achievedAt,
          sessionId: session.clientId,
        });
        flaggedSetIds.add(set.id);
        newPrCount += 1;
      }
    }
  }

  return {
    updatedRecords: Array.from(map.values()).sort(
      (a, b) => new Date(b.achievedAt).getTime() - new Date(a.achievedAt).getTime()
    ),
    newPrCount,
    flaggedSetIds,
  };
}

/**
 * Computes consecutive active workout/activity streak ending today (or yesterday if not logged yet today).
 */
export function calculateWorkoutStreak(
  sessions: WorkoutSession[],
  gpsActivities: GpsActivity[],
  now: Date = new Date()
): number {
  const activeDates = new Set<string>();
  for (const s of sessions) {
    if (s.completedAt) activeDates.add(toLocalDateKey(new Date(s.completedAt)));
  }
  for (const g of gpsActivities) {
    activeDates.add(toLocalDateKey(new Date(g.startedAt)));
  }
  if (activeDates.size === 0) return 0;

  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activeDates.has(toLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDates.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface AggregatedPeriodPoint {
  label: string;
  dateKey: string;
  steps: number;
  distanceM: number;
  durationSec: number;
  calories: number;
  workouts: number;
}

export function buildWeeklySeries(
  dailyMap: Record<string, DailyActivity>,
  sessions: WorkoutSession[],
  gpsActivities: GpsActivity[],
  now: Date = new Date()
): AggregatedPeriodPoint[] {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const points: AggregatedPeriodPoint[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = toLocalDateKey(d);
    const daily = dailyMap[key];
    const dayWorkouts = sessions.filter(
      (s) => s.completedAt && toLocalDateKey(new Date(s.completedAt)) === key
    );
    const dayGps = gpsActivities.filter((g) => toLocalDateKey(new Date(g.startedAt)) === key);

    const gpsDistance = dayGps.reduce((sum, g) => sum + g.distanceM, 0);
    const gpsDuration = dayGps.reduce((sum, g) => sum + g.durationSec, 0);
    const gpsCalories = dayGps.reduce((sum, g) => sum + g.estimatedCalories, 0);
    const workoutDuration = dayWorkouts.reduce((sum, s) => sum + s.durationSec, 0);
    const workoutCalories = dayWorkouts.reduce((sum, s) => sum + s.estimatedCalories, 0);

    points.push({
      label: dayNames[d.getDay()],
      dateKey: key,
      steps: daily?.steps ?? dayGps.reduce((sum, g) => sum + g.steps, 0),
      distanceM: Math.max(
        (daily?.walkingDistanceM ?? 0) + (daily?.runningDistanceM ?? 0),
        gpsDistance
      ),
      durationSec: Math.max(daily?.activeDurationSec ?? 0, gpsDuration + workoutDuration),
      calories: Math.max(daily?.estimatedCalories ?? 0, gpsCalories + workoutCalories),
      workouts: dayWorkouts.length,
    });
  }
  return points;
}

export function buildMonthlySeries(
  dailyMap: Record<string, DailyActivity>,
  sessions: WorkoutSession[],
  gpsActivities: GpsActivity[],
  now: Date = new Date()
): AggregatedPeriodPoint[] {
  // 4 weekly buckets covering the last 28 days
  const buckets: AggregatedPeriodPoint[] = [];
  for (let weekIdx = 3; weekIdx >= 0; weekIdx -= 1) {
    let steps = 0;
    let distanceM = 0;
    let durationSec = 0;
    let calories = 0;
    let workouts = 0;
    const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekIdx * 7);
    const startDate = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - 6);

    for (let day = 0; day < 7; day += 1) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + day);
      const key = toLocalDateKey(d);
      const daily = dailyMap[key];
      const dayWorkouts = sessions.filter(
        (s) => s.completedAt && toLocalDateKey(new Date(s.completedAt)) === key
      );
      const dayGps = gpsActivities.filter((g) => toLocalDateKey(new Date(g.startedAt)) === key);
      const gpsDistance = dayGps.reduce((sum, g) => sum + g.distanceM, 0);
      const gpsDuration = dayGps.reduce((sum, g) => sum + g.durationSec, 0);
      const gpsCalories = dayGps.reduce((sum, g) => sum + g.estimatedCalories, 0);
      const workoutDuration = dayWorkouts.reduce((sum, s) => sum + s.durationSec, 0);
      const workoutCalories = dayWorkouts.reduce((sum, s) => sum + s.estimatedCalories, 0);

      steps += daily?.steps ?? dayGps.reduce((sum, g) => sum + g.steps, 0);
      distanceM += Math.max(
        (daily?.walkingDistanceM ?? 0) + (daily?.runningDistanceM ?? 0),
        gpsDistance
      );
      durationSec += Math.max(daily?.activeDurationSec ?? 0, gpsDuration + workoutDuration);
      calories += Math.max(daily?.estimatedCalories ?? 0, gpsCalories + workoutCalories);
      workouts += dayWorkouts.length;
    }

    buckets.push({
      label: `W${4 - weekIdx}`,
      dateKey: `${toLocalDateKey(startDate)}_${toLocalDateKey(endDate)}`,
      steps,
      distanceM,
      durationSec,
      calories,
      workouts,
    });
  }
  return buckets;
}

export function clampProgress(value: number, goal: number): number {
  if (goal <= 0 || !Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value / goal));
}

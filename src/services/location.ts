import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { GPS_BACKGROUND_TASK } from '../config/constants';
import type { GpsPoint } from '../types/database';

type LocationListener = (points: GpsPoint[]) => void;

const listeners = new Set<LocationListener>();
let backgroundPointsBuffer: GpsPoint[] = [];

function toGpsPoint(loc: Location.LocationObject): GpsPoint {
  return {
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
    altitude: loc.coords.altitude ?? null,
    accuracy: loc.coords.accuracy ?? null,
    speed: loc.coords.speed ?? null,
    timestamp: loc.timestamp || Date.now(),
  };
}

// Register background task once on native platforms so tracking persists when screen is locked.
if (Platform.OS !== 'web') {
  try {
    if (!TaskManager.isTaskDefined(GPS_BACKGROUND_TASK)) {
      TaskManager.defineTask(GPS_BACKGROUND_TASK, async ({ data, error }) => {
        if (error) return;
        const payload = data as { locations?: Location.LocationObject[] } | undefined;
        if (!payload?.locations?.length) return;
        const incoming = payload.locations.map(toGpsPoint);
        backgroundPointsBuffer.push(...incoming);
        listeners.forEach((cb) => cb(incoming));
      });
    }
  } catch {
    // TaskManager may be unavailable in limited environments
  }
}

export function subscribeBackgroundLocation(listener: LocationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function drainBackgroundLocationBuffer(): GpsPoint[] {
  const copy = [...backgroundPointsBuffer];
  backgroundPointsBuffer = [];
  return copy;
}

export interface GpsPermissionResult {
  foreground: boolean;
  background: boolean;
  message: string;
}

export async function requestGpsPermissions(): Promise<GpsPermissionResult> {
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      return {
        foreground: false,
        background: false,
        message: 'Location permission is required for GPS walk and run tracking.',
      };
    }

    if (Platform.OS === 'web') {
      return {
        foreground: true,
        background: false,
        message: 'Foreground GPS granted. Background tracking requires Android or iOS.',
      };
    }

    const bg = await Location.requestBackgroundPermissionsAsync().catch(() => ({
      status: 'denied' as const,
    }));

    return {
      foreground: true,
      background: bg.status === 'granted',
      message:
        bg.status === 'granted'
          ? 'Foreground & background GPS permissions granted.'
          : 'Foreground GPS granted. Allow "All the time" location in Settings to track with the screen locked.',
    };
  } catch (err) {
    return {
      foreground: false,
      background: false,
      message: err instanceof Error ? err.message : 'Unable to request location permission.',
    };
  }
}

export async function startBackgroundGpsUpdates(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const started = await Location.hasStartedLocationUpdatesAsync(GPS_BACKGROUND_TASK).catch(
      () => false
    );
    if (started) return true;

    await Location.startLocationUpdatesAsync(GPS_BACKGROUND_TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      distanceInterval: 3,
      timeInterval: 2000,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'PULSE is tracking your activity',
        notificationBody: 'GPS walk/run recording is active in the background.',
        notificationColor: '#10B981',
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function stopBackgroundGpsUpdates(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const started = await Location.hasStartedLocationUpdatesAsync(GPS_BACKGROUND_TASK).catch(
      () => false
    );
    if (started) {
      await Location.stopLocationUpdatesAsync(GPS_BACKGROUND_TASK);
    }
  } catch {
    // Ignore stop errors
  }
}

export async function watchForegroundGps(
  onPoint: (point: GpsPoint) => void
): Promise<Location.LocationSubscription | null> {
  try {
    return await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        distanceInterval: 2,
        timeInterval: 2000,
      },
      (loc) => onPoint(toGpsPoint(loc))
    );
  } catch {
    return null;
  }
}

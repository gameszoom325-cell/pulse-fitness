import { Pedometer } from 'expo-sensors';
import { Platform } from 'react-native';

export interface PedometerAvailability {
  available: boolean;
  granted: boolean;
}

export async function checkPedometerAvailability(): Promise<PedometerAvailability> {
  if (Platform.OS === 'web') {
    return { available: false, granted: false };
  }
  try {
    const available = await Pedometer.isAvailableAsync();
    if (!available) return { available: false, granted: false };
    const perm = await Pedometer.getPermissionsAsync();
    return { available: true, granted: perm.granted };
  } catch {
    return { available: false, granted: false };
  }
}

export async function requestPedometerPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const res = await Pedometer.requestPermissionsAsync();
    return res.granted;
  } catch {
    return false;
  }
}

export async function readTodayPedometerSteps(): Promise<number | null> {
  if (Platform.OS === 'web') return null;
  try {
    const available = await Pedometer.isAvailableAsync();
    if (!available) return null;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    const res = await Pedometer.getStepCountAsync(start, end);
    return typeof res?.steps === 'number' ? res.steps : null;
  } catch {
    return null;
  }
}

export function watchLiveStepCount(onUpdate: (steps: number) => void): () => void {
  if (Platform.OS === 'web') {
    return () => undefined;
  }
  try {
    const sub = Pedometer.watchStepCount((result) => {
      if (typeof result?.steps === 'number') {
        onUpdate(result.steps);
      }
    });
    return () => sub.remove();
  } catch {
    return () => undefined;
  }
}

import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Platform, Vibration } from 'react-native';

export interface FeedbackOptions {
  haptics?: boolean;
  voice?: boolean;
  sound?: boolean;
}

export async function triggerLightHaptic(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Graceful fallback when haptics unavailable
  }
}

export async function triggerSuccessHaptic(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    Vibration.vibrate(120);
  }
}

export async function triggerRestCompleteCue(options: FeedbackOptions = {}): Promise<void> {
  const { haptics = true, voice = true, sound = true } = options;

  if (haptics && Platform.OS !== 'web') {
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Vibration.vibrate([0, 180, 100, 180]);
    } catch {
      // Ignore on unsupported devices
    }
  }

  if (voice && Platform.OS !== 'web') {
    try {
      Speech.stop();
      Speech.speak('Rest complete. Time for your next set.', {
        language: 'en-US',
        rate: 1.0,
        pitch: 1.0,
      });
    } catch {
      // Ignore when speech synthesis unavailable
    }
  } else if (sound && Platform.OS !== 'web') {
    try {
      Speech.speak('Go', { language: 'en-US', rate: 1.1 });
    } catch {
      // Ignore
    }
  }
}

export function speakCue(text: string, enabled = true): void {
  if (!enabled || Platform.OS === 'web') return;
  try {
    Speech.stop();
    Speech.speak(text, { language: 'en-US', rate: 1.0 });
  } catch {
    // Ignore
  }
}

export function stopVoiceCues(): void {
  if (Platform.OS === 'web') return;
  try {
    Speech.stop();
  } catch {
    // Ignore
  }
}

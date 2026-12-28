import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Reminder } from '../types/database';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function cancelScheduledNotifications(ids: string[]): Promise<void> {
  if (Platform.OS === 'web' || !ids.length) return;
  await Promise.all(
    ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined))
  );
}

/**
 * Schedules local weekly notifications for each selected day of the week.
 * Expo weekday uses 1=Sunday .. 7=Saturday while our domain model uses 0=Sunday .. 6=Saturday.
 */
export async function scheduleReminderNotifications(reminder: Reminder): Promise<string[]> {
  if (Platform.OS === 'web' || !reminder.enabled) return [];

  const granted = await requestNotificationPermission();
  if (!granted) return [];

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('pulse-reminders', {
      name: 'PULSE Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 200, 100, 200],
      lightColor: '#10B981',
    }).catch(() => undefined);
  }

  const ids: string[] = [];

  for (const day of reminder.daysOfWeek) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: reminder.title,
          body: reminder.body || 'Time to move with PULSE.',
          sound: true,
          data: { reminderId: reminder.id, type: reminder.type },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: day + 1,
          hour: reminder.hour,
          minute: reminder.minute,
          channelId: Platform.OS === 'android' ? 'pulse-reminders' : undefined,
        },
      });
      ids.push(id);
    } catch {
      // Skip unsupported trigger gracefully
    }
  }

  return ids;
}

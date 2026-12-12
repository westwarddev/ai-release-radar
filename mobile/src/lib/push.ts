// Push-Benachrichtigungen (Expo Push Service).
// Hinweis: In „Expo Go“ auf Android gibt es seit SDK 53 keine Push-Nachrichten mehr –
// dafür braucht es die installierte App (Development- bzw. Release-Build). expo-notifications
// wird deshalb erst geladen, wenn Push hier überhaupt möglich ist.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

export type PushUnavailableReason = 'web' | 'expo-go' | 'emulator' | 'denied' | 'no-project' | 'failed';

export const PUSH_REASON_TEXT: Record<PushUnavailableReason, string> = {
  web: 'Im Browser nicht verfügbar.',
  'expo-go': 'In der Vorschau-App „Expo Go“ nicht verfügbar – funktioniert in der installierten App.',
  emulator: 'Nur auf einem echten Handy verfügbar.',
  denied: 'Benachrichtigungen sind in den Android-Einstellungen blockiert.',
  'no-project': 'App ist noch nicht für Push eingerichtet (Expo-Projekt fehlt).',
  failed: 'Push-Anmeldung fehlgeschlagen. Bitte später erneut versuchen.',
};

export function isExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

/** Ob Push in dieser App-Umgebung grundsätzlich möglich ist (ohne Rückfrage beim Nutzer). */
export function pushSupportedHere(): PushUnavailableReason | null {
  if (Platform.OS === 'web') return 'web';
  if (isExpoGo() && Platform.OS === 'android') return 'expo-go';
  if (!Device.isDevice) return 'emulator';
  return null;
}

export async function getPushToken(): Promise<{ token: string } | { reason: PushUnavailableReason }> {
  const unsupported = pushSupportedHere();
  if (unsupported) return { reason: unsupported };

  const Notifications = await import('expo-notifications');
  try {
    if (Platform.OS === 'android') {
      // Muss vor der Token-Abfrage existieren (Android 13+ zeigt sonst keine Rückfrage).
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Neue Releases',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#3DDC97',
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let granted = existing.status === 'granted';
    if (!granted) granted = (await Notifications.requestPermissionsAsync()).status === 'granted';
    if (!granted) return { reason: 'denied' };

    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId
      ?? Constants.easConfig?.projectId;
    if (!projectId) return { reason: 'no-project' };

    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: data };
  } catch {
    return { reason: 'failed' };
  }
}

/** Zeigt Pushes auch bei geöffneter App an und öffnet beim Antippen das passende Release. */
export async function setupNotificationHandling(openRelease: (id: string) => void): Promise<() => void> {
  if (pushSupportedHere()) return () => {};
  const Notifications = await import('expo-notifications');

  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });

  const open = (response: { notification: { request: { content: { data?: Record<string, unknown> } } } } | null) => {
    const id = response?.notification.request.content.data?.releaseId;
    if (typeof id === 'string') openRelease(id);
  };

  const last = await Notifications.getLastNotificationResponseAsync();
  open(last);
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}

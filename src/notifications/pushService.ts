/**
 * src/notifications/pushService.ts
 * Firebase Cloud Messaging + Notifee Push Notification Service
 *
 * Handles:
 *  - Permission request (iOS)
 *  - Android notification channel creation
 *  - FCM token retrieval and backend registration
 *  - Local notification display (foreground + background via Notifee)
 *
 * Requirements:
 *   - Development build (NOT Expo Go)
 *   - google-services.json in project root (Android)
 *   - GoogleService-Info.plist in project root (iOS)
 *   - @react-native-firebase/app + @react-native-firebase/messaging installed
 *   - @notifee/react-native installed
 *
 * To install:
 *   npx expo install @react-native-firebase/app @react-native-firebase/messaging
 *   npx expo install @notifee/react-native
 *   npx expo prebuild --clean
 *   npx expo run:android
 */

import { Platform } from 'react-native';

const SERVER_URL = 'https://sip-splinter-velcro.ngrok-free.dev';

// ── Lazy imports (only available in dev builds, not Expo Go) ──────────────────
// We import lazily so the module can be loaded in Expo Go without crashing.
// In Expo Go, setupPushNotifications() will return null gracefully.

let _messaging: any = null;
let _notifee: any = null;

function getMessaging() {
  if (_messaging) return _messaging;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    _messaging = require('@react-native-firebase/messaging').default;
  } catch {
    // Not installed — Expo Go or bare workflow without Firebase
    _messaging = null;
  }
  return _messaging;
}

function getNotifee() {
  if (_notifee) return _notifee;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const n = require('@notifee/react-native');
    _notifee = n.default || n;
  } catch {
    _notifee = null;
  }
  return _notifee;
}

// ── Channel IDs ───────────────────────────────────────────────────────────────
export type PushChannelId = 'new-order' | 'status-update' | 'chat';

// ── Create Android Notification Channels ─────────────────────────────────────
async function createChannels() {
  const notifee = getNotifee();
  if (!notifee || Platform.OS !== 'android') return;

  // AndroidImportance and AndroidCategory are enums exported by @notifee/react-native
  const { AndroidImportance, AndroidCategory } = require('@notifee/react-native');

  await notifee.createChannel({
    id: 'new-order',
    name: 'New Orders',
    importance: AndroidImportance.HIGH,
    sound: 'chime',           // place chime.mp3 in android/app/src/main/res/raw/
    vibration: true,
    vibrationPattern: [300, 500, 300, 500],
  });

  await notifee.createChannel({
    id: 'status-update',
    name: 'Order Status Updates',
    importance: AndroidImportance.HIGH,
    sound: 'alert',           // place alert.mp3 in android/app/src/main/res/raw/
    vibration: true,
  });

  await notifee.createChannel({
    id: 'chat',
    name: 'Chat Messages',
    importance: AndroidImportance.HIGH,
    sound: 'default',
  });
}

// ── Save FCM token to backend ─────────────────────────────────────────────────
async function saveFcmTokenToBackend(fcmToken: string, userId: string, authToken?: string) {
  try {
    await fetch(`${SERVER_URL}/api/users/${userId}/fcm-token`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({ fcmToken }),
    });
    console.log('✅ FCM token saved to backend');
  } catch (err: any) {
    console.error('❌ Failed to save FCM token:', err.message);
  }
}

// ── Main Setup ────────────────────────────────────────────────────────────────
/**
 * Call once on app startup (inside the root component useEffect).
 * Returns the FCM token string, or null if not available.
 *
 * @param userId    - The logged-in user's MongoDB _id
 * @param authToken - The JWT token for the Authorization header
 */
export async function setupPushNotifications(
  userId?: string,
  authToken?: string,
): Promise<string | null> {
  const messaging = getMessaging();
  if (!messaging) {
    console.log('⚠️  @react-native-firebase/messaging not available (Expo Go or not installed).');
    return null;
  }

  try {
    // ── iOS Permission ────────────────────────────────────
    const authStatus = await messaging().requestPermission();
    const { AuthorizationStatus } = require('@react-native-firebase/messaging');
    const enabled =
      authStatus === AuthorizationStatus.AUTHORIZED ||
      authStatus === AuthorizationStatus.PROVISIONAL;

    if (!enabled) {
      console.log('Push notification permission denied');
      return null;
    }

    // ── Android Channels ──────────────────────────────────
    await createChannels();

    // ── FCM Token ─────────────────────────────────────────
    const fcmToken = await messaging().getToken();
    console.log('FCM Token:', fcmToken);

    if (userId && fcmToken) {
      await saveFcmTokenToBackend(fcmToken, userId, authToken);

      // Listen for token refresh
      messaging().onTokenRefresh(async (newToken: string) => {
        console.log('FCM Token refreshed:', newToken);
        await saveFcmTokenToBackend(newToken, userId, authToken);
      });
    }

    return fcmToken;
  } catch (err: any) {
    console.error('❌ Push setup error:', err.message);
    return null;
  }
}

// ── Display Local Notification ────────────────────────────────────────────────
/**
 * Displays a local notification using Notifee.
 * Called from both foreground (onMessage) and background (setBackgroundMessageHandler).
 */
export async function showLocalNotification({
  title,
  body,
  channelId,
  data,
}: {
  title: string;
  body: string;
  channelId: PushChannelId;
  data?: Record<string, string>;
}): Promise<void> {
  const notifee = getNotifee();
  if (!notifee) return;

  try {
    const isNewOrder = channelId === 'new-order';

    let androidConfig: any = {
      channelId,
      pressAction: { id: 'default' },
      sound: isNewOrder ? 'chime' : channelId === 'chat' ? 'default' : 'alert',
    };

    // AndroidCategory is only available in Android builds
    try {
      const { AndroidCategory } = require('@notifee/react-native');
      androidConfig.category = AndroidCategory.MESSAGE;
    } catch {
      // Ignore if not available
    }

    await notifee.displayNotification({
      title,
      body,
      android: androidConfig,
      ios: {
        sound: isNewOrder ? 'chime.wav' : channelId === 'chat' ? 'default' : 'alert.wav',
        critical: true,       // plays sound even in Do Not Disturb (iOS)
        criticalVolume: 1.0,
      },
      data,
    });
  } catch (err: any) {
    console.error('❌ Notifee display error:', err.message);
  }
}

// ── Background Handler Registration ──────────────────────────────────────────
/**
 * MUST be called outside any component — at module level in index.js or _layout.tsx.
 * Handles FCM messages when the app is KILLED.
 */
export function registerBackgroundMessageHandler(): void {
  const messaging = getMessaging();
  if (!messaging) return;

  messaging().setBackgroundMessageHandler(async (remoteMessage: any) => {
    const { title, body } = remoteMessage.notification ?? {};
    const channelId = (remoteMessage.data?.channelId as PushChannelId) ?? 'status-update';
    await showLocalNotification({
      title: title ?? 'Rif Delivery',
      body: body ?? '',
      channelId,
      data: remoteMessage.data,
    });
  });
}

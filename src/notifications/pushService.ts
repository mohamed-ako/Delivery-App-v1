/**
 * src/notifications/pushService.ts
 * Firebase Cloud Messaging + Notifee Push Notification Service
 *
 * Works on locked/killed Android and iOS devices — like Uber.
 * Uses lazy imports so the module loads safely in Expo Go (no crash).
 *
 * Requirements for full push delivery:
 *   - Development build (NOT Expo Go): npx expo run:android
 *   - google-services.json in project root (Android)
 *   - GoogleService-Info.plist in project root (iOS)
 *   - @react-native-firebase/app + @react-native-firebase/messaging
 *   - @notifee/react-native
 */

import { PermissionsAndroid, Platform } from 'react-native';

const SERVER_URL = 'https://sip-splinter-velcro.ngrok-free.dev';

// ── Lazy imports — safe in Expo Go ───────────────────────────────────────────
let _messaging: any = null;
let _notifee: any = null;

function getMessaging() {
  if (_messaging) return _messaging;
  try {
    _messaging = require('@react-native-firebase/messaging').default;
  } catch {
    _messaging = null;
  }
  return _messaging;
}

function getNotifee() {
  if (_notifee) return _notifee;
  try {
    const n = require('@notifee/react-native');
    _notifee = n.default || n;
  } catch {
    _notifee = null;
  }
  return _notifee;
}

export type PushChannelId = 'new-order' | 'status-update' | 'chat';

// ── Create Android notification channels ─────────────────────────────────────
async function createChannels() {
  const notifee = getNotifee();
  if (!notifee || Platform.OS !== 'android') return;

  try {
    const { AndroidImportance } = require('@notifee/react-native');

    await notifee.createChannel({
      id: 'new-order',
      name: 'New Orders',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
      vibrationPattern: [300, 500, 300, 500],
    });

    await notifee.createChannel({
      id: 'status-update',
      name: 'Order Status Updates',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
    });

    await notifee.createChannel({
      id: 'chat',
      name: 'Chat Messages',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
    });
  } catch (err: any) {
    console.error('Failed to create Notifee channels:', err.message);
  }
}

// ── Save FCM token to backend ─────────────────────────────────────────────────
async function saveFcmTokenToBackend(
  fcmToken: string,
  userId: string,
  authToken?: string,
) {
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

/**
 * Call once on app startup — creates channels, requests permissions,
 * gets the FCM token and saves it to the backend.
 *
 * Safe to call without userId (e.g. before login) — just creates channels.
 */
export async function setupPushNotifications(
  userId?: string,
  authToken?: string,
): Promise<string | null> {
  // Always create channels (no Firebase needed for this step)
  await createChannels();

  const messaging = getMessaging();
  if (!messaging) {
    console.log('⚠️  Firebase Messaging not available (Expo Go or not installed).');
    return null;
  }

  try {
    // ── Android 13+ POST_NOTIFICATIONS permission ──────
    if (Platform.OS === 'android') {
      try {
        await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS as any,
        );
      } catch {
        // API level < 33, no runtime permission needed
      }
    }

    // ── iOS permission ─────────────────────────────────
    if (Platform.OS === 'ios') {
      const authStatus = await messaging().requestPermission();
      const { AuthorizationStatus } = require('@react-native-firebase/messaging');
      const enabled =
        authStatus === AuthorizationStatus.AUTHORIZED ||
        authStatus === AuthorizationStatus.PROVISIONAL;
      if (!enabled) {
        console.log('Push notification permission denied on iOS');
        return null;
      }
    }

    // ── FCM token ──────────────────────────────────────
    const fcmToken: string = await messaging().getToken();
    console.log('FCM Token:', fcmToken);

    if (userId && fcmToken) {
      await saveFcmTokenToBackend(fcmToken, userId, authToken);

      messaging().onTokenRefresh(async (newToken: string) => {
        console.log('FCM Token refreshed');
        await saveFcmTokenToBackend(newToken, userId, authToken);
      });
    }

    return fcmToken;
  } catch (err: any) {
    console.error('❌ Push setup error:', err.message);
    return null;
  }
}

/**
 * Display a local notification using Notifee.
 * Works when app is foregrounded or backgrounded.
 * For killed-app delivery, the background handler calls this too.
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
    let androidConfig: any = {
      channelId,
      pressAction: { id: 'default' },
      showTimestamp: true,
    };

    try {
      const { AndroidImportance, AndroidCategory, AndroidVisibility } =
        require('@notifee/react-native');
      androidConfig = {
        ...androidConfig,
        importance: AndroidImportance.HIGH,
        category: AndroidCategory.MESSAGE,
        // PUBLIC = visible on lock screen with full content
        visibility: AndroidVisibility.PUBLIC,
        // fullScreenAction wakes the screen for heads-up display
        fullScreenAction: { id: 'default' },
      };
    } catch {
      // older Notifee version — skip
    }

    await notifee.displayNotification({
      title,
      body,
      android: androidConfig,
      ios: {
        sound: 'default',
        // critical: true plays sound even in Do Not Disturb (iOS)
        critical: true,
        criticalVolume: 1.0,
        foregroundPresentationOptions: {
          alert: true,
          sound: true,
          badge: true,
        },
      },
      data,
    });
  } catch (err: any) {
    console.error('❌ Notifee display error:', err.message);
  }
}

/**
 * Register the background / killed-app FCM message handler.
 * MUST be called at module level (outside any React component).
 */
export function registerBackgroundMessageHandler(): void {
  const messaging = getMessaging();
  if (!messaging) return;

  messaging().setBackgroundMessageHandler(async (remoteMessage: any) => {
    const { title, body } = remoteMessage.notification ?? {};
    const channelId =
      (remoteMessage.data?.channelId as PushChannelId) ?? 'status-update';
    await showLocalNotification({
      title: title ?? 'Rif Delivery',
      body: body ?? '',
      channelId,
      data: remoteMessage.data,
    });
  });
}

/**
 * app/_layout.tsx
 * Expo Router Root Layout
 *
 * Push notifications via @react-native-firebase/messaging + @notifee/react-native.
 * setupPushNotifications() is called TWICE:
 *   1. On first mount — creates channels + registers background handler (no userId needed).
 *   2. When user logs in — gets FCM token and saves to backend.
 *
 * Requires a development build: npx expo run:android
 * Does NOT work in Expo Go.
 */

import { Stack } from 'expo-router';
import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider, useSelector } from 'react-redux';
import { NotificationBadge } from '../components/notification-badge';
import { C } from '../constants/theme';
import {
    registerBackgroundMessageHandler,
    setupPushNotifications,
    showLocalNotification,
} from '../src/notifications/pushService';
import { selectCurrentUser, store } from '../src/store/store';

// ── Register the killed-app FCM handler at module level ──────────────────────
// This runs synchronously when the JS bundle loads, before any component mounts.
registerBackgroundMessageHandler();

// ── Inner component — has Redux context ──────────────────────────────────────
function AppContent() {
  const currentUser = useSelector(selectCurrentUser);

  // Pass 1: create channels on first mount (no userId needed)
  useEffect(() => {
    setupPushNotifications(undefined, undefined).catch(() => {});
  }, []);

  // Pass 2: save FCM token when user is authenticated
  useEffect(() => {
    if (!currentUser?.id) return;

    setupPushNotifications(
      currentUser.id,
      currentUser.token ?? undefined,
    ).catch(() => {});

    // Foreground FCM handler — shows notification when app is in foreground
    let unsubForeground: (() => void) | undefined;
    try {
      const messaging = require('@react-native-firebase/messaging').default;
      unsubForeground = messaging().onMessage(async (remoteMessage: any) => {
        const { title, body } = remoteMessage.notification ?? {};
        const channelId =
          (remoteMessage.data?.channelId as any) ?? 'status-update';
        await showLocalNotification({
          title: title ?? 'Rif Delivery',
          body: body ?? '',
          channelId,
          data: remoteMessage.data,
        });
      });
    } catch {
      // Firebase not available (Expo Go) — no-op
    }

    return () => {
      if (unsubForeground) unsubForeground();
    };
  }, [currentUser?.id]);

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(client)" />
        <Stack.Screen name="(merchant)" />
        <Stack.Screen name="(driver)" />
      </Stack>
      <NotificationBadge />
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <AppContent />
    </Provider>
  );
}

/**
 * app/_layout.tsx
 * Expo Router Root Layout
 *
 * Integrates the Redux Store provider, sets up safe area layout wrapping,
 * and configures the native stack navigation engine.
 *
 * PUSH NOTIFICATIONS:
 *   Uses @react-native-firebase/messaging + @notifee/react-native.
 *   expo-notifications has been REMOVED — it crashes in Expo Go SDK 53+
 *   and cannot deliver sound notifications to killed/locked Android devices.
 *
 *   Requires a development build:
 *     npx expo prebuild --clean && npx expo run:android
 */

import { Stack } from "expo-router";
import React, { useEffect } from "react";
import { StatusBar } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider, useDispatch, useSelector } from "react-redux";
import { NotificationBadge } from "../components/notification-badge";
import { C } from "../constants/theme";
import {
    registerBackgroundMessageHandler,
    setupPushNotifications,
    showLocalNotification,
} from "../src/notifications/pushService";
import { selectCurrentUser, store } from "../src/store/store";

// ── Register background/killed-app FCM handler ───────────────────────────────
// MUST be at module level (outside any component).
// This fires when the app is completely killed and an FCM message arrives.
registerBackgroundMessageHandler();

// ── Inner component that has access to Redux store ───────────────────────────
function AppContent() {
  const dispatch = useDispatch();
  const currentUser = useSelector(selectCurrentUser);

  useEffect(() => {
    if (!currentUser?.id) return;

    // ── Setup FCM on app start (once user is logged in) ──
    setupPushNotifications(currentUser.id, currentUser.token ?? undefined);

    // ── Foreground FCM handler ────────────────────────────
    // Lazy-load so it's a no-op in Expo Go
    let unsubscribeForeground: (() => void) | undefined;
    try {
      const messaging = require('@react-native-firebase/messaging').default;
      unsubscribeForeground = messaging().onMessage(async (remoteMessage: any) => {
        const { title, body } = remoteMessage.notification ?? {};
        const channelId = remoteMessage.data?.channelId ?? 'status-update';
        await showLocalNotification({
          title: title ?? 'Rif Delivery',
          body: body ?? '',
          channelId,
          data: remoteMessage.data,
        });
      });
    } catch {
      // Firebase not available (Expo Go) — skip silently
    }

    return () => {
      if (unsubscribeForeground) unsubscribeForeground();
    };
  }, [currentUser?.id]);

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Set status bar style globally */}
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />

      {/* Real Expo Router Stack Navigation Engine */}
      <Stack
        screenOptions={{
          headerShown: false,             // Hides default empty native headers
          animation: "slide_from_right",  // Smooth mobile native transition lookup
          contentStyle: { backgroundColor: C.bg }
        }}
      >
        {/* Explicitly define your route layout tree paths */}
        <Stack.Screen name="index" />
        <Stack.Screen name="(client)" />
        <Stack.Screen name="(merchant)" />
        <Stack.Screen name="(driver)" />
      </Stack>

      {/* Global Notification Badge - rendered on top of everything */}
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

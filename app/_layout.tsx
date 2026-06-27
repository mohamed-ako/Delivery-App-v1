/**
 * app/_layout.tsx
 * Expo Router Root Layout
 *
 * Integrates the Redux Store provider, sets up safe area layout wrapping,
 * and configures the native stack navigation engine.
 */

import { Stack } from "expo-router";
import React from "react";
import { StatusBar, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { NotificationBadge } from "../components/notification-badge";
import { store } from "../src/store/store";
import { C } from "../constants/theme";

import Constants from 'expo-constants';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function registerForPushNotifications() {
  const isExpoGo = Constants.appOwnership === 'expo';
  if (!Device.isDevice || isExpoGo) {
    console.log('Push notifications require a development build on a physical device.');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;

  const token = await Notifications.getExpoPushTokenAsync({
    projectId: Constants.expoConfig?.extra?.eas?.projectId,
  });
  return token.data;
}

export default function RootLayout() {
  React.useEffect(() => {
    async function setupNotifications() {
      await registerForPushNotifications();

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('new-order', {
          name: 'New Orders',
          importance: Notifications.AndroidImportance.MAX,
          sound: 'chime.wav',
          vibrationPattern: [0, 500, 200, 500],
          enableVibrate: true,
        });
        await Notifications.setNotificationChannelAsync('status-update', {
          name: 'Order Updates',
          importance: Notifications.AndroidImportance.HIGH,
          sound: 'alert.wav',
        });
      }
    }
    setupNotifications();
  }, []);
  return (
    <Provider store={store}>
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
    </Provider>
  );
}

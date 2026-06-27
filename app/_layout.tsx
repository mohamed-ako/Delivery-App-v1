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

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function RootLayout() {
  React.useEffect(() => {
    async function setupNotifications() {
      if (Device.isDevice) {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== 'granted') {
          console.log('Failed to get push token for push notification!');
          return;
        }
      }

      if (Platform.OS === 'android') {
        Notifications.setNotificationChannelAsync('new-order', {
          name: 'New Orders',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7C',
          sound: 'chime.wav',
        });
        Notifications.setNotificationChannelAsync('status-update', {
          name: 'Status Updates',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7C',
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

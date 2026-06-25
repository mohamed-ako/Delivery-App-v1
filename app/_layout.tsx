/**
 * app/_layout.tsx
 * Expo Router Root Layout
 *
 * Integrates the Redux Store provider, sets up safe area layout wrapping,
 * and configures the native stack navigation engine.
 */

import { Stack } from "expo-router";
import React from "react";
import { StatusBar } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";
import { NotificationBadge } from "../components/notification-badge";
import { store } from "../src/store/store";
import { C } from "../constants/theme";

export default function RootLayout() {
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

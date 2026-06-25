/**
 * components/notification-badge.tsx
 * Premium notification badge with slide-in animation
 * Shows the latest unread notification
 */
import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { C, FONT } from "../constants/theme";
import { clearNotifications, selectNotifications } from "../src/store/orderSlice";

export function NotificationBadge() {
  const dispatch = useDispatch();
  const notifications = useSelector(selectNotifications);
  const latest = notifications.length > 0 ? notifications[0] : null;
  const translateY = useRef(new Animated.Value(-80)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (latest) {
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, damping: 15, stiffness: 150 }),
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();

      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(translateY, { toValue: -80, duration: 300, easing: Easing.in(Easing.ease), useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
        ]).start(() => dispatch(clearNotifications()));
      }, 3500);

      return () => clearTimeout(timer);
    }
  }, [latest, dispatch]);

  if (!latest) return null;

  const bgColor = latest.type === "success" ? C.emerald
    : latest.type === "error" ? C.red
    : latest.type === "info" ? C.blue
    : C.text;

  return (
    <Animated.View style={[s.container, { transform: [{ translateY }], opacity }]}>
      <TouchableOpacity style={[s.badge, { backgroundColor: bgColor }]} activeOpacity={0.9}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{latest.title}</Text>
          {latest.message && <Text style={s.message}>{latest.message}</Text>}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  container: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 9999, paddingHorizontal: 16, paddingTop: 8 },
  badge: { borderRadius: C.radiusSm, padding: 14, flexDirection: "row", alignItems: "center", ...C.shadowLg },
  title: { color: "#FFF", fontSize: FONT.base, fontWeight: FONT.weight.bold },
  message: { color: "rgba(255,255,255,0.85)", fontSize: FONT.sm, marginTop: 2 },
});
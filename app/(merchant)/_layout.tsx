import { Tabs } from "expo-router";
import { Box, Home, Layout, ShieldAlert, ShoppingBag, ShoppingCart, User, UtensilsCrossed } from "lucide-react-native";
import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { fetchMerchantStoresThunk } from "../../src/store/merchantSlice";
import { AppDispatch, RootState } from "../../src/store/store";

export default function MerchantLayoutGateway() {
    const dispatch = useDispatch<AppDispatch>();
    const currentUser = useSelector((state: RootState) => state.auth.user);
    const authStatus = useSelector((state: RootState) => state.auth.status);
    const { stores, status } = useSelector((state: RootState) => state.merchant);

    // Fallback to check both id/ownerId and user_id fields matching image_36d8c7.png
    const myStore = stores.find(store => store.ownerId === currentUser?.id || store.id === currentUser?.id);

    useEffect(() => {
        // ── FIX: Wait for auth to complete before fetching stores ──
        // Previously, this would fire immediately with currentUser.id even if
        // auth was still loading, causing the fetch to fail silently.
        if (authStatus === "succeeded" && currentUser?.id) {
            dispatch(fetchMerchantStoresThunk(currentUser.id));
        }
    }, [authStatus, currentUser?.id, dispatch]);

    // Show loading while auth is still in progress
    if (authStatus === "loading" || authStatus === "idle") {
        return (
            <View style={styles.centered}>
                <ActivityIndicator size="large" color="#e67e22" />
                <Text style={{ marginTop: 12, color: "#7f8c8d" }}>Loading your account...</Text>
            </View>
        );
    }

    if (status === "loading") {
        return (
            <View style={styles.centered}>
                <ActivityIndicator size="large" color="#e67e22" />
            </View>
        );
    }

    // 🔒 SAFELY MODIFIED GATEWAY: Only lock if explicitly set to false by the administrator
    if (myStore && myStore.isValidatedByAdmin === false) {
        return (
            <SafeAreaView style={styles.lockContainer}>
                <View style={styles.lockCard}>
                    <ShieldAlert size={64} color="#e74c3c" />
                    <Text style={styles.lockHeader}>Verification Pending</Text>
                    <Text style={styles.lockText}>
                        Your establishment workspace registration profile ("{myStore.name}") is currently being audited by the administrative staff.
                    </Text>
                    <Text style={styles.lockSubText}>
                        Interactive control panels, menu changes, and inventory catalogs will remain read-only until activation is complete.
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <Tabs
            initialRouteName="orders" // 🚀 FORCES THE ORDERS TAB TO BE THE DEFAULT SCREEN
            screenOptions={{
                tabBarActiveTintColor: "#e67e22",
                tabBarInactiveTintColor: "#7f8c8d"
            }}
        >
            <Tabs.Screen
                name="orders"
                options={{ title: "Orders", tabBarIcon: ({ color }) => <ShoppingBag size={20} color={color} /> }}
            />

    

            <Tabs.Screen
                name="menu"
                options={{ title: "Menu Catalog", tabBarIcon: ({ color }) => <ShoppingBag size={20} color={color} /> }}
            />

                    <Tabs.Screen
                name="dashboard"
                options={{ title: "Store Workspace", tabBarIcon: ({ color }) => <Layout size={20} color={color} /> }}
            />

            {/* 🎨 CLIENT HOME (EXACT 1:1) */}
            <Tabs.Screen
                name="index"
                options={{ href: "/", title: "Home", tabBarIcon: ({ color }) => <Home size={20} color={color} /> }}
            />

        </Tabs>
    );
}

const styles = StyleSheet.create({
    centered: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#f8f9fa" },
    lockContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#f8f9fa", padding: 24 },
    lockCard: { backgroundColor: "#fff", borderRadius: 20, padding: 32, alignItems: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 6, maxWidth: 400, width: "100%" },
    lockHeader: { fontSize: 22, fontWeight: "700", color: "#2c3e50", marginTop: 16, marginBottom: 8 },
    lockText: { fontSize: 14, color: "#7f8c8d", textAlign: "center", lineHeight: 22, marginBottom: 8 },
    lockSubText: { fontSize: 12, color: "#95a5a6", textAlign: "center", lineHeight: 18 },
});

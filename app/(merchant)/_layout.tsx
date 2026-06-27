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
    const currentUser = useSelector((state: RootState) => state.auth.user) || { id: "dev_sandbox_merchant" };
    const { stores, status } = useSelector((state: RootState) => state.merchant);

    // Fallback to check both id/ownerId and user_id fields matching image_36d8c7.png
    const myStore = stores.find(store => store.ownerId === currentUser.id || store.id === currentUser.id);

    useEffect(() => {
        if (currentUser?.id) {
            dispatch(fetchMerchantStoresThunk(currentUser.id));
        }
    }, [currentUser.id]);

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

            {/* 🎨 CLIENT RESTAURANTS */}
            <Tabs.Screen
                name="restaurants"
                options={{ href: "/restaurants", title: "Restaurants", tabBarIcon: ({ color }) => <UtensilsCrossed size={20} color={color} /> }}
            />

            {/* 🎨 CLIENT STORES */}
            <Tabs.Screen
                name="stores"
                options={{ href: "/stores", title: "Stores", tabBarIcon: ({ color }) => <Box size={20} color={color} /> }}
            />

            {/* 🎨 CLIENT CART */}
            <Tabs.Screen
                name="cart"
                options={{ href: "/cart", title: "Cart", tabBarIcon: ({ color }) => <ShoppingCart size={20} color={color} /> }}
            />

            {/* 🎨 CLIENT PROFILE */}
            <Tabs.Screen
                name="profile"
                options={{ href: "/profile", title: "Profile", tabBarIcon: ({ color }) => <User size={20} color={color} /> }}
            />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    centered: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#f7fafc" },
    lockContainer: { flex: 1, backgroundColor: "#f8d7da", justifyContent: "center", alignItems: "center", padding: 24 },
    lockCard: { backgroundColor: "#fff", padding: 24, borderRadius: 16, alignItems: "center", shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 },
    lockHeader: { fontSize: 22, fontWeight: "700", color: "#c0392b", marginTop: 16, marginBottom: 12 },
    lockText: { fontSize: 14, color: "#2c3e50", textAlign: "center", lineHeight: 22, fontWeight: "600" },
    lockSubText: { fontSize: 12, color: "#7f8c8d", textAlign: "center", marginTop: 12, lineHeight: 18, fontStyle: "italic" }
});
import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { io, Socket } from "socket.io-client";
import { AppState, AppStateStatus } from "react-native";
import * as Notifications from "expo-notifications";
import {
    addOrder,
    addAvailableOrder,
    removeAvailableOrder,
    removeOrder,
    updateOrderStatus,
    fetchUserOrdersThunk,
    fetchMerchantOrdersThunk,
    fetchDriverAvailableOrdersThunk,
    fetchDriverClaimedOrdersThunk
} from "../src/store/orderSlice";
import { store } from "../src/store/store";

const SOCKET_URL = "https://sip-splinter-velcro.ngrok-free.dev";
let globalSocket: Socket | null = null;
let isInitialized = false;

function initializeSocket(dispatch: any) {
    const state = store.getState();
    const token = state.auth?.user?.token || null;

    if (isInitialized && globalSocket?.connected) {
        const currentAuth = (globalSocket as any)?.auth?.token;
        if (currentAuth || !token) return;
        console.log("🔌 Token now available, reconnecting with auth...");
        globalSocket.disconnect();
        globalSocket = null;
        isInitialized = false;
    }

    if (isInitialized) return;
    isInitialized = true;
    console.log("🔌 Initializing singleton WebSocket connection...", token ? "with auth" : "without auth");

    globalSocket = io(SOCKET_URL, {
        auth: { token },
        transports: ["websocket"], // Enforce websocket only
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 3000,
    });

    globalSocket.on("connect", () => console.log("🔌 WebSocket connected:", globalSocket?.id));

    // ── SURGICAL SOCKET UPDATES ─────────────────────────
    globalSocket.on("statusUpdate", ({ orderId, status }: { orderId: string; status: string }) => {
        console.log(`📡 statusUpdate: order ${orderId} -> ${status}`);
        dispatch(updateOrderStatus({ orderId, status: status as any }));

        if (AppState.currentState !== 'active') {
            Notifications.scheduleNotificationAsync({
                content: {
                    title: "تحديث الطلب 📦",
                    body: `حالة الطلب تغيرت إلى: ${status}`,
                    sound: 'alert.wav'
                },
                trigger: null,
            });
        }
    });

    globalSocket.on("newOrder", ({ order }: { order: any }) => {
        console.log(`📡 newOrder: ${order._id || order.id}`);
        dispatch(addOrder(order));

        if (AppState.currentState !== 'active') {
            Notifications.scheduleNotificationAsync({
                content: {
                    title: "طلب جديد 🛵",
                    body: "تلقيت طلباً جديداً! اضغط هنا للتفاصيل.",
                    sound: 'chime.wav'
                },
                trigger: null,
            });
        }
    });

    globalSocket.on("orderAvailable", (data: { orderId: string; order?: any }) => {
        console.log(`📡 orderAvailable: ${data.orderId}`);
        dispatch(addAvailableOrder(data.orderId));
    });

    globalSocket.on("orderTaken", ({ orderId }: { orderId: string }) => {
        console.log(`📡 orderTaken: ${orderId}`);
        dispatch(removeAvailableOrder(orderId));
    });

    globalSocket.on("orderRemoved", ({ orderId }: { orderId: string }) => {
        console.log(`📡 orderRemoved: ${orderId}`);
        dispatch(removeOrder(orderId));
    });

    globalSocket.on("newMessage", (data: any) => {
        console.log("💬 New message in room:", data.room);
        if (AppState.currentState !== 'active' && data.message) {
            Notifications.scheduleNotificationAsync({
                content: {
                    title: data.message.senderName || "رسالة جديدة 💬",
                    body: data.message.text,
                    sound: 'alert.wav'
                },
                trigger: null,
            });
        }
    });

    globalSocket.on("disconnect", (reason) => console.log("🔌 WebSocket disconnected:", reason));
    globalSocket.on("connect_error", (err) => console.log("❌ WebSocket connection error:", err.message));
}

export function useWebSocket(userId?: string, userRole?: string) {
    const dispatch = useDispatch();

    useEffect(() => {
        initializeSocket(dispatch);

        const handleAppStateChange = (nextAppState: AppStateStatus) => {
            if (nextAppState === 'active') {
                console.log("🔄 App is active, refetching from REST to sync state...");
                const state = store.getState();
                const uId = state.auth?.user?.id;
                const role = state.auth?.user?.role;
                if (uId) {
                    if (role === 'CLIENT') dispatch(fetchUserOrdersThunk(uId) as any);
                    else if (role === 'MERCHANT') dispatch(fetchMerchantOrdersThunk(uId) as any);
                    else if (role === 'DRIVER' || role === 'LIVREUR') {
                        dispatch(fetchDriverAvailableOrdersThunk() as any);
                        dispatch(fetchDriverClaimedOrdersThunk(uId) as any);
                    }
                }
            }
        };

        const subscription = AppState.addEventListener('change', handleAppStateChange);
        return () => subscription.remove();
    }, [dispatch]);

    return { socket: globalSocket };
}

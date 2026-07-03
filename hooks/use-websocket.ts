/**
 * hooks/use-websocket.ts
 * Singleton WebSocket hook — connects with JWT auth and dispatches surgical Redux updates.
 *
 * Socket rooms:
 *   client_{userId}     — every user (used for statusUpdate, orderRemoved)
 *   merchant_{userId}   — merchants only (newOrder, orderRemoved)
 *   drivers             — all drivers (orderAvailable, orderTaken)
 *   order_{orderId}     — chat rooms (newMessage)
 *
 * AppState recovery: on 'active', re-fetches orders from REST to reconcile any missed events.
 */

import { useEffect } from "react";
import { AppState, AppStateStatus } from "react-native";
import { useDispatch } from "react-redux";
import { io, Socket } from "socket.io-client";
import { showLocalNotification } from "../src/notifications/pushService";
import {
    addAvailableOrder,
    addMessage,
    addOrder,
    fetchDriverAvailableOrdersThunk,
    fetchDriverClaimedOrdersThunk,
    fetchMerchantOrdersThunk,
    fetchUserOrdersThunk,
    removeAvailableOrder,
    removeOrder,
    updateOrderStatus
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
        // Re-connect if we now have a token but the socket was created without one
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
        transports: ["websocket"],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 3000,
    });

    globalSocket.on("connect", () =>
        console.log("🔌 WebSocket connected:", globalSocket?.id)
    );

    // ── SURGICAL SOCKET UPDATES ────────────────────────────────────────────────

    // Patch one order's status field + show role-aware local notification
    globalSocket.on("statusUpdate", ({ orderId, status }: { orderId: string; status: string }) => {
        console.log(`📡 statusUpdate: order ${orderId} -> ${status}`);
        dispatch(updateOrderStatus({ orderId, status: status as any }));

        const appState = store.getState();
        const role = appState.auth?.user?.role;

        // English notification map per role + status
        const notifMap: Record<string, Record<string, { title: string; body: string; channelId: any }>> = {
            CLIENT: {
                WAITING_FOR_DRIVER:   { title: 'Order Accepted ✅',       body: 'The store accepted your order and is looking for a driver.',  channelId: 'status-update' },
                WAITING_FOR_MERCHANT: { title: 'Driver Assigned 🛵',       body: 'A driver has been assigned and is heading to the store.',     channelId: 'status-update' },
                PREPARING:            { title: 'Order Being Prepared 👨‍🍳', body: 'The store is now preparing your order.',                      channelId: 'status-update' },
                READY_FOR_PICKUP:     { title: 'Order Ready 📦',           body: 'Your order is ready — the driver is picking it up.',          channelId: 'status-update' },
                IN_DELIVERY:          { title: 'On the Way 🚀',            body: 'Your order is on the way!',                                   channelId: 'status-update' },
                DELIVERED:            { title: 'Delivered ✅',             body: 'Your order has been delivered. Enjoy!',                        channelId: 'status-update' },
                CANCELLED:            { title: 'Order Cancelled ❌',       body: 'Your order has been cancelled.',                              channelId: 'status-update' },
            },
            DRIVER: {
                WAITING_FOR_DRIVER:   { title: 'New Order Available 🛵',   body: 'A new order is available — claim it now!',                    channelId: 'new-order' },
                PREPARING:            { title: 'Store Accepted Order 👨‍🍳', body: 'The store accepted the order and started preparing.',         channelId: 'status-update' },
                READY_FOR_PICKUP:     { title: 'Order Ready for Pickup 📦', body: 'The order is ready — go to the store now!',                  channelId: 'status-update' },
                CANCELLED:            { title: 'Order Cancelled ❌',       body: 'The order has been cancelled.',                               channelId: 'status-update' },
            },
            LIVREUR: {
                WAITING_FOR_DRIVER:   { title: 'New Order Available 🛵',   body: 'A new order is available — claim it now!',                    channelId: 'new-order' },
                PREPARING:            { title: 'Store Accepted Order 👨‍🍳', body: 'The store accepted the order and started preparing.',         channelId: 'status-update' },
                READY_FOR_PICKUP:     { title: 'Order Ready for Pickup 📦', body: 'The order is ready — go to the store now!',                  channelId: 'status-update' },
                CANCELLED:            { title: 'Order Cancelled ❌',       body: 'The order has been cancelled.',                               channelId: 'status-update' },
            },
            MERCHANT: {
                WAITING_FOR_MERCHANT: { title: 'Driver Accepted Order 🛵', body: 'A driver accepted — approve & start preparing.',              channelId: 'status-update' },
                PREPARING:            { title: 'Driver Assigned 🛵',       body: 'A driver has claimed the order and is on their way.',          channelId: 'status-update' },
                DELIVERED:            { title: 'Order Delivered ✅',       body: 'The order was delivered successfully.',                        channelId: 'status-update' },
                CANCELLED:            { title: 'Order Cancelled ❌',       body: 'The order has been cancelled.',                               channelId: 'status-update' },
            },
        };

        const roleMap = notifMap[role || ''];
        if (roleMap?.[status]) {
            const n = roleMap[status];
            showLocalNotification({ title: n.title, body: n.body, channelId: n.channelId, data: { orderId } })
                .catch(() => {});
            dispatch(addNotification({ type: 'info', title: n.title, message: n.body, orderId }));
        }
    });

    // New order for merchant dashboard
    globalSocket.on("newOrder", ({ order }: { order: any }) => {
        console.log(`📡 newOrder: ${order._id || order.id}`);
        dispatch(addOrder(order));
        const title = 'New Order 🆕';
        const body = `New order for ${order.total_amount || '?'} MAD — review it now`;
        showLocalNotification({ title, body, channelId: 'new-order', data: { orderId: (order._id || order.id)?.toString() } }).catch(() => {});
        dispatch(addNotification({ type: 'info', title, message: body }));
    });

    // Driver feed: new order available to claim
    globalSocket.on("orderAvailable", (data: { orderId: string; order?: any }) => {
        console.log(`📡 orderAvailable: ${data.orderId}`);
        dispatch(addAvailableOrder(data.orderId));
        if (data.order) dispatch(addOrder(data.order));
        const title = 'Order Available 🛵';
        const body = 'A new order appeared near you — claim it now!';
        showLocalNotification({ title, body, channelId: 'new-order', data: { orderId: data.orderId } }).catch(() => {});
        dispatch(addNotification({ type: 'info', title, message: body }));
    });

    // Driver feed: order was claimed by another driver
    globalSocket.on("orderTaken", ({ orderId }: { orderId: string }) => {
        console.log(`📡 orderTaken: ${orderId}`);
        dispatch(removeAvailableOrder(orderId));
    });

    // Order removed (client cancelled during review window)
    globalSocket.on("orderRemoved", ({ orderId }: { orderId: string }) => {
        console.log(`📡 orderRemoved: ${orderId}`);
        dispatch(removeOrder(orderId));
    });

    // Chat message: dispatch to Redux + show local notification if not on that chat screen
    globalSocket.on("newMessage", (data: { room: string; message: any }) => {
        const { room, message } = data;
        console.log("💬 New message in room:", room);

        // Extract orderId from room string (format: "orderId-client" or "orderId-merchant")
        const orderId = room?.split("-")[0] || room;
        const appState = store.getState();
        const currentUserId = appState.auth?.user?.id;
        dispatch(addMessage({ orderId, message, currentUserId }));

        // Show a local notification (Notifee) so the user sees it even in background
        // The component-level check (not on this chat screen) is handled by pushService
        // gracefully degrading if Notifee isn't available (Expo Go).
        const senderName = message.senderName || message.sender || 'New Message';
        const text = message.text || '';
        const body = text.length > 80 ? text.substring(0, 80) + '...' : text;
        showLocalNotification({ title: senderName, body, channelId: 'chat', data: { orderId, room } }).catch(() => {});
    });

    globalSocket.on("disconnect", (reason: string) =>
        console.log("🔌 WebSocket disconnected:", reason)
    );
    globalSocket.on("connect_error", (err: Error) =>
        console.log("❌ WebSocket connection error:", err.message)
    );
}

export function useWebSocket(userId?: string, userRole?: string) {
    const dispatch = useDispatch();

    useEffect(() => {
        initializeSocket(dispatch);

        // AppState recovery — re-fetch orders from REST when app returns to foreground
        const handleAppStateChange = (nextAppState: AppStateStatus) => {
            if (nextAppState === "active") {
                console.log("🔄 App is active, refetching from REST to sync state...");
                const state = store.getState();
                const uId = state.auth?.user?.id;
                const role = state.auth?.user?.role;
                if (uId) {
                    if (role === "CLIENT") {
                        dispatch(fetchUserOrdersThunk(uId) as any);
                    } else if (role === "MERCHANT") {
                        dispatch(fetchMerchantOrdersThunk(uId) as any);
                    } else if (role === "DRIVER" || role === "LIVREUR") {
                        dispatch(fetchDriverAvailableOrdersThunk() as any);
                        dispatch(fetchDriverClaimedOrdersThunk(uId) as any);
                    }
                }
            }
        };

        const subscription = AppState.addEventListener("change", handleAppStateChange);
        return () => subscription.remove();
    }, [dispatch]);

    return { socket: globalSocket };
}

/** Exposes the global singleton socket for components that need direct access (e.g. OrderChat). */
export function getGlobalSocket() {
    return globalSocket;
}

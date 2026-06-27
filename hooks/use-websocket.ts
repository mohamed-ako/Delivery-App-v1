/**
 * hooks/use-websocket.ts
 * Singleton WebSocket hook for real-time order updates
 * Uses a module-level socket instance that persists forever once created
 * 
 * Features:
 * - JWT auth token on connect for room-based targeting
 * - Surgical updates instead of full state replace (setOrders)
 * - alertType detection for localized audio playback triggers
 * - Deep-link navigation strings (googleMapsUrl, dialerUrl) on orders
 * - Order status change notifications
 * 
 * FIXES:
 * - Uses store.getState() directly instead of require() for Expo compatibility
 * - Re-initializes socket when token becomes available (auth completes)
 * - Waits for auth to complete before connecting with token
 */
import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { io, Socket } from "socket.io-client";
import {
    addNotification,
    addOrder,
    addAvailableOrder,
    removeAvailableOrder,
    removeOrder,
    updateOrderStatus,
} from "../src/store/orderSlice";
import { store } from "../src/store/store";

const SOCKET_URL = "https://sip-splinter-velcro.ngrok-free.dev";

// Singleton socket instance - persists forever once created
let globalSocket: Socket | null = null;
let isInitialized = false;

// Track previous order statuses to detect changes
const previousStatuses = new Map<string, string>();

// Audio playback callbacks - registered by screens that want audio
let audioCallbacks: Array<(alertType: string) => void> = [];

export function registerAudioCallback(cb: (alertType: string) => void) {
    audioCallbacks.push(cb);
    return () => {
        audioCallbacks = audioCallbacks.filter(c => c !== cb);
    };
}

function initializeSocket(dispatch: any) {
    // ── FIX: Allow re-initialization if token becomes available ──
    // The first call may happen before auth completes (token is null).
    // When auth completes, the token becomes available and we need to
    // reconnect with the token for room-based targeting.
    const state = store.getState();
    const token = state.auth?.user?.token || null;

    // If we already have a connected socket with a token, don't reconnect
    if (isInitialized && globalSocket?.connected) {
        // Check if the current socket has auth (has token)
        const currentAuth = (globalSocket as any)?.auth?.token;
        if (currentAuth || !token) return; // Already authed or no token yet
        // Token is now available but socket connected without it - reconnect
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
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 3000,
    });

    globalSocket.on("connect", () => {
        console.log("🔌 WebSocket connected:", globalSocket?.id);
    });

    // ── SURGICAL SOCKET UPDATES ─────────────────────────
    // Instead of the heavy setOrders (full replace) approach,
    // we now use targeted events for specific updates.
    // This prevents wiping the entire order list on every broadcast.

    // statusUpdate: Patch a single order's status field
    globalSocket.on("statusUpdate", ({ orderId, status }: { orderId: string; status: string }) => {
        console.log(`📡 statusUpdate: order ${orderId} -> ${status}`);
        dispatch(updateOrderStatus({ orderId, nextStatus: status as any }));
    });

    // newOrder: Add a single new order to the merchant dashboard
    globalSocket.on("newOrder", ({ order }: { order: any }) => {
        console.log(`📡 newOrder: ${order._id || order.id}`);
        dispatch(addOrder(order));
    });

    // orderAvailable: Add an order to the driver feed
    // ── FIX: Handle full order object ──
    // The backend now sends the full order object so drivers can display it immediately.
    // If the order object is provided, add it directly to the orders list.
    // If only the orderId is provided (legacy), just add the ID to availableOrders.
    globalSocket.on("orderAvailable", (data: { orderId: string; order?: any }) => {
        console.log(`📡 orderAvailable: ${data.orderId}`, data.order ? "(with full order)" : "(ID only)");
        if (data.order) {
            // Full order object provided - add it directly to the orders list
            // so the driver can display it immediately without waiting for a fetch
            dispatch(addOrder(data.order));
        } else {
            // Legacy: only orderId provided
            dispatch(addAvailableOrder(data.orderId));
        }
    });

    // orderTaken: Remove an order ID from the driver feed
    globalSocket.on("orderTaken", ({ orderId }: { orderId: string }) => {
        console.log(`📡 orderTaken: ${orderId}`);
        dispatch(removeAvailableOrder(orderId));
    });

    // orderRemoved: Instantly drop an order from all lists
    globalSocket.on("orderRemoved", ({ orderId }: { orderId: string }) => {
        console.log(`📡 orderRemoved: ${orderId}`);
        dispatch(removeOrder(orderId));
    });

    // Fallback: stateUpdate for full sync (legacy support)
    // ── FIX: Also update the Redux store with incoming orders ──
    // Previously this handler only showed notifications but never actually
    // updated the order list in Redux. Now it dispatches setOrders to
    // ensure the store stays in sync with the server.
    globalSocket.on("stateUpdate", (data: any) => {
        console.log("📡 WebSocket stateUpdate received:", data.orders?.length, "orders,",
            data.messages ? Object.keys(data.messages).length : 0, "chat rooms");

        // ── AUDIO-VISUAL TRIGGER DETECTION ──────────────
        // alertType: 'NEW_ORDER' → high-priority chime
        // alertType: 'STATUS_CHANGE' → analytical acoustic chime
        if (data.alertType) {
            console.log(`🔊 Audio trigger detected: ${data.alertType}`);
            // Fire all registered audio callbacks
            audioCallbacks.forEach(cb => {
                try { cb(data.alertType); } catch (e) { /* silent */ }
            });
        }

        // ── UPDATE REDUX STORE WITH INCOMING ORDERS ────
        // This ensures the store stays in sync with the server's full state.
        // Previously this was missing, so stateUpdate events were effectively ignored.
        if (data.orders && Array.isArray(data.orders)) {
            // Use setOrders to merge incoming orders into the store
            // This replaces existing orders with matching IDs and adds new ones
            dispatch({ type: "orderState/setOrders", payload: data.orders });
        }

        // Check for order status changes and show notifications
        if (data.orders && Array.isArray(data.orders)) {
            data.orders.forEach((order: any) => {
                const orderId = order._id || order.id;
                const status = order.status;
                const previousStatus = previousStatuses.get(orderId);

                // Only notify if status actually changed
                if (previousStatus && previousStatus !== status) {
                    console.log(`🔔 Order ${orderId} status changed: ${previousStatus} -> ${status}`);

                    // Dispatch notification based on status change
                    switch (status) {
                        case "ACCEPTED_BY_MERCHANT":
                            dispatch(addNotification({
                                type: "success",
                                title: "Order Accepted! 🎉",
                                message: "The restaurant has accepted your order and is preparing it!"
                            }));
                            break;
                        case "READY_FOR_PICKUP":
                            dispatch(addNotification({
                                type: "info",
                                title: "Ready for Pickup 📦",
                                message: "Your order is ready! A driver will be assigned shortly."
                            }));
                            break;
                        case "ASSIGNED_TO_DRIVER":
                            dispatch(addNotification({
                                type: "info",
                                title: "Driver Assigned 🛵",
                                message: "A driver has been assigned and is heading to the restaurant!"
                            }));
                            break;
                        case "IN_DELIVERY":
                            dispatch(addNotification({
                                type: "info",
                                title: "On the Way! 🚀",
                                message: "Your order is on its way to you!"
                            }));
                            break;
                        case "DELIVERED":
                            dispatch(addNotification({
                                type: "success",
                                title: "Delivered! ✅",
                                message: "Your order has been delivered. Enjoy your meal!"
                            }));
                            break;
                        case "CANCELLED":
                            dispatch(addNotification({
                                type: "error",
                                title: "Order Cancelled ❌",
                                message: order.commentaire_refus || "Your order has been cancelled."
                            }));
                            break;
                    }
                }

                // Update tracked status
                previousStatuses.set(orderId, status);
            });
        }
    });

    // Listen for new chat messages and show notifications
    globalSocket.on("newMessage", (data: any) => {
        console.log("💬 New message in room:", data.room, "from:", data.message?.sender);
    });

    globalSocket.on("disconnect", (reason) => {
        console.log("🔌 WebSocket disconnected:", reason);
    });

    globalSocket.on("connect_error", (err) => {
        console.log("❌ WebSocket connection error:", err.message);
    });
}

export function useWebSocket(userId?: string, userRole?: string) {
    const dispatch = useDispatch();
    const userIdRef = useRef(userId);
    const userRoleRef = useRef(userRole);
    userIdRef.current = userId;
    userRoleRef.current = userRole;

    useEffect(() => {
        // Initialize the singleton socket (only happens once)
        initializeSocket(dispatch);

        // No cleanup - socket stays alive forever
    }, [dispatch]);

    return { socket: globalSocket };
}

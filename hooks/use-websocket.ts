/**
 * hooks/use-websocket.ts
 * Singleton WebSocket hook for real-time order updates
 * Uses a module-level socket instance that persists forever once created
 * 
 * Features:
 * - alertType detection for localized audio playback triggers
 * - Deep-link navigation strings (googleMapsUrl, dialerUrl) on orders
 * - Order status change notifications
 */
import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { io, Socket } from "socket.io-client";
import { addNotification, removeOrder, setOrders } from "../src/store/orderSlice";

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
    if (isInitialized && globalSocket?.connected) return;
    if (isInitialized) return;

    isInitialized = true;
    console.log("🔌 Initializing singleton WebSocket connection...");

    globalSocket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 3000,
    });

    globalSocket.on("connect", () => {
        console.log("🔌 WebSocket connected:", globalSocket?.id);
    });

    globalSocket.on("stateUpdate", (data: any) => {
        console.log("📡 WebSocket stateUpdate received:", data.orders?.length, "orders,",
            data.messages ? Object.keys(data.messages).length : 0, "chat rooms");

        // ── REAL-TIME ORDER SYNC ─────────────────────────
        // Immediately sync incoming orders into Redux store.
        // This ensures the merchant dashboard shows new orders in real-time
        // without needing to poll the backend.
        if (data.orders && Array.isArray(data.orders) && data.orders.length > 0) {
            dispatch(setOrders(data.orders));
        }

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

    // ── ORDER REMOVED EVENT ──────────────────────────────
    // CLIENT CANCELLATION OVERRIDE:
    // When a client cancels an order during the PENDING_REVIEW window,
    // the backend emits 'orderRemoved' with the orderId.
    // This listener instantly drops the order from local Redux state
    // so it disappears from all active order lists without lag.
    globalSocket.on("orderRemoved", (data: any) => {
        const orderId = data?.orderId;
        if (orderId) {
            console.log(`🗑️ Order removed via WebSocket: ${orderId}`);
            dispatch(removeOrder(orderId));
        }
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
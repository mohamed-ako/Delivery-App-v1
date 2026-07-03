import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { RootState } from "./store";

const API_URL = "https://sip-splinter-velcro.ngrok-free.dev/api";

export enum OrderDbStatus {
    PENDING_REVIEW = "PENDING_REVIEW",
    WAITING_FOR_APPROVAL = "WAITING_FOR_APPROVAL",
    WAITING_FOR_DRIVER = "WAITING_FOR_DRIVER",
    WAITING_FOR_MERCHANT = "WAITING_FOR_MERCHANT",
    PREPARING = "PREPARING",
    READY_FOR_PICKUP = "READY_FOR_PICKUP",
    IN_DELIVERY = "IN_DELIVERY",
    DELIVERED = "DELIVERED",
    CANCELLED = "CANCELLED"
}

export interface SelectedOptionVal { name: string; price: number; }
export interface SelectedOptionGroup { groupName: string; selected: SelectedOptionVal[]; }

export interface CartItem {
    id: string;
    itemId: string;
    storeId: string;
    storeName: string;
    name: string;
    nameAr: string;
    basePrice: number;
    quantity: number;
    selectedOptions: SelectedOptionGroup[];
    extraPricePerUnit: number;
    finalPricePerUnit: number;
}

export interface DeliveryOrder {
    id: string;
    customerId: string;
    customerName: string;
    customerPhone: string;
    storeId: string;
    storeName: string;
    storeNeighborhood: string;
    deliveryLandmark: string;
    items: { itemId: string; name: string; quantity: number; price: number; optionsSummary?: string }[];
    subtotal: number;
    deliveryFee: number;
    total: number;
    status: OrderDbStatus;
    driverId?: string;
    createdAt: string | number | Date;
    acceptedAt?: string | number | Date;
    clientFault?: boolean;
    commentaire_refus?: string;
    cancellationReason?: string;
    customerTrustScore?: number;
    markedAsFailedByClient?: boolean;
    deliveryOverride?: {
        phoneNumber?: string;
        addressText?: string;
        latitude?: number;
        longitude?: number;
    };
    latitude?: number;
    longitude?: number;
    googleMapsUrl?: string;
    dialerUrl?: string;
    merchantPhone?: string;
    merchantAddress?: string;
    merchantMapsUrl?: string;
    driver?: {
        id?: string;
        firstName?: string;
        nom?: string;
        score_fiabilite?: number;
        successfulOrdersCount?: number;
        failedOrdersCount?: number;
    };
    // Merchant / store info for driver pickup navigation
    merchantPhone?: string;
    merchantAddress?: string;
    merchantMapsUrl?: string;
}

export interface Notification {
    id: string;
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
    orderId?: string;
    timestamp: number;
    read: boolean;
}

interface OrderSliceState {
    orders: DeliveryOrder[];
    cart: CartItem[];
    status: "idle" | "loading" | "succeeded" | "failed";
    error: string | null;
    notifications: Notification[];
    availableOrders: string[];
    chat: Record<string, any[]>;
    unreadChat: Record<string, number>; // orderId → unread message count
}

const initialState: OrderSliceState = {
    orders: [],
    cart: [],
    status: "idle",
    error: null,
    notifications: [],
    availableOrders: [],
    chat: {},
    unreadChat: {},
};

// Helper to map backend order to frontend DeliveryOrder
// Export so WebSocket hook can use it for real-time order mapping
export const mapDbOrderToDeliveryOrder = (dbOrder: any): DeliveryOrder => {
    // client_id can be either a raw ObjectId string OR a populated object
    const clientIdRaw = dbOrder.client_id;
    const clientIdStr = typeof clientIdRaw === 'object' && clientIdRaw !== null
        ? (clientIdRaw._id || clientIdRaw.id || String(clientIdRaw))
        : (clientIdRaw || '');

    // Extract phone from populated client_id (nom is the phone field in User model)
    const clientPhone =
        dbOrder.deliveryOverride?.phoneNumber ||
        (typeof clientIdRaw === 'object' && clientIdRaw !== null
            ? (clientIdRaw.nom || clientIdRaw.phone || '')
            : '') ||
        dbOrder.clientPhone ||
        '';

    // merchant_id — same pattern
    const merchantIdRaw = dbOrder.merchant_id;
    const merchantIdStr = typeof merchantIdRaw === 'object' && merchantIdRaw !== null
        ? (merchantIdRaw._id || merchantIdRaw.id || String(merchantIdRaw))
        : (merchantIdRaw || '');

    return {
        id: dbOrder._id || dbOrder.id,
        customerId: clientIdStr,
        customerName: dbOrder.clientName || "Customer",
        customerPhone: clientPhone,
        storeId: merchantIdStr,
        storeName: dbOrder.items?.[0]?.productName ? `Order from ${dbOrder.items[0].productName}...` : "Merchant Order",
        storeNeighborhood: "Al Hoceima Center",
        deliveryLandmark: dbOrder.address || "",
        items: (dbOrder.items || []).map((it: any) => ({
            itemId: it._id,
            name: it.productName,
            quantity: it.quantity,
            price: it.price
        })),
        subtotal: dbOrder.total_amount || 0,
        deliveryFee: 15,
        total: (dbOrder.total_amount || 0) + 15,
        status: dbOrder.status,
        driverId: dbOrder.livreur_id
            ? (typeof dbOrder.livreur_id === 'object'
                ? (dbOrder.livreur_id._id || dbOrder.livreur_id.id || String(dbOrder.livreur_id))
                : dbOrder.livreur_id)
            : dbOrder.driverId,
        createdAt: dbOrder.createdAt || new Date().toISOString(),
        customerTrustScore: dbOrder.customerTrustScore ?? dbOrder.clientTrustScore ?? undefined,
        cancellationReason: dbOrder.cancellationReason ?? dbOrder.commentaire_refus ?? undefined,
        googleMapsUrl: dbOrder.googleMapsUrl ?? undefined,
        dialerUrl: dbOrder.dialerUrl ?? undefined,
        merchantPhone: (typeof merchantIdRaw === 'object' && merchantIdRaw !== null)
            ? (merchantIdRaw.phone || '') : (dbOrder.merchantPhone || ''),
        merchantAddress: (typeof merchantIdRaw === 'object' && merchantIdRaw !== null)
            ? (merchantIdRaw.address || '') : (dbOrder.merchantAddress || ''),
        merchantMapsUrl: dbOrder.merchantMapsUrl ?? undefined,
        latitude: dbOrder.latitude ?? dbOrder.deliveryOverride?.latitude ?? undefined,
        longitude: dbOrder.longitude ?? dbOrder.deliveryOverride?.longitude ?? undefined,
        markedAsFailedByClient: dbOrder.markedAsFailedByClient ?? undefined,
        deliveryOverride: dbOrder.deliveryOverride ?? undefined,
        // Merchant / store details for driver pickup navigation
        merchantPhone: (typeof merchantIdRaw === 'object' && merchantIdRaw !== null)
            ? (merchantIdRaw.phone || dbOrder.merchantPhone || '')
            : (dbOrder.merchantPhone || ''),
        merchantAddress: (typeof merchantIdRaw === 'object' && merchantIdRaw !== null)
            ? (merchantIdRaw.address || dbOrder.merchantAddress || '')
            : (dbOrder.merchantAddress || ''),
        merchantMapsUrl: dbOrder.merchantMapsUrl ?? undefined,
        driver: dbOrder.driver ? {
            id: dbOrder.driver._id || dbOrder.driver.id,
            firstName: dbOrder.driver.firstName,
            nom: dbOrder.driver.nom,
            score_fiabilite: dbOrder.driver.score_fiabilite,
            successfulOrdersCount: dbOrder.driver.successfulOrdersCount,
            failedOrdersCount: dbOrder.driver.failedOrdersCount,
        } : undefined,
    };
};

export const submitNewOrderThunk = createAsyncThunk(
    "orderState/submitOrder",
    async (orderPayload: {
        clientId: string;
        merchantId: string;
        items: any[];
        totalAmount: number;
        address: string;
        deliveryOverride?: any
    }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(orderPayload)
            });
            if (!response.ok) throw new Error("Order creation failed on remote server.");
            return await response.json();
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

export const fetchUserOrdersThunk = createAsyncThunk(
    "orderState/fetchOrders",
    async (clientId: string, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/client/${clientId}`);
            if (!response.ok) throw new Error("Could not download order history.");
            const data = await response.json();
            return data.map(mapDbOrderToDeliveryOrder);
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

// 🚚 Fetch available orders for drivers
export const fetchDriverAvailableOrdersThunk = createAsyncThunk(
    "orderState/fetchDriverAvailableOrders",
    async (_, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/available`);
            if (!response.ok) throw new Error("Could not fetch available orders.");
            const data = await response.json();
            return data.map(mapDbOrderToDeliveryOrder);
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

// 🚚 Fetch orders claimed by a driver
export const fetchDriverClaimedOrdersThunk = createAsyncThunk(
    "orderState/fetchDriverClaimedOrders",
    async (driverId: string, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/driver/${driverId}`);
            if (!response.ok) throw new Error("Could not fetch claimed orders.");
            const data = await response.json();
            return data.map(mapDbOrderToDeliveryOrder);
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

// 🔄 Generic thunk to update order status on backend
export const updateOrderStatusThunk = createAsyncThunk(
    "orderState/updateOrderStatus",
    async ({ orderId, status, commentaire_refus }: { orderId: string; status: string; commentaire_refus?: string }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/${orderId}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status, commentaire_refus })
            });
            if (!response.ok) throw new Error("Failed to update order status.");
            return await response.json();
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

// 🚚 Assign driver to order on backend
export const assignDriverToOrderThunk = createAsyncThunk(
    "orderState/assignDriver",
    async ({ orderId, driverId }: { orderId: string; driverId: string }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/${orderId}/assign-driver`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ driverId })
            });
            if (!response.ok) throw new Error("Failed to assign driver.");
            return await response.json();
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

// Keep cancelOrderThunk for backward compatibility
export const cancelOrderThunk = createAsyncThunk(
    "orderState/cancelOrder",
    async ({ orderId, commentaire_refus }: { orderId: string; commentaire_refus?: string }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/${orderId}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status: "CANCELLED",
                    commentaire_refus: commentaire_refus || "Cancelled"
                })
            });
            if (!response.ok) throw new Error("Failed to cancel order.");
            return await response.json();
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

export const approveLiquidationThunk = createAsyncThunk(
    "orderState/approveLiquidation",
    async ({ orderId, discountPercentage }: { orderId: string; discountPercentage: number }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/${orderId}/approve-liquidation`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ discountPercentage })
            });
            if (!response.ok) throw new Error("Failed to approve liquidation.");
            return await response.json();
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

// 🚫 CLIENT CANCELLATION OVERRIDE THUNK
// Uses the dedicated /client-cancel endpoint which:
// 1. Only allows cancellation when status is PENDING_REVIEW (STATE LOCKOUT)
// 2. Sets cancellationReason to 'Cancelled by Client during review window'
// 3. Emits Socket.io 'orderRemoved' event for instant UI updates
export const clientCancelOrderThunk = createAsyncThunk(
    "orderState/clientCancelOrder",
    async ({ orderId }: { orderId: string }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/${orderId}/client-cancel`, {
                method: "POST",
                headers: { "Content-Type": "application/json" }
            });
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.error || "Failed to cancel order via client override.");
            }
            return await response.json();
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

export const fetchActiveAdsThunk = createAsyncThunk(
    "orderState/fetchActiveAds",
    async (_, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/ads/active`);
            if (!response.ok) throw new Error("Could not fetch ads.");
            const data = await response.json();
            return data.ads || [];
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

export const fetchFailedDealsThunk = createAsyncThunk(
    "orderState/fetchFailedDeals",
    async (excludeClientId: string, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/orders/failed-deals?excludeClientId=${excludeClientId}`);
            if (!response.ok) throw new Error("Could not fetch deals.");
            const data = await response.json();
            return data.deals || [];
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

export const fetchMerchantOrdersThunk = createAsyncThunk(
    "orderState/fetchMerchantOrders",
    async (userId: string, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/merchants/merchant/${userId}`);
            if (!response.ok) throw new Error("Could not download merchant order history.");
            const data = await response.json();
            return data.map(mapDbOrderToDeliveryOrder);
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

const orderSlice = createSlice({
    name: "orderState",
    initialState,
    reducers: {
        removeOrder(state, action: PayloadAction<string>) {
            state.orders = state.orders.filter(o => o.id !== action.payload);
        },
        updateOrderStatus(state, action: PayloadAction<{ orderId: string; status?: OrderDbStatus; nextStatus?: OrderDbStatus; commentaire_refus?: string }>) {
            const { orderId, status, nextStatus, commentaire_refus } = action.payload;
            const finalStatus = status || nextStatus;
            const order = state.orders.find(o => o.id === orderId);
            if (order && finalStatus) {
                order.status = finalStatus;
                if (commentaire_refus) {
                    order.commentaire_refus = commentaire_refus;
                    order.cancellationReason = commentaire_refus;
                }
                if (finalStatus === OrderDbStatus.CANCELLED && !order.cancellationReason) {
                    order.cancellationReason = commentaire_refus || "Cancelled";
                }
            }
        },
        assignDriverToOrder(state, action: PayloadAction<{ orderId: string; driverId: string }>) {
            const { orderId, driverId } = action.payload;
            const order = state.orders.find(o => o.id === orderId);
            if (order) {
                order.driverId = driverId;
                // If currently WAITING_FOR_APPROVAL → WAITING_FOR_MERCHANT
                // If currently WAITING_FOR_DRIVER → PREPARING
                if (order.status === OrderDbStatus.WAITING_FOR_APPROVAL) {
                    order.status = OrderDbStatus.WAITING_FOR_MERCHANT;
                } else if (order.status === OrderDbStatus.WAITING_FOR_DRIVER) {
                    order.status = OrderDbStatus.PREPARING;
                }
            }
        },
        addToCart(state, action: PayloadAction<{
            storeId: string;
            storeName: string;
            storeNeighborhood: string;
            item: any;
            selectedOptions: SelectedOptionGroup[]
        }>) {
            const { storeId, storeName, item, selectedOptions } = action.payload;
            const cartItem: CartItem = {
                id: Math.random().toString(),
                itemId: item.id || item._id,
                storeId: storeId,
                storeName: storeName,
                name: item.name,
                nameAr: item.nameAr,
                basePrice: item.price,
                quantity: 1,
                selectedOptions,
                extraPricePerUnit: 0,
                finalPricePerUnit: item.price
            };
            state.cart.push(cartItem);
        },
        removeFromCart(state, action: PayloadAction<{ itemId: string }>) {
            const { itemId } = action.payload;
            const existingItem = state.cart.find(item => item.itemId === itemId);
            if (existingItem) {
                if (existingItem.quantity > 1) {
                    existingItem.quantity -= 1;
                } else {
                    state.cart = state.cart.filter(item => item.itemId !== itemId);
                }
            }
        },
        clearCart(state) {
            state.cart = [];
        },
        addNewOrder(state, action: PayloadAction<any>) {
            state.orders.push(action.payload);
        },
        // ── SURGICAL SOCKET UPDATES ──────────────────────
        // These reducers are dispatched by the WebSocket hook for targeted updates
        // instead of the heavy setOrders (full replace) approach.
        addOrder(state, action: PayloadAction<any>) {
            // Add a single new order to the front of the list
            // Used by 'newOrder' WebSocket event (merchant dashboard)
            // ── FIX: Map raw MongoDB order to DeliveryOrder format ──
            // The WebSocket sends raw MongoDB documents (with _id, merchant_id, etc.)
            // but the frontend expects DeliveryOrder format (with id, storeId, etc.)
            // Without mapping, the merchant orders page filter (o.storeId === targetStoreId)
            // won't match because the raw order has merchant_id instead of storeId.
            const rawOrder = action.payload;
            const mappedOrder = mapDbOrderToDeliveryOrder(rawOrder);
            const exists = state.orders.some(o => o.id === mappedOrder.id);
            if (!exists) {
                state.orders.unshift(mappedOrder);
            }
        },
        addAvailableOrder(state, action: PayloadAction<string>) {
            // Add an order ID to the available orders list
            // Used by 'orderAvailable' WebSocket event (driver feed)
            if (!state.availableOrders) state.availableOrders = [];
            if (!state.availableOrders.includes(action.payload)) {
                state.availableOrders.push(action.payload);
            }
        },
        removeAvailableOrder(state, action: PayloadAction<string>) {
            // Remove an order ID from the available orders list
            // Used by 'orderTaken' WebSocket event (driver feed)
            if (state.availableOrders) {
                state.availableOrders = state.availableOrders.filter(id => id !== action.payload);
            }
        },
        // 🔔 Notification actions
        addNotification(state, action: PayloadAction<Omit<Notification, 'id' | 'timestamp' | 'read'>>) {
            state.notifications.unshift({
                ...action.payload,
                id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                timestamp: Date.now(),
                read: false
            });
        },
        markNotificationRead(state, action: PayloadAction<string>) {
            const notif = state.notifications.find(n => n.id === action.payload);
            if (notif) notif.read = true;
        },
        clearNotifications(state) {
            state.notifications = [];
        },
        // 💬 Chat message surgical update
        // Dispatched by WebSocket 'newMessage' listener
        addMessage(state, action: PayloadAction<{ orderId: string; message: any; currentUserId?: string }>) {
            const { orderId, message, currentUserId } = action.payload;
            if (!state.chat) state.chat = {};
            if (!state.chat[orderId]) state.chat[orderId] = [];
            
            // Deduplicate to prevent double-pushing
            const exists = state.chat[orderId].some((m: any) =>
                (message._clientId && m._clientId === message._clientId) ||
                (m.timestamp === message.timestamp && m.sender === message.sender)
            );
            if (!exists) {
                state.chat[orderId].push(message);
                // Increment unread count ONLY if the message is from someone else
                if (message.sender !== currentUserId) {
                    if (!state.unreadChat) state.unreadChat = {};
                    state.unreadChat[orderId] = (state.unreadChat[orderId] || 0) + 1;
                }
            }
        },
        clearUnreadChat(state, action: PayloadAction<string>) {
            if (state.unreadChat) state.unreadChat[action.payload] = 0;
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase(submitNewOrderThunk.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(submitNewOrderThunk.fulfilled, (state, action) => {
                state.status = "succeeded";
                if (action.payload?.order) {
                    state.orders.push(action.payload.order);
                }
                state.cart = [];
            })
            .addCase(submitNewOrderThunk.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload as string;
            })
            .addCase(fetchUserOrdersThunk.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(fetchUserOrdersThunk.fulfilled, (state, action: PayloadAction<DeliveryOrder[]>) => {
                state.status = "succeeded";
                state.orders = action.payload;
            })
            .addCase(fetchUserOrdersThunk.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload as string;
            })
            .addCase(fetchMerchantOrdersThunk.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(fetchMerchantOrdersThunk.fulfilled, (state, action: PayloadAction<DeliveryOrder[]>) => {
                state.status = "succeeded";
                state.orders = action.payload;
            })
            .addCase(fetchMerchantOrdersThunk.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload as string;
            })
            // 🚚 Driver available orders - merge into existing orders
            .addCase(fetchDriverAvailableOrdersThunk.fulfilled, (state, action: PayloadAction<DeliveryOrder[]>) => {
                const incomingIds = new Set(action.payload.map(o => o.id));
                state.orders = state.orders.filter(o => !incomingIds.has(o.id));
                state.orders = [...state.orders, ...action.payload];
            })
            // 🚚 Driver claimed orders - merge into existing orders
            .addCase(fetchDriverClaimedOrdersThunk.fulfilled, (state, action: PayloadAction<DeliveryOrder[]>) => {
                const incomingIds = new Set(action.payload.map(o => o.id));
                state.orders = state.orders.filter(o => !incomingIds.has(o.id));
                state.orders = [...state.orders, ...action.payload];
            })
            .addCase(approveLiquidationThunk.fulfilled, (state, action) => {
                const updated = action.payload?.order ? mapDbOrderToDeliveryOrder(action.payload.order) : null;
                if (updated) {
                    state.orders = state.orders.map(o => o.id === updated.id ? updated : o);
                }
            });
    }
});

export const {
    removeOrder,
    updateOrderStatus,
    assignDriverToOrder,
    addToCart,
    clearCart,
    removeFromCart,
    addNewOrder,
    addOrder,
    addAvailableOrder,
    removeAvailableOrder,
    addNotification,
    markNotificationRead,
    clearNotifications,
    addMessage,
    clearUnreadChat,
} = orderSlice.actions;

export default orderSlice.reducer;

export const selectAllOrders = (state: RootState) => state.orderState?.orders || [];
export const selectCartItems = (state: RootState) => state.orderState?.cart || [];
export const selectOrderProcessingStatus = (state: RootState) => state.orderState?.status || "idle";
export const selectNotifications = (state: RootState) => state.orderState?.notifications || [];
export const selectChatMessages = (orderId: string) => (state: RootState) =>
    state.orderState?.chat?.[orderId] || [];
export const selectUnreadChat = (orderId: string) => (state: RootState) =>
    state.orderState?.unreadChat?.[orderId] || 0;

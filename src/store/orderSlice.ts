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
    driver?: {
        id?: string;
        firstName?: string;
        nom?: string;
        score_fiabilite?: number;
        successfulOrdersCount?: number;
        failedOrdersCount?: number;
    };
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
    availableOrders: string[]; // Order IDs available for drivers (surgical updates)
}

const initialState: OrderSliceState = {
    orders: [],
    cart: [],
    status: "idle",
    error: null,
    notifications: [],
    availableOrders: []
};

// Helper to map backend order to frontend DeliveryOrder
// Export so WebSocket hook can use it for real-time order mapping
export const mapDbOrderToDeliveryOrder = (dbOrder: any): DeliveryOrder => ({
    id: dbOrder._id || dbOrder.id,
    customerId: dbOrder.client_id,
    customerName: dbOrder.clientName || "Customer",
    customerPhone: dbOrder.deliveryOverride?.phoneNumber || "",
    storeId: dbOrder.merchant_id || dbOrder.storeId,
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
    driverId: dbOrder.livreur_id || dbOrder.driverId,
    createdAt: dbOrder.createdAt || new Date().toISOString(),
    customerTrustScore: dbOrder.customerTrustScore ?? dbOrder.clientTrustScore ?? undefined,
    cancellationReason: dbOrder.cancellationReason ?? dbOrder.commentaire_refus ?? undefined,
    googleMapsUrl: dbOrder.googleMapsUrl ?? undefined,
    dialerUrl: dbOrder.dialerUrl ?? undefined,
    latitude: dbOrder.latitude ?? undefined,
    longitude: dbOrder.longitude ?? undefined,
    markedAsFailedByClient: dbOrder.markedAsFailedByClient ?? undefined,
    driver: dbOrder.driver ? {
        id: dbOrder.driver._id || dbOrder.driver.id,
        firstName: dbOrder.driver.firstName,
        nom: dbOrder.driver.nom,
        score_fiabilite: dbOrder.driver.score_fiabilite,
        successfulOrdersCount: dbOrder.driver.successfulOrdersCount,
        failedOrdersCount: dbOrder.driver.failedOrdersCount,
    } : undefined,
});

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
        setOrders(state, action: PayloadAction<any[]>) {
            // REAL-TIME ORDER SYNC:
            // Called by the WebSocket hook when a 'stateUpdate' event is received.
            // Merges incoming orders into the Redux store, replacing existing orders
            // with matching IDs and adding new ones. This ensures the merchant dashboard
            // shows new orders in real-time without needing to poll.
            // ── FIX: Map raw MongoDB orders to DeliveryOrder format ──
            // The stateUpdate event sends raw MongoDB documents (with _id, merchant_id,
            // livreur_id, etc.) but the frontend expects DeliveryOrder format (with id,
            // storeId, driverId, etc.). Without mapping, filters like o.driverId won't match
            // because the raw order has livreur_id instead of driverId.
            const incomingOrders = action.payload.map(mapDbOrderToDeliveryOrder);
            const incomingIds = new Set(incomingOrders.map(o => o.id));
            // Remove stale orders that are no longer in the incoming set
            state.orders = state.orders.filter(o => !incomingIds.has(o.id));
            // Add incoming orders (already mapped to DeliveryOrder format)
            state.orders = [...state.orders, ...incomingOrders];
        },
        removeOrder(state, action: PayloadAction<string>) {
            // Immediately remove an order from the local state by ID
            // Used by the 'orderRemoved' WebSocket event for instant UI updates
            state.orders = state.orders.filter(o => o.id !== action.payload);
        },
        updateOrderStatus(state, action: PayloadAction<{ orderId: string; nextStatus: OrderDbStatus; commentaire_refus?: string }>) {
            const { orderId, nextStatus, commentaire_refus } = action.payload;
            const order = state.orders.find(o => o.id === orderId);
            if (order) {
                order.status = nextStatus;
                if (commentaire_refus) {
                    order.commentaire_refus = commentaire_refus;
                    order.cancellationReason = commentaire_refus;
                }
                if (nextStatus === OrderDbStatus.CANCELLED && !order.cancellationReason) {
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
            });
    }
});

export const {
    setOrders,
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
    clearNotifications
} = orderSlice.actions;

export default orderSlice.reducer;

export const selectAllOrders = (state: RootState) => state.orderState?.orders || [];
export const selectCartItems = (state: RootState) => state.orderState?.cart || [];
export const selectOrderProcessingStatus = (state: RootState) => state.orderState?.status || "idle";
export const selectNotifications = (state: RootState) => state.orderState?.notifications || [];

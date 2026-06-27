import { configureStore, createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { LanguageCode } from "../i18n";
import merchantReducer from "./merchantSlice";
import orderReducer from "./orderSlice";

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

export type ActiveRole = "CLIENT" | "MERCHANT" | "DRIVER" | "LIVREUR" | "ADMIN";

export interface SavedAddress {
  label: string;
  text: string;
  latitude: number;
  longitude: number;
}

export interface GeoLocation {
  address: string;
  latitude: number;
  longitude: number;
}

export interface UserProfile {
  id: string;
  nom: string;
  firstName: string;
  lastName: string;
  role: ActiveRole;
  profilePhoto: string | null;
  score_fiabilite: number;
  successfulOrdersCount: number;
  failedOrdersCount: number;
  defaultLocation?: GeoLocation;
  savedAddresses?: SavedAddress[];
  token?: string;
}

interface AuthSliceState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
}

const fetchWithTimeout = async (resource: string, options: RequestInit & { timeout?: number } = {}) => {
  const { timeout = 5000 } = options;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(resource, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
};

export const loginUserThunk = createAsyncThunk(
  "auth/loginUser",
  async (credentials: { nom: string; password: string }, { rejectWithValue }) => {
    try {
      const response = await fetchWithTimeout(`${API_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials)
      });
      const rawText = await response.text();
      let data;
      try { data = JSON.parse(rawText); } catch (e) {
        return rejectWithValue(`Server Response Error: ${rawText.substring(0, 80)}`);
      }
      if (!response.ok) return rejectWithValue(data.error || "Authentication verification rejected.");
      return data;
    } catch (err: any) {
      return rejectWithValue(err.message || "Network request failed.");
    }
  }
);

export const registerUserThunk = createAsyncThunk(
  "auth/registerUser",
  async (userData: { firstName: string; lastName: string; nom: string; password: string; role: ActiveRole }, { rejectWithValue }) => {
    try {
      const response = await fetchWithTimeout(`${API_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userData)
      });
      const rawText = await response.text();
      let data;
      try { data = JSON.parse(rawText); } catch (e) {
        return rejectWithValue(`Server Response Error: ${rawText.substring(0, 80)}`);
      }
      if (!response.ok) return rejectWithValue(data.error || "Account creation request failed.");
      return data;
    } catch (err: any) {
      return rejectWithValue(err.message || "Network request failed.");
    }
  }
);

export const fetchUserProfileThunk = createAsyncThunk(
  "auth/fetchUserProfile",
  async (userId: string, { rejectWithValue }) => {
    try {
      const response = await fetchWithTimeout(`${API_URL}/users/${userId}/profile`);
      if (!response.ok) throw new Error("Failed to fetch profile.");
      return await response.json();
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

const authSlice = createSlice({
  name: "authState",
  initialState: { user: null, isAuthenticated: false, status: "idle", error: null } as AuthSliceState,
  reducers: {
    logout(state) {
      state.user = null;
      state.isAuthenticated = false;
      state.status = "idle";
      state.error = null;
    },
    bypassAuthWithSandbox(state, action: PayloadAction<UserProfile>) {
      state.user = action.payload;
      state.isAuthenticated = true;
      state.status = "succeeded";
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUserThunk.pending, (state) => { state.status = "loading"; state.error = null; })
      .addCase(loginUserThunk.fulfilled, (state, action) => {
        state.status = "succeeded";
        // ── FIX: Store the token inside the user object ──
        // The backend returns { user: { id, nom, ... }, token }
        // We merge the token into the user object so it's accessible
        // via state.auth.user.token for WebSocket auth and API calls
        const userData = action.payload.user || {};
        state.user = {
          ...userData,
          token: action.payload.token || null,
        };
        state.isAuthenticated = true;
      })
      .addCase(loginUserThunk.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })
      .addCase(registerUserThunk.fulfilled, (state, action) => {
        state.status = "succeeded";
        // ── FIX: Same token merge for registration ──
        const userData = action.payload.user || {};
        state.user = {
          ...userData,
          token: action.payload.token || null,
        };
        state.isAuthenticated = true;
      })
      .addCase(fetchUserProfileThunk.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
        state.status = "succeeded";
      });
  }
});


// Example of an optimized AsyncThunk payload structure to match your backend expectations:
export const submitNewOrderThunk = createAsyncThunk(
  "app/submitOrder",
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

// =========================================================
// UPDATED DATA INTERFACES WITH OPTIONAL CUSTOMIZATION
// =========================================================
export interface SelectedOptionVal { name: string; price: number; }
export interface SelectedOptionGroup { groupName: string; selected: SelectedOptionVal[]; }

export interface CartItem {
  id: string; itemId: string; name: string; nameAr: string; basePrice: number;
  quantity: number; selectedOptions: SelectedOptionGroup[]; extraPricePerUnit: number; finalPricePerUnit: number;
}

export interface CustomOptionValue {
  name: string;
  price: number;
}

export interface ProductCustomizationField {
  id: string;
  groupName: string; // Changed from title -> groupName
  type: string;      // Changed from isRequired/isMultiSelect boolean combination -> string type
  items: CustomOptionValue[];
}

export interface TraditionalMenuItem {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  price: number;            // This serves as the actual active offered price
  oldPrice?: number;        // Used to determine markdown ratio percentages automatically
  discountPercentage: number; // Automatically evaluated value
  isAvailable: boolean;       // Active state toggle
  quantity: number;         // Remaining stock counts
  image: string;            // Product profile image source URI string
  bgImage: string;          // Individual item card backdrop setup URI
  rating: number;           // Calculated star rating from evaluation array
  reviewsCount: number;
  options?: ProductCustomizationField[];
}

export interface TraditionalStore {
  id: string;
  ownerId: string;          // Verified identity linkage map matching user state profile entries
  name: string;
  nameAr: string;
  category: string;
  city: string;
  neighborhood: string;
  description: string;

  deliveryTime: string; // Format: "15-30 min

  image: string;            // Store Profile image URI source address
  bgImage: string;          // Store Background banner container backdrop image address
  rating: number;           // Aggregated user score value map counters
  reviewsCount: number;
  menu: TraditionalMenuItem[];
}

export interface DeliveryOrder {
  id: string; customerId: string; customerName: string; customerPhone: string;
  storeId: string; storeName: string; storeNeighborhood: string; deliveryLandmark: string;
  items: { itemId: string; name: string; quantity: number; price: number; optionsSummary?: string }[];
  subtotal: number; deliveryFee: number; total: number; status: OrderDbStatus; driverId?: string;
  createdAt: string | number | Date;
  acceptedAt?: string | number | Date;
  clientFault?: boolean;
  commentaire_refus?: string;
  // New fields for failed-by-client pipeline
  cancellationReason?: string;
  markedAsFailedByClient?: boolean;
  // Client trust score for merchant display
  customerTrustScore?: number;
  // Delivery override coordinates
  deliveryOverride?: {
    phoneNumber?: string;
    addressText?: string;
    latitude?: number;
    longitude?: number;
  };
  latitude?: number;
  longitude?: number;
  // Deep-link navigation strings
  googleMapsUrl?: string;
  dialerUrl?: string;
  // Driver metadata (populated from backend)
  driver?: {
    id?: string;
    firstName?: string;
    nom?: string;
    score_fiabilite?: number;
    successfulOrdersCount?: number;
    failedOrdersCount?: number;
  };
}

interface AppSliceState {
  language: LanguageCode;
  selectedRole: ActiveRole;
  driverOnline: boolean;
  stores: TraditionalStore[];
  cart: CartItem[];
  // Trust scores
  clientTrustScore: number;
  driverTrustScore: number;
}

const appSlice = createSlice({
  name: "appState",
  initialState: {
    language: "EN",
    selectedRole: "CLIENT",
    driverOnline: true,
    stores: [], // Default clean database array list for merchants initialization tracking rules
    cart: [],
    clientTrustScore: 100,
    driverTrustScore: 100
  } as AppSliceState,
  reducers: {
    setLanguage(state, action: PayloadAction<LanguageCode>) { state.language = action.payload; },
    setSelectedRole(state, action: PayloadAction<ActiveRole>) { state.selectedRole = action.payload; },
    toggleDriverOnline(state) { state.driverOnline = !state.driverOnline; },

    // SAFE MUTATION ACTIONS FREE FROM OBJECT DECORATION PROPERTY ERRORS
    createMerchantStore(state, action: PayloadAction<TraditionalStore>) {
      state.stores.push(action.payload);
    },
    addNewProductToMenu(state, action: PayloadAction<{ storeId: string; product: TraditionalMenuItem }>) {
      const matchedStore = state.stores.find(s => s.id === action.payload.storeId);
      if (matchedStore) {
        matchedStore.menu.push(action.payload.product);
      }
    },
    toggleProductAvailability(state, action: PayloadAction<{ storeId: string; menuItemId: string }>) {
      const { storeId, menuItemId } = action.payload;
      const store = state.stores.find(s => s.id === storeId);
      if (store) {
        const item = store.menu.find(m => m.id === menuItemId);
        if (item) item.isAvailable = !item.isAvailable;
      }
    },
    addToCart(state, action: PayloadAction<{ storeId: string; storeName: string; storeNeighborhood: string; item: TraditionalMenuItem; selectedOptions: SelectedOptionGroup[] }>) {
      const { storeId, storeName, storeNeighborhood, item, selectedOptions } = action.payload;
      const cartItem: CartItem = {
        id: Math.random().toString(),
        itemId: item.id,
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
    // Trust score actions
    decreaseClientTrustScore(state) {
      state.clientTrustScore = Math.max(0, state.clientTrustScore - 25);
    },
    decreaseDriverTrustScore(state) {
      state.driverTrustScore = Math.max(0, state.driverTrustScore - 25);
    }
  }
});

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    app: appSlice.reducer,
    merchant: merchantReducer,
    orderState: orderReducer,
  }
});

export const {
  setLanguage,
  setSelectedRole,
  toggleDriverOnline,
  createMerchantStore,
  addNewProductToMenu,
  toggleProductAvailability,
  addToCart,
  decreaseClientTrustScore,
  decreaseDriverTrustScore
} = appSlice.actions;

export const { logout, bypassAuthWithSandbox } = authSlice.actions;

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const selectLanguage = (state: RootState) => state.app.language;
export const selectActiveRole = (state: RootState) => state.auth.user?.role || state.app.selectedRole;
export const selectAuthStatus = (state: RootState) => state.auth.status;
export const selectAuthError = (state: RootState) => state.auth.error;
export const selectStores = (state: RootState) => state.app.stores;
export const selectDriverOnlineStatus = (state: RootState) => state.app.driverOnline;
export const selectClientTrustScore = (state: RootState) => state.app.clientTrustScore;
export const selectDriverTrustScore = (state: RootState) => state.app.driverTrustScore;
export const selectCurrentUser = (state: RootState) => state.auth.user;

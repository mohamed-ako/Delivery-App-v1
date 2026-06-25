import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { RootState } from "./store";

const API_URL = "https://sip-splinter-velcro.ngrok-free.dev/api";

export interface CustomOptionValue {
    name: string;
    price: number;
}

export interface ProductCustomizationField {
    id: string;
    groupName: string;
    type: string;
    items: CustomOptionValue[];
}

export interface TraditionalMenuItem {
    id: string;
    _id?: string;
    name: string;
    nameAr: string;
    description: string;
    price: number;
    oldPrice?: number;
    discountPercentage: number;
    isAvailable: boolean;
    quantity: number;
    image: string;
    bgImage: string;
    rating: number;
    reviewsCount: number;
    options?: ProductCustomizationField[];
}

export interface TraditionalStore {
    id: string;
    _id?: string;
    ownerId: string;
    name: string;
    category: string;
    city: string;
    neighborhood: string;
    description: string;
    image: string;
    bgImage: string;
    phone: string;
    deliveryTime: string;
    deliveryFee: number;
    rating: number;
    reviewsCount: number;
    isValidatedByAdmin: boolean;
    location?: {
        latitude: number;
        longitude: number;
    };
    menu: TraditionalMenuItem[];
}

interface MerchantSliceState {
    stores: TraditionalStore[];
    status: "idle" | "loading" | "succeeded" | "failed";
    error: string | null;
}

const initialState: MerchantSliceState = {
    stores: [],
    status: "idle",
    error: null,
};

export const createMerchantStoreThunk = createAsyncThunk(
    "merchantState/createMerchantStore",
    async (formData: FormData, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/merchants`, {
                method: "POST",
                body: formData
            });
            const data = await response.json();
            if (!response.ok) return rejectWithValue(data.error || "Failed to persist store.");
            const coords = data.location?.coordinates;
            return {
                id: data._id,
                ownerId: data.user_id,
                name: data.name,
                category: data.type || "General",
                city: data.city || "Al Hoceima",
                neighborhood: data.address || "Center Zone",
                phone: data.phone || "",
                deliveryTime: data.deliveryTime || "",
                deliveryFee: data.deliveryFee || 0,
                description: data.description || "",
                image: data.image || "",
                bgImage: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600",
                rating: data.rating || 5.0,
                reviewsCount: data.reviewsCount || 0,
                isValidatedByAdmin: data.isValidatedByAdmin || false,
                location: coords ? { latitude: coords[1], longitude: coords[0] } : undefined,
                menu: data.menu || []
            } as TraditionalStore;
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

export const fetchMerchantStoresThunk = createAsyncThunk(
    "merchantState/fetchMerchantStores",
    async (userId: string, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/merchants/owner/${userId}`);
            const data = await response.json();
            if (!response.ok) return rejectWithValue("Failed to sync records.");
            return data.map((d: any) => {
                const coords = d.location?.coordinates;
                return {
                    id: d._id,
                    ownerId: d.user_id || null,
                    name: d.name,
                    category: d.type || "General",
                    phone: d.phone || "",
                    city: d.city || "Al Hoceima",
                    deliveryTime: d.deliveryTime || "",
                    deliveryFee: d.deliveryFee || 0,
                    neighborhood: d.address || "Center Zone",
                    description: d.description || "",
                    image: d.image || "",
                    bgImage: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600",
                    rating: d.rating || 5.0,
                    reviewsCount: d.reviewsCount || 0,
                    isValidatedByAdmin: d.isValidatedByAdmin !== undefined ? d.isValidatedByAdmin : true,
                    location: coords ? { latitude: coords[1], longitude: coords[0] } : undefined,
                    menu: d.menu || d.items || []
                };
            }) as TraditionalStore[];
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

export const updateMerchantStoreThunk = createAsyncThunk(
    "merchantState/updateMerchantStore",
    async ({ id, formData }: { id: string; formData: FormData }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/merchants/${id}`, {
                method: "PATCH",
                body: formData
            });
            const data = await response.json();
            if (!response.ok) return rejectWithValue(data.error || "Failed to update profile.");
            const coords = data.location?.coordinates;
            return {
                id: data._id,
                ownerId: data.user_id,
                phone: data.phone || "",
                name: data.name,
                category: data.type || "General",
                city: data.city || "Al Hoceima",
                deliveryTime: data.deliveryTime || "",
                deliveryFee: data.deliveryFee || 0,
                neighborhood: d.address || "Center Zone",
                description: data.description || "",
                image: data.image || "",
                bgImage: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600",
                rating: data.rating || 5.0,
                reviewsCount: data.reviewsCount || 0,
                isValidatedByAdmin: data.isValidatedByAdmin || false,
                location: coords ? { latitude: coords[1], longitude: coords[0] } : undefined,
                menu: data.menu || []
            } as TraditionalStore;
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);


export const fetchAllStoresThunk = createAsyncThunk(
    "merchantState/fetchAllStores",
    async (_, { rejectWithValue }) => {
        try {
            console.log("📡 Sending request to backend...");
            const response = await fetch(`${API_URL}/merchants/all`);
            const data = await response.json();

            console.log("📥 Raw Backend Data Received:", data); // Add this line!
            return data;
        } catch (error: any) {
            console.error("❌ Network Fetch Error:", error.message);
            return rejectWithValue(error.message);
        }
    }
);

// export const fetchMerchantOrdersThunk = createAsyncThunk(
//     "orderState/fetchMerchantOrders",
//     async (userId: string, { rejectWithValue }) => {
//         try {
//             // Ensure this URL endpoint structural template matches Option B:
//             const response = await fetch(`${API_URL}/orders/merchant/${userId}`);

//             const data = await response.json();
//             if (!response.ok) return rejectWithValue(data.error || "Failed to fetch orders.");
//             return data;
//         } catch (err: any) {
//             return rejectWithValue(err.message);
//         }
//     }
// );

const normalizeOptions = (rawOptions: any[]): any[] => {
    if (!Array.isArray(rawOptions)) return [];
    return rawOptions.map((group: any) => {
        let type = 'RADIO';
        if (group.type === 'CHECKBOX' || group.type === 'required-multiple' || group.type === 'optional-multiple') {
            type = 'CHECKBOX';
        } else if (group.type === 'RADIO' || group.type === 'required-single' || group.type === 'optional-single') {
            type = 'RADIO';
        }
        if (group.isRequired && group.isMultiSelect) type = 'CHECKBOX';
        else if (group.isRequired) type = 'RADIO';
        else if (group.isMultiSelect) type = 'CHECKBOX';

        const groupName = group.groupName || group.title || 'Options';
        const rawItems = group.items || group.values || [];
        const items = rawItems.map((item: any) => ({
            name: item.name || '',
            price: typeof item.price === 'number' ? item.price : Number(item.price) || 0
        }));

        return { groupName, type, values: items, items };
    });
};



export const addProductToMenuThunk = createAsyncThunk(
    "merchantState/addProduct",
    async ({ shopId, formData }: { shopId: string; formData: FormData }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/merchants/${shopId}/products`, {
                method: "POST",
                body: formData
            });

            const data = await response.json();
            if (!response.ok) return rejectWithValue(data.error || "Failed to save product.");

            // Normalize options of the returned product
            if (data.options) {
                data.options = normalizeOptions(data.options);
            }

            return { shopId, product: data };
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

export const updateProductInMenuThunk = createAsyncThunk(
    "merchantState/updateProduct",
    async ({ shopId, productId, formData }: { shopId: string; productId: string; formData: FormData }, { rejectWithValue }) => {
        try {
            // FIXED: Removed all stray blank spaces around the slashes
            const response = await fetch(`${API_URL}/merchants/${shopId}/products/${productId}`, {
                method: "PATCH",
                body: formData
            });

            if (!response.ok) {
                const errorText = await response.text();
                try {
                    const errorJson = JSON.parse(errorText);
                    return rejectWithValue(errorJson.error || "Failed to update product details.");
                } catch {
                    return rejectWithValue(`Server Error(${response.status}): ${errorText.substring(0, 200)}`);
                }
            }
            const data = await response.json();
            const product = data.product || data;
            if (product && product.options) product.options = normalizeOptions(product.options);
            return { shopId, product };
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);
export const deleteProductFromMenuThunk = createAsyncThunk(
    "merchantState/deleteProduct",
    async ({ shopId, productId }: { shopId: string; productId: string }, { rejectWithValue }) => {
        try {
            const response = await fetch(`${API_URL}/merchants/${shopId}/products/${productId}`, {
                method: "DELETE"
            });

            if (!response.ok) {
                const errorText = await response.text();
                return rejectWithValue(`Delete Error: ${errorText.substring(0, 100)}`);
            }

            return { shopId, productId };
        } catch (err: any) {
            return rejectWithValue(err.message);
        }
    }
);

const merchantSlice = createSlice({
    name: "merchantState",
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(fetchMerchantStoresThunk.fulfilled, (state, action) => {
                state.stores = action.payload;
                state.status = "succeeded";
            })
            .addCase(createMerchantStoreThunk.fulfilled, (state, action) => {
                state.stores.push(action.payload);
            })
            .addCase(updateMerchantStoreThunk.fulfilled, (state, action) => {
                const index = state.stores.findIndex(s => s.id === action.payload.id);
                if (index !== -1) state.stores[index] = action.payload;
            })
            .addCase(addProductToMenuThunk.fulfilled, (state, action) => {
                const { shopId, product } = action.payload;
                const shop = state.stores.find(s => s.id === shopId);
                if (shop) {
                    if (!shop.menu) shop.menu = [];
                    shop.menu.push(product);
                }
            })
            .addCase(updateProductInMenuThunk.fulfilled, (state, action) => {
                const { shopId, product } = action.payload;
                const shop = state.stores.find(s => s.id === shopId || s._id === shopId);
                if (shop && shop.menu) {
                    const index = shop.menu.findIndex((item: any) => {
                        const currentId = item.id || item._id;
                        const targetId = product.id || product._id;
                        return currentId && targetId && currentId.toString() === targetId.toString();
                    });
                    if (index !== -1) shop.menu[index] = product;
                }
            })
            .addCase(deleteProductFromMenuThunk.fulfilled, (state, action) => {
                const { shopId, productId } = action.payload;
                const shop = state.stores.find(s => s.id === shopId);
                if (shop && shop.menu) {
                    shop.menu = shop.menu.filter((item) => {
                        const currentId = item.id || item._id;
                        return currentId !== productId;
                    });
                }
            }).addCase(fetchAllStoresThunk.pending, (state) => {
                // Optional: set a loading status here if needed
            })
            .addCase(fetchAllStoresThunk.fulfilled, (state, action) => {
                console.log("💾 Writing payload into Redux Toolkit state:", action.payload);
                // FIXED: Ensure this variable precisely matches what your selectStores hook pulls
                state.stores = action.payload;
            })
            .addCase(fetchAllStoresThunk.rejected, (state, action) => {
                console.error("❌ Redux Action Rejected:", action.payload);
            });
    }
});
export const selectMerchantStore = (state: RootState) => {
    return state.merchant.stores[0] || null;
};
export const selectMerchantStoreByUserId = (userId: string) => (state: RootState) => {
    return state.merchant.stores.find(store => store.ownerId === userId) || null;
};
export default merchantSlice.reducer;
export const selectStores = (state: RootState) => state.merchant.stores;
export const selectMerchantStatus = (state: RootState) => state.merchant.status;
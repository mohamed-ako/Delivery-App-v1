import mongoose, { Schema, Document } from "mongoose";

// 1. User Schema Definition
export interface IUser extends Document {
  nom: string;
  phone_number: string;
  is_verified: boolean;
  role: "CLIENT" | "LIVREUR" | "MERCHANT" | "ADMIN";
  password?: string;
  score_fiabilite: number; // starts at 100, drops by 25% on delivery faux bonds
}

export const UserSchema: Schema = new Schema(
  {
    nom: { type: String, required: true },
    phone_number: { type: String, required: true, unique: true },
    is_verified: { type: Boolean, default: false },
    role: { type: String, enum: ["CLIENT", "LIVREUR", "MERCHANT", "ADMIN"], default: "CLIENT" },
    password: { type: String },
    score_fiabilite: { type: Number, default: 100, min: 0, max: 100 },
  },
  { timestamps: true }
);

// 2. Reviews Sub-document
export interface IReview {
  customer_name: string;
  star_rating: number; // 1-5 stars
  review_text: string;
  timestamp: Date;
}

const ReviewSchema = new Schema({
  customer_name: { type: String, required: true },
  star_rating: { type: Number, required: true, min: 1, max: 5 },
  review_text: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
});

// 3. Driver/Livreur Schema Definition
export interface IDriver extends Document {
  userId: mongoose.Types.ObjectId;
  average_rating: number;
  reviews: IReview[];
  current_location: {
    lat: number;
    lng: number;
  };
  online_status: boolean;
  earnings: number;
}

export const DriverSchema: Schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    average_rating: { type: Number, default: 5 },
    reviews: [ReviewSchema],
    current_location: {
      lat: { type: Number, default: 33.5731 }, // Casablanca default
      lng: { type: Number, default: -7.5898 },
    },
    online_status: { type: Boolean, default: false },
    earnings: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// 4. Merchant/Hanout Schema Definition
export interface IMerchant extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  type: string;
  image: string;
  allow_flash_fallback: boolean; // config flag: false triggers returned store + driver out-of-pocket payout
  flash_discount_percentage: number; // default: 40% discount on flash deals
  average_rating: number;
  reviews: IReview[];
}

export const MerchantSchema: Schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true },
    type: { type: String, required: true },
    image: { type: String },
    allow_flash_fallback: { type: Boolean, default: true },
    flash_discount_percentage: { type: Number, default: 40 },
    average_rating: { type: Number, default: 5 },
    reviews: [ReviewSchema],
  },
  { timestamps: true }
);

// 5. Product Schema Definition
export interface IProduct extends Document {
  merchantId: mongoose.Types.ObjectId;
  name: string;
  nameAr?: string;
  price: number;
  description: string;
  options: Array<{
    title: string;
    choices: Array<{ name: string; price: number }>;
  }>;
  average_rating: number;
  reviews: IReview[];
}

export const ProductSchema: Schema = new Schema(
  {
    merchantId: { type: Schema.Types.ObjectId, ref: "Merchant", required: true },
    name: { type: String, required: true },
    nameAr: { type: String },
    price: { type: Number, required: true },
    description: { type: String },
    options: [
      {
        title: { type: String },
        choices: [{ name: String, price: Number }],
      },
    ],
    average_rating: { type: Number, default: 5 },
    reviews: [ReviewSchema],
  },
  { timestamps: true }
);

// 6. Order Schema Definition
export interface IOrder extends Document {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  storeId: string;
  storeName: string;
  storeNeighborhood: string;
  deliveryLandmark: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  items: Array<{
    itemId: string;
    name: string;
    quantity: number;
    price: number;
  }>;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: string;
  driverId?: string;
  is_flash: boolean;
  price_flash?: number;
  commentaire_refus?: string;
  date_refus?: Date;
  taux_reduction: number;
  driver_compensation_payout?: number; // Out of pocket compensations
}

export const OrderSchema: Schema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    customerId: { type: String, required: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    storeId: { type: String, required: true },
    storeName: { type: String, required: true },
    storeNeighborhood: { type: String, required: true },
    deliveryLandmark: { type: String, required: true },
    coordinates: {
      lat: { type: Number, default: 33.5731 },
      lng: { type: Number, default: -7.5898 },
    },
    items: [
      {
        itemId: { type: String, required: true },
        name: { type: String, required: true },
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
      },
    ],
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, required: true },
    total: { type: Number, required: true },
    status: {
      type: String,
      enum: [
        "PENDING",
        "ACCEPTED_BY_MERCHANT",
        "PREPARING",
        "READY_FOR_PICKUP",
        "ASSIGNED_TO_DRIVER",
        "DELIVERING",
        "DELIVERED",
        "CANCELLED",
        "VENTE_FLASH",
        "RETURNED_TO_STORE",
      ],
      default: "PENDING",
    },
    driverId: { type: String },
    is_flash: { type: Boolean, default: false },
    price_flash: { type: Number },
    commentaire_refus: { type: String },
    date_refus: { type: Date },
    taux_reduction: { type: Number, default: 0 },
    driver_compensation_payout: { type: Number },
  },
  { timestamps: true }
);

// 7. Global Config Schema Definition (Controlled by Admin settings)
export interface IGlobalConfig extends Document {
  admin_driver_fallback_payout_rate: number; // default: 0.60 (60% pay on return to store)
}

export const GlobalConfigSchema: Schema = new Schema(
  {
    admin_driver_fallback_payout_rate: { type: Number, default: 0.6 },
  },
  { timestamps: true }
);

// Compile MongoDB Models
export const MongoUser = mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
export const MongoDriver = mongoose.models.Driver || mongoose.model<IDriver>("Driver", DriverSchema);
export const MongoMerchant = mongoose.models.Merchant || mongoose.model<IMerchant>("Merchant", MerchantSchema);
export const MongoProduct = mongoose.models.Product || mongoose.model<IProduct>("Product", ProductSchema);
export const MongoOrder = mongoose.models.Order || mongoose.model<IOrder>("Order", OrderSchema);
export const MongoGlobalConfig = mongoose.models.GlobalConfig || mongoose.model<IGlobalConfig>("GlobalConfig", GlobalConfigSchema);

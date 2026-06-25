/**
 * Types and Enums for the Moroccan Delivery Expo Go Application
 * Conforms to PostgreSQL database constraints and Moroccan local landmarks context.
 */

// User Roles (PostgreSQL Enum: user_role)
export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  DRIVER = 'DRIVER',
  STORE = 'STORE',
  ADMIN = 'ADMIN',
}

// Order Status values (PostgreSQL Enum: order_status)
export enum OrderStatus {
  PENDING = 'PENDING',        // Placed by customer, waiting for merchant acceptance
  ACCEPTED = 'ACCEPTED',      // Merchant accepted, about to prepare
  PREPARING = 'PREPARING',    // Merchant is preparing the traditional meal/items
  READY = 'READY',            // Food is ready; waiting for driver to pick up
  PICKED_UP = 'PICKED_UP',    // Livreur picked it up, on the way to the customer landmark
  DELIVERED = 'DELIVERED',    // Safely delivered, cash in Dirhams received
  CANCELLED = 'CANCELLED',    // Order cancelled
  VENTE_FLASH = 'VENTE_FLASH', // order becomes flash sale due to customer no-show
  RETURNED_TO_STORE = 'RETURNED_TO_STORE', // order physically returned back, driver paid out-of-pocket
}

export interface IReview {
  customer_name: string;
  star_rating: number;
  review_text: string;
  timestamp: string;
}

export interface MenuItem {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  price: number; // in MAD (DH)
  average_rating?: number;
  reviews?: IReview[];
}

export interface Store {
  id: string;
  name: string;
  nameAr: string;
  category: string;
  city: string;
  neighborhood: string;
  imagePlaceholderColor: string;
  menu: MenuItem[];
  image?: string;
  allow_flash_fallback?: boolean; // false = physically return to store
  flash_discount_percentage?: number; // fallback discount rate
  average_rating?: number;
  reviews?: IReview[];
}

export interface OrderLineItem {
  itemId: string;
  name: string;
  quantity: number;
  price: number; // in MAD
}

export interface DeliveryOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  storeId: string;
  storeName: string;
  storeNeighborhood: string;
  deliveryLandmark: string; // The Moroccan landmark description
  coordinates?: {
    lat: number;
    lng: number;
  };
  items: OrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  total: number; // in MAD (Cash Only)
  status: OrderStatus;
  driverId?: string; // Assigned livreur
  is_flash?: boolean;
  price_flash?: number;
  commentaire_refus?: string;
  date_refus?: string;
  taux_reduction?: number;
  driver_compensation_payout?: number;
  createdAt: string;
  updatedAt: string;
  // Post-delivery ratings completed flags
  ratingsSubmitted?: boolean;
}

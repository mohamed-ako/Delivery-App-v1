/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  motion, 
  AnimatePresence 
} from "motion/react";
import { 
  Smartphone, 
  ChefHat, 
  Bike, 
  User, 
  ShoppingBag, 
  Clock, 
  MapPin, 
  Phone, 
  FileText, 
  Copy, 
  Check, 
  HelpCircle, 
  CreditCard, 
  Info,
  DollarSign,
  Undo2,
  Calendar,
  Layers,
  ChevronRight,
  Sparkles,
  Map,
  X,
  AlertCircle,
  Sliders
} from "lucide-react";

import { UserRole, OrderStatus, MenuItem, Store, DeliveryOrder, OrderLineItem, IReview } from "./react-native/types";
import { translations, LanguageCode } from "./i18n";

// Traditional Moroccan mock shops mapped for the interactive web simulation
const MOROCCAN_STORES: Store[] = [
  {
    id: "store_1",
    name: "Tajine & Co (Chez L-Haj)",
    nameAr: "طاجين وبسطيلة عند الحاج",
    category: "Moroccan Gastronomy",
    city: "Casablanca",
    neighborhood: "Maârif",
    image: "https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&w=150&q=80",
    imagePlaceholderColor: "from-orange-500 to-amber-600",
    allow_flash_fallback: true,
    flash_discount_percentage: 40,
    average_rating: 4.8,
    reviews: [
      { customer_name: "Yassine", star_rating: 5, review_text: "Tajine Beef is magnificent! Extra prunes make it perfect.", timestamp: "2026-06-13" },
      { customer_name: "Khadija F.", star_rating: 4, review_text: "Pastilla was perfect, but tea took a few minutes. Recommended!", timestamp: "2026-06-12" }
    ],
    menu: [
      { id: "m1", name: "Tajine Beef & Prunes", nameAr: "طاجين لحم بالبرقوق", description: "Slow-cooked beef with caramelized prunes, toasted almonds, and sesame seeds", price: 65, average_rating: 4.9, reviews: [{ customer_name: "Tariq", star_rating: 5, review_text: "Perfect recipe!", timestamp: "2026-06-11" }] },
      { id: "m2", name: "Couscous Royal (Seven Veg)", nameAr: "كسكس ملكي بسبع خضاري", description: "Traditional Friday couscous with vegetables, beef, & sweet tfaya caramel onions", price: 75, average_rating: 4.7 },
      { id: "m3", name: "Chicken Pastilla", nameAr: "بسطيلة الدجاج باللوز", description: "Crispy warqa sheets filled with spiced saffron chicken, honeyed almonds, and cinnamon powder", price: 80, average_rating: 4.8 },
    ],
  },
  {
    id: "store_2",
    name: "Pâtisserie Ghazala",
    nameAr: "حلويات الغزالة التقليدية",
    category: "Moroccan Sweets & Bakery",
    city: "Marrakech",
    neighborhood: "Medina",
    image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=150&q=80",
    imagePlaceholderColor: "from-amber-500 to-yellow-600",
    allow_flash_fallback: true,
    flash_discount_percentage: 35,
    average_rating: 4.9,
    reviews: [
      { customer_name: "Nabil Marrakech", star_rating: 5, review_text: "Best Gazelle horns in town. Very fresh!", timestamp: "2026-06-14" }
    ],
    menu: [
      { id: "m4", name: "Almond Gazelle Horns (6pc)", nameAr: "كعب الغزال باللوز", description: "Authentic Kaab el Ghazal filled with pure almond paste and orange blossom spray", price: 45, average_rating: 5.0 },
      { id: "m5", name: "Fresh Mint Tea (Berrad)", nameAr: "براد أتاي مغربي منعنع", description: "Traditional silver pot of hot tea with green gunpowder leaves, fresh naana mint & sugar", price: 15, average_rating: 4.8 },
      { id: "m6", name: "Sfenj & Mahrsh (Platter)", nameAr: "سفنج وحرشة بلدية", description: "Freshly fried Moroccan donuts and semolina flatbreads served with raw honey & ghee butter", price: 25, average_rating: 4.7 },
    ],
  },
  {
    id: "store_3",
    name: "Hanout Moulay Driss",
    nameAr: "محل مولاي ادريس للمواد الغذائية",
    category: "Local Grocer & Provisions",
    city: "Fes",
    neighborhood: "Bab Boujloud",
    image: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=150&q=80",
    imagePlaceholderColor: "from-emerald-600 to-teal-700",
    allow_flash_fallback: false, // will experience out of pocket delivery returns payout
    flash_discount_percentage: 50,
    average_rating: 4.7,
    reviews: [
      { customer_name: "Mehdi", star_rating: 4, review_text: "Amlou is pure. High quality argan oil used.", timestamp: "2026-06-10" }
    ],
    menu: [
      { id: "m7", name: "Amlou jar (Pure Almonds)", nameAr: "قرعة أملو لوز بلدي", description: "Genuine Moroccan liquid paste of almonds, unrefined cold-pressed argan oil, and honey", price: 95, average_rating: 4.9 },
      { id: "m8", name: "Olive Oil Bni Mellal (1L)", nameAr: "زيت زيتون بني ملال", description: "Extra virgin olive oil cold-pressed from premium Moroccan groves", price: 85, average_rating: 4.6 },
      { id: "m9", name: "Traditional Jben Cheese", nameAr: "جبن مغربي بلدي", description: "Fresh local goat cheese wrapped in handmade palm fronds", price: 20, average_rating: 4.7 },
    ],
  },
];

// Pre-defined code file content to show to the developer in the inspect code sidebar tabs
// Pre-defined code file content to show to the developer in the inspect code sidebar tabs
const CODE_FILES: Record<string, string> = {
  "src/theme.ts": `/**
 * Global Color Theme Variables
 * src/theme.ts
 */

export const THEME = {
  colors: {
    primary: "#059669",      // Emerald Green
    primaryLight: "#10B981", // Light Emerald
    primaryDark: "#047857",  // Dark Emerald
    secondary: "#EA580C",    // Moroccan Orange
    secondaryLight: "#F97316",
    background: "#F9FAFB",   // Off-White
    surface: "#FFFFFF",      // Pure White
    textPrimary: "#111827",  // Dark Slate
    textSecondary: "#4B5563",// Medium Slate
    textLight: "#9CA3AF",    // Light Gray
    border: "#E5E7EB",       // Cool Gray Border
    error: "#DC2626",        // Red Accent
    alertBg: "#FEF2F2",
    successBg: "#ECFDF5",
    warningBg: "#FFFBEB",
    warning: "#F59E0B",
    info: "#3B82F6",
    infoBg: "#EFF6FF",
    gold: "#D97706"
  },
  spacing: {
    xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, huge: 32,
  },
  borderRadius: {
    xs: 4, sm: 8, md: 12, lg: 16, xl: 20, full: 9999,
  },
  typography: {
    fontSans: "Space Grotesk",
    fontDisplay: "Outfit",
    fontMono: "JetBrains Mono"
  },
  shadows: {
    light: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
    medium: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
    bold: "0px 4px 0px 0px rgba(0,0,0,1)",
    heavy: "0px 8px 0px 0px rgba(0,0,0,1)",
  }
} as const;

export default THEME;`,

  "src/i18n.ts": `/**
 * Multi-Language Translation Dictionary
 * src/i18n.ts
 */

export type LanguageCode = "EN" | "FR" | "AR";

export interface Translations {
  discoverStores: string;
  landmarkAddress: string;
  cashOnDelivery: string;
  orderStatus: string;
  cart: string;
  addToCart: string;
  placeOrder: string;
  landmarkPlaceholder: string;
  customerName: string;
  customerPhone: string;
  subtotal: string;
  deliveryFee: string;
  total: string;
  unauthorized: string;
  pending: string;
  acceptedByMerchant: string;
  preparing: string;
  readyForPickup: string;
  assignedToDriver: string;
  inDelivery: string;
  delivered: string;
  cancelled: string;
  customization: string;
  chooseOptions: string;
  totalPrice: string;
  selectRole: string;
  activeOrders: string;
  noOrders: string;
  startPreparing: string;
  markReady: string;
  acceptDelivery: string;
  confirmDelivered: string;
  deliverTo: string;
  distance: string;
  driverOpportunities: string;
  driverOnline: string;
  driverOffline: string;
  storeDashboard: string;
  productAvailability: string;
  callCustomer: string;
  moroccoDispatch: string;
  cashCollected: string;
  merchantAccept: string;
}

export const translations: Record<LanguageCode, Translations> = {
  EN: {
    discoverStores: "Discover Traditional Stores & Hanouts",
    landmarkAddress: "Landmark Reference Point Address",
    cashOnDelivery: "Cash on Delivery (COD) Only",
    orderStatus: "Order Status Log",
    cart: "Your Basket",
    addToCart: "Add to Basket",
    placeOrder: "Request Cash Delivery",
    landmarkPlaceholder: "e.g. Opposite Mosquee Badr, near Bab Doukkala",
    customerName: "Customer Full Name",
    customerPhone: "GSM Phone Number",
    subtotal: "Subtotal",
    deliveryFee: "Livreur Delivery Charge",
    total: "Total to Pay",
    unauthorized: "Access Denied",
    pending: "PENDING CONFIRMATION",
    acceptedByMerchant: "ACCEPTED BY MERCHANT",
    preparing: "IN THE KITCHEN / PREPARING",
    readyForPickup: "READY FOR PICKUP (MOTO STREAM)",
    assignedToDriver: "ASSIGNED TO LIVREUR",
    inDelivery: "MESSENGER IN ROUTE",
    delivered: "DELIVERED & PAID",
    cancelled: "ORDER CANCELLED",
    customization: "Customize Traditional Specialty",
    chooseOptions: "Choose Extra Fillings or Sizes",
    totalPrice: "Total Calculated Price",
    selectRole: "Switch Operational Role",
    activeOrders: "Active Operational Orders",
    noOrders: "No orders matching this status path",
    startPreparing: "Begin Store Preparation",
    markReady: "Mark Ready for Courier Moto",
    acceptDelivery: "Claim Delivery Run",
    confirmDelivered: "Settle Cash COD (Delivered)",
    deliverTo: "Deliver To",
    distance: "Estimated Delivery Ride",
    driverOpportunities: "Livreur Active Opportunities Tracker",
    driverOnline: "Livreur Available (On Duty)",
    driverOffline: "Livreur Unavailable (Off Duty)",
    storeDashboard: "Merchant Kitchen Panel",
    productAvailability: "Manage Merchant Items Stock",
    callCustomer: "Initiate GSM Vocal Call",
    moroccoDispatch: "Morocco Logistics Dispatch",
    cashCollected: "Confirm physical Cash Collected",
    merchantAccept: "Accept Client Request"
  },
  FR: {
    discoverStores: "Découvrir les Magasins & Hanouts",
    landmarkAddress: "Repère d'Adresse et Proximité",
    cashOnDelivery: "Paiement à la Livraison (Cash Only)",
    orderStatus: "Journal de Statut de Commande",
    cart: "Votre Panier",
    addToCart: "Ajouter au Panier",
    placeOrder: "Commander en Espèces",
    landmarkPlaceholder: "ex: En face de la Mosquée Badr, près de Bab Doukkala",
    customerName: "Nom Complet du Client",
    customerPhone: "Numéro de GSM Client",
    subtotal: "Sous-total",
    deliveryFee: "Frais de Livraison Livreur",
    total: "Total à Payer",
    unauthorized: "Accès Refusé",
    pending: "EN ATTENTE",
    acceptedByMerchant: "REÇU & CONFIRMÉ",
    preparing: "EN PRÉPARATION CUISINE",
    readyForPickup: "PRÊT POUR EXPÉDITION (MOTO)",
    assignedToDriver: "COMMANDE ATTRIBUTES",
    inDelivery: "LIVREUR EN CHEMIN",
    delivered: "LIVRÉ & RESTITUÉ",
    cancelled: "COMMANDE ANNULÉE",
    customization: "Personnaliser la Spécialité",
    chooseOptions: "Sélectionner Suppléments ou Tailles",
    totalPrice: "Prix Total Calculé",
    selectRole: "Changer de Rôle Opérationnel",
    activeOrders: "Commandes Actives de l'Équipe",
    noOrders: "Aucune commande à cette étape",
    startPreparing: "Commencer la Préparation",
    markReady: "Marquer Prêt pour Coursier",
    acceptDelivery: "Prendre en Charge la Livraison",
    confirmDelivered: "Confirmer Paiement & Livraison",
    deliverTo: "Livrer À",
    distance: "Distance Estimée",
    driverOpportunities: "Suivi des Opportunités Livreurs",
    driverOnline: "Livreur Actif (En Ligne)",
    driverOffline: "Livreur Inactif (Hors Ligne)",
    storeDashboard: "Panneau Cuisine Marchand",
    productAvailability: "Gérer Disponibilité des Plats",
    callCustomer: "Lancer Appel GSM Vocal",
    moroccoDispatch: "Dispatch Logistique Maroc",
    cashCollected: "Confirmer la Réception des Espèces",
    merchantAccept: "Accepter la Commande Client"
  },
  AR: {
    discoverStores: "اكتشف المحلات التجارية والحوانيت",
    landmarkAddress: "عنوان قريب من (علامة مميزة)",
    cashOnDelivery: "خلص عند الباب (دفع نقدًا عند الاستلام)",
    orderStatus: "سجل تتبع حالة الطلبية",
    cart: "سلة المشتريات",
    addToCart: "إضافة إلى السلة",
    placeOrder: "إرسال طلب التوصيل نقدًا",
    landmarkPlaceholder: "مثال: مقابل مسجد بدر، قرب باب دكالة",
    customerName: "الاسم الكامل للزبون",
    customerPhone: "رقم الهاتف المحمول",
    subtotal: "المجموع الفرعي",
    deliveryFee: "أجرة التوصيل للموزع",
    total: "المجموع الكلي للدفع",
    unauthorized: "غير مسموح بالدخول",
    pending: "في انتظار القبول",
    acceptedByMerchant: "تم قبول الطلب من قبل التاجر",
    preparing: "في المطبخ / قيد التحضير",
    readyForPickup: "جاهز للتوصيل (بث الموتور)",
    assignedToDriver: "تم التعيين للموزع",
    inDelivery: "الموزع في الطريق إليك",
    delivered: "تم التوصيل واستلام النقد",
    cancelled: "تم إلغاء الطلبية",
    customization: "تخصيص الوجبة التقليدية",
    chooseOptions: "اختر الإضافات أو الأحجام",
    totalPrice: "السعر الإجمالي المحتسب",
    selectRole: "تغيير رول العمليات",
    activeOrders: "الطلبيات النشطة بالفريق",
    noOrders: "لا توجد طلبيات تطابق هذه حالة",
    startPreparing: "بدء تحضير الطلب",
    markReady: "تعليم جاهز للتوصيل (للموتور)",
    acceptDelivery: "قبول ترحيل الشحنة",
    confirmDelivered: "تأكيد استلام المال والتوصيل",
    deliverTo: "توصيل إلى",
    distance: "المسافة التقريبية للرحلة",
    driverOpportunities: "فرص التوصيل النشطة للموزعين",
    driverOnline: "الموزع نشط (متوفر حاليا)",
    driverOffline: "الموزع غير متوفر حالياً",
    storeDashboard: "لوحة مطبخ التاجر المعتمد",
    productAvailability: "إدارة مخزون السلع المعروضة",
    callCustomer: "إجراء اتصال هاتفي GSM",
    moroccoDispatch: "توزيع وإمدادات المغرب اللوجستية",
    cashCollected: "تأكيد استلام المبلغ نقدًا",
    merchantAccept: "الموافقة على الطلب"
  }
};`,

  "src/store.ts": `/**
 * Single-File Unified State & API Engine
 * src/store.ts
 */

import { configureStore, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { LanguageCode } from "./i18n";

export enum OrderDbStatus {
  PENDING = "PENDING",
  ACCEPTED_BY_MERCHANT = "ACCEPTED_BY_MERCHANT",
  PREPARING = "PREPARING",
  READY_FOR_PICKUP = "READY_FOR_PICKUP",
  ASSIGNED_TO_DRIVER = "ASSIGNED_TO_DRIVER",
  IN_DELIVERY = "IN_DELIVERY",
  DELIVERED = "DELIVERED",
  CANCELLED = "CANCELLED"
}

export type ActiveRole = "CLIENT" | "MERCHANT" | "DRIVER";

export interface SelectedOptionVal { name: string; price: number; }
export interface SelectedOptionGroup { groupName: string; selected: SelectedOptionVal[]; }

export interface CartItem {
  id: string; itemId: string; name: string; nameAr: string; basePrice: number;
  quantity: number; selectedOptions: SelectedOptionGroup[]; extraPricePerUnit: number; finalPricePerUnit: number;
}

export interface TraditionalMenuItem {
  id: string; name: string; nameAr: string; description: string; price: number; available: boolean;
  options?: { name: string; type: "RADIO" | "CHECKBOX"; values: { name: string; price: number }[] }[];
}

export interface TraditionalStore {
  id: string; name: string; nameAr: string; category: string; city: string; neighborhood: string; menu: TraditionalMenuItem[];
}

export interface DeliveryOrder {
  id: string; customerId: string; customerName: string; customerPhone: string;
  storeId: string; storeName: string; storeNeighborhood: string; deliveryLandmark: string;
  items: { itemId: string; name: string; quantity: number; price: number; optionsSummary?: string }[];
  subtotal: number; deliveryFee: number; total: number; status: OrderDbStatus; driverId?: string;
}

const appSlice = createSlice({
  name: "appState",
  initialState: { language: "EN" as LanguageCode, selectedRole: "CLIENT" as ActiveRole, driverOnline: true },
  reducers: {
    setLanguage(state, action: PayloadAction<LanguageCode>) { state.language = action.payload; },
    setSelectedRole(state, action: PayloadAction<ActiveRole>) { state.selectedRole = action.payload; },
    toggleDriverOnline(state) { state.driverOnline = !state.driverOnline; }
  }
});

export const store = configureStore({
  reducer: { app: appSlice.reducer }
});`,

  "app/_layout.tsx": `/**
 * app/_layout.tsx
 * Expo Router Root Layout
 */

import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";
import { store } from "../src/store";
import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </SafeAreaProvider>
    </Provider>
  );
}`,

  "app/index.tsx": `/**
 * app/index.tsx
 * Expo Router Landing Entry Screen
 */

import React, { useState } from "react";
import { StyleSheet, Text, View, TouchableOpacity, SafeAreaView, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useDispatch, useSelector } from "react-redux";
import { setLanguage, setSelectedRole, selectLanguage, selectActiveRole } from "../src/store";
import { translations } from "../src/i18n";
import { THEME } from "../src/theme";
import { User, ChefHat, Bike } from "lucide-react-native";

export default function IndexScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const lang = useSelector(selectLanguage);
  const activeRole = useSelector(selectActiveRole);
  const t = translations[lang];

  return (
    <SafeAreaView style={styles.safeContainer}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.systemTitle}>🇲🇦 MOROCCO EXPRESS</Text>
        <TouchableOpacity style={styles.roleCard} onPress={() => dispatch(setSelectedRole("CLIENT"))}>
          <User size={20} />
          <Text style={styles.roleTitle}>CLIENT WORKSPACE</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}`,

  "app/(client)/home.tsx": `/**
 * app/(client)/home.tsx
 * Screen A: Discovery Hub storefront Catalog
 * Features: Emojis, 2x2 Favorites Grid, Filters, Popular Slider
 */
import React, { useState } from "react";
import { StyleSheet, Text, View, SafeAreaView, ScrollView, TextInput, Image, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { MOCK_RESTAURANTS } from "../../src/mocks/restaurantsData";
import { Search, SlidersHorizontal } from "lucide-react-native";

export default function ClientHomeScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  return (
    <SafeAreaView style={styles.safeContainer}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Morocco Express</Text>
        <TextInput style={styles.searchInput} placeholder="Try dumplings..." onChangeText={setSearch} />
      </View>
      <ScrollView>
        <Text style={styles.sectionTitle}>Popular Brands</Text>
        <ScrollView horizontal>{/* Mapping MOCK_RESTAURANTS */}</ScrollView>
        <Text style={styles.sectionTitle}>Your Picks (2x2 Grid)</Text>
      </ScrollView>
    </SafeAreaView>
  );
}`,

  "app/(client)/restaurant.tsx": `/**
 * app/(client)/restaurant.tsx
 * Screen B: The Restaurant/Store Menu View
 * Features: Hero image, Double-column, Back trigger, Dynamic bottom cart drawer bar
 */
import React, { useState } from "react";
import { StyleSheet, Text, View, Image, ScrollView, TouchableOpacity, SafeAreaView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MOCK_MENU_ITEMS } from "../../src/mocks/menuItemsData";

export default function RestaurantMenuScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  return (
    <SafeAreaView style={styles.safeContainer}>
      <ScrollView>
        <Image style={styles.heroCover} source={{ uri: "store_image.png" }} />
        <Text style={styles.title}>Menu specialties</Text>
        {/* Double-column Menu Feed */}
      </ScrollView>
    </SafeAreaView>
  );
}`,

  "app/(client)/customize.tsx": `/**
 * app/(client)/customize.tsx
 * Screen C: The Product Customization Modifiers Screen
 * Features: Checkbox & Radio option lists, Real-time subtotal accumulation, CTA
 */
import React, { useState } from "react";
import { StyleSheet, Text, View, SafeAreaView, ScrollView, TouchableOpacity } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function CustomizeItemScreen() {
  const router = useRouter();
  const [subtotal, setSubtotal] = useState(0);
  return (
    <SafeAreaView style={styles.safeContainer}>
      <ScrollView>
        <Text style={styles.title}>Customize Toppings & Sizing</Text>
        {/* Custom Radio button components and Checkbox modifiers */}
      </ScrollView>
      <TouchableOpacity style={styles.ctaButton}>
        <Text>Add to Basket</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}`,

  "app/(merchant)/dashboard.tsx": `/**
 * app/(merchant)/dashboard.tsx
 * Merchant Kitchen Dashboard Screen
 */
import React from "react";
import { SafeAreaView, Text } from "react-native";

export default function MerchantDashboardScreen() {
  return (
    <SafeAreaView style={styles.safeContainer}>
      <Text>Merchant dashboard - order grid state transitions</Text>
    </SafeAreaView>
  );
}`,

  "app/(driver)/opportunities.tsx": `/**
 * app/(driver)/opportunities.tsx
 * Driver Opportunities Screen
 * Handles courier online status, claim opportunities, and physical Cash settling
 */
import React from "react";
import { SafeAreaView, Text } from "react-native";

export default function DriverOpportunitiesScreen() {
  return (
    <SafeAreaView style={styles.safeContainer}>
      <Text>Livreur available streams & physical cash COD closure</Text>
    </SafeAreaView>
  );
}`,

  "src/db/mongooseModels.ts": `import mongoose, { Schema, Document } from "mongoose";

// 1. User Schema Definition
export interface IUser extends Document {
  nom: string;
  phone_number: string;
  is_verified: boolean;
  role: "CLIENT" | "LIVREUR" | "MERCHANT" | "ADMIN";
  score_fiabilite: number; // starts at 100, drops by 25% on delivery faux bonds
}

export const UserSchema: Schema = new Schema(
  {
    nom: { type: String, required: true },
    phone_number: { type: String, required: true, unique: true },
    is_verified: { type: Boolean, default: false },
    role: { type: String, enum: ["CLIENT", "LIVREUR", "MERCHANT", "ADMIN"], default: "CLIENT" },
    score_fiabilite: { type: Number, default: 100 },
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

// 3. Driver/Livreur Schema Definition
export interface IDriver extends Document {
  userId: mongoose.Types.ObjectId;
  average_rating: number;
  reviews: IReview[];
  current_location: { lat: number; lng: number };
  online_status: boolean;
}

// 4. Merchant/Hanout Schema Definition
export interface IMerchant extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  allow_flash_fallback: boolean; // config flag: false triggers returned store + driver payout
  flash_discount_percentage: number; // default: 40% discount on flash deals
  average_rating: number;
  reviews: IReview[];
}

// 5. Product Schema Definition
export interface IProduct extends Document {
  merchantId: mongoose.Types.ObjectId;
  name: string;
  price: number;
  average_rating: number;
  reviews: IReview[];
}

// 6. Order Schema Definition
export interface IOrder extends Document {
  customerId: string;
  storeId: string;
  deliveryLandmark: string;
  coordinates: { lat: number; lng: number };
  status: string;
  is_flash: boolean;
  driver_compensation_payout?: number;
}

// 7. Global Config Schema Definition
export interface IGlobalConfig extends Document {
  admin_driver_fallback_payout_rate: number; // default: 0.60
}

export const MongoUser = mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
export const MongoOrder = mongoose.models.Order || mongoose.model<IOrder>("Order", OrderSchema);
`
};

export default function App() {
  const [activeTab, setActiveTab ] = useState<"simulator" | "code" | "spec">("simulator");
  const [selectedCodeFile, setSelectedCodeFile] = useState<string>("src/theme.ts");
  const [copied, setCopied] = useState(false);
  
  // Real-time reactive mock database state representing state shared across tables
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  
  // NEW: Store list inside state so it is dynamically reactional to user reviews!
  const [stores, setStores] = useState<Store[]>(MOROCCAN_STORES);

  // NEW: Onboarding, Phone OTP Authentication & Auto-Role Routing
  const [isAuthenticated, setIsAuthenticated ] = useState(false); // starts false for realistic login experience
  const [tempPhone, setTempPhone] = useState("0661985472");
  const [tempName, setTempName] = useState("Youssef El Mansouri");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [onboardingRole, setOnboardingRole] = useState<UserRole | null>(null);

  // NEW: State for multi-lingual internationalization
  const [language, setLanguage] = useState<LanguageCode>("FR");
  const [tarifitAlert, setTarifitAlert] = useState(false);

  // NEW: Geolocation & Address Configuration (GPS automatic vs Text manual)
  const [geolocationMethod, setGeolocationMethod] = useState<"GPS" | "MANUAL">("GPS");
  const [manualAddress, setManualAddress] = useState("");
  const [gpsCoordinates, setGpsCoordinates] = useState({ lat: 33.5731, lng: -7.5898 });

  // NEW: Reliability Client Trust Score (starts at 100%)
  const [clientTrustScore, setClientTrustScore] = useState(100);

  // NEW: Admin Global Config states (payout rates)
  const [adminDriverFallbackRate, setAdminDriverFallbackRate] = useState(60); // default is 60% of total order paid out-of-pocket

  // NEW: Real-time countdown clock states
  // orderId -> remaining absolute seconds
  const [orderTimers, setOrderTimers] = useState<Record<string, { timeLeft: number; type: "RESTO" | "DRIVER_BROADCAST"; expired: boolean }>>({});

  // NEW: Rating submit state variables
  const [ratingTargetOrder, setRatingTargetOrder] = useState<string | null>(null);
  const [productRating, setProductRating] = useState(5);
  const [productReviewText, setProductReviewText] = useState("");
  const [driverRating, setDriverRating] = useState(5);
  const [driverReviewText, setDriverReviewText] = useState("");
  const [storeRating, setStoreRating] = useState(5);
  const [storeReviewText, setStoreReviewText] = useState("");

  // Simulator State Controls
  const [simulatedRole, setSimulatedRole] = useState<UserRole>(UserRole.CUSTOMER);
  const [customerActiveOrder, setCustomerActiveOrder] = useState<DeliveryOrder | null>(null);
  
  // Create / Store Screens State
  const [customerSelectedStore, setCustomerSelectedStore] = useState<Store | null>(null);
  const [cart, setCart] = useState<{ [key: string]: { item: MenuItem; qty: number } }>({});
  const [landmarkInput, setLandmarkInput] = useState("");
  const [clientPhone, setClientPhone] = useState("0661985472");
  const [clientName, setClientName] = useState("Youssef El Mansouri");
  const [callToast, setCallToast] = useState<string | null>(null);

  // Socket communication update triggers simulation log
  const [socketLogs, setSocketLogs] = useState<string[]>([]);

  const addSocketLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setSocketLogs((prev) => [`[Socket.IO ${timestamp}] ${message}`, ...prev.slice(0, 15)]);
  };

  // Real-time timer countdown processor tick
  useEffect(() => {
    const timer = setInterval(() => {
      setOrderTimers((prev) => {
        const next = { ...prev };
        let updated = false;
        Object.keys(next).forEach((orderId) => {
          const t = next[orderId];
          if (t.timeLeft > 0 && !t.expired) {
            next[orderId] = { ...t, timeLeft: t.timeLeft - 1 };
            updated = true;
          } else if (t.timeLeft === 0 && !t.expired) {
            next[orderId] = { ...t, expired: true };
            // Trigger automatic transactional timeout state transition
            setOrders((prevOrders) =>
              prevOrders.map((o) => {
                if (o.id === orderId) {
                  if (t.type === "RESTO" && o.status === OrderStatus.PENDING) {
                    addSocketLog(`⚠️ RESTO TIMEOUT EXPIRED on #${orderId.slice(-6)}: Handled order fallback cancellation.`);
                    return { ...o, status: OrderStatus.CANCELLED, commentaire_refus: "Timeout cooking limits (5 mins kitchen expiry)", updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
                  }
                  if (t.type === "DRIVER_BROADCAST" && o.status === OrderStatus.READY) {
                    addSocketLog(`⚠️ LIVREUR BROADCAST TIMEOUT EXPIRED on #${orderId.slice(-6)}: Cancelled automatically.`);
                    return { ...o, status: OrderStatus.CANCELLED, commentaire_refus: "No active Livreurs found in broadcast pool", updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
                  }
                }
                return o;
              })
            );
            updated = true;
          }
        });
        return updated ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync active order with local memory DB
  useEffect(() => {
    if (orders.length > 0) {
      const currentActive = orders.find(
        (o) => o.customerId === "cust_youssef" && o.status !== OrderStatus.DELIVERED && o.status !== OrderStatus.CANCELLED && o.status !== OrderStatus.RETURNED_TO_STORE
      );
      setCustomerActiveOrder(currentActive || null);
    } else {
      setCustomerActiveOrder(null);
    }
  }, [orders]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(CODE_FILES[selectedCodeFile]);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Mock phone OTP OTP confirmation trigger role-based routing
  const handleTriggerOTP = () => {
    if (!tempPhone.trim() || !tempName.trim()) {
      alert("Name and Phone Number are required!");
      return;
    }
    setOtpSent(true);
    addSocketLog(`📲 SMS OTP Verification dispatched to ${tempPhone} [Code: 1234]`);
  };

  const handleVerifyOTP = () => {
    if (otpInput !== "1234") {
      alert("Invalid OTP Code! Please use the mock code '1234'.");
      return;
    }

    // Role Auto-Detection Logic
    let detectedRole = UserRole.CUSTOMER;
    if (tempPhone.endsWith("1")) {
      detectedRole = UserRole.DRIVER;
    } else if (tempPhone.endsWith("2")) {
      detectedRole = UserRole.STORE;
    }

    setClientPhone(tempPhone);
    setClientName(tempName);
    setIsAuthenticated(true);
    setSimulatedRole(detectedRole);
    addSocketLog(`✅ Authenticated User: ${tempName} - Auto Routed to role: ${detectedRole}`);
  };

  const handleOnboardWorkWithUs = (role: "DRIVER" | "STORE") => {
    setOnboardingRole(role === "DRIVER" ? UserRole.DRIVER : UserRole.STORE);
    setTempName(role === "DRIVER" ? "Rachid L-Livreur" : "Chez L-Haj Kitchen Partner");
    setTempPhone(role === "DRIVER" ? "0661111111" : "0662222222");
    setOtpSent(false);
    setOtpInput("");
  };

  // Simulation handlers
  const handlePlaceOrder = () => {
    const finalLandmark = geolocationMethod === "GPS" 
      ? `[GPS: ${gpsCoordinates.lat.toFixed(4)}, ${gpsCoordinates.lng.toFixed(4)}] - ${landmarkInput}`
      : `${manualAddress || "Medina Route"} - ${landmarkInput}`;

    if (!landmarkInput.trim()) {
      alert("Address Landmark is required! Moroccan delivery depends on a clear descriptive landmark point (e.g., Near Mosque El-Bacha).");
      return;
    }
    if (!customerSelectedStore) return;

    const subtotal = (Object.values(cart) as Array<{ item: MenuItem; qty: number }>).reduce((s, c) => s + c.item.price * c.qty, 0);
    const deliveryFee = 15; // In DH (standard Moroccan courier charge)
    const orderId = `ord_${Math.floor(100000 + Math.random() * 900000)}`;

    const newOrder: DeliveryOrder = {
      id: orderId,
      customerId: "cust_youssef",
      customerName: clientName || "Youssef El Mansouri",
      customerPhone: clientPhone || "0661985472",
      storeId: customerSelectedStore.id,
      storeName: customerSelectedStore.name,
      storeNeighborhood: customerSelectedStore.neighborhood,
      deliveryLandmark: finalLandmark,
      coordinates: gpsCoordinates,
      items: (Object.values(cart) as Array<{ item: MenuItem; qty: number }>).map((c) => ({
        itemId: c.item.id,
        name: c.item.name,
        quantity: c.qty,
        price: c.item.price,
      })),
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      status: OrderStatus.PENDING,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    // Starts 5-minute Kitchen preparation acceptance limits clock countdown
    setOrderTimers((prev) => ({
      ...prev,
      [orderId]: { timeLeft: 300, type: "RESTO", expired: false },
    }));

    setOrders((prev) => [newOrder, ...prev]);
    setCart({});
    setCustomerSelectedStore(null);
    setLandmarkInput("");
    setManualAddress("");
    
    addSocketLog(`🆕 Order placed: #${orderId.slice(-6)} from Client Youssef. Resto countdown 5:00 active.`);
  };

  const handleCancelOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: OrderStatus.CANCELLED, updatedAt: new Date().toLocaleTimeString() } : o))
    );
    // Remove timer
    setOrderTimers((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
    addSocketLog(`❌ Order #${orderId.slice(-6)} was cancelled by Customer.`);
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status, updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) } : o))
    );

    // Timer cancellations and state updates
    if (status === OrderStatus.ACCEPTED) {
      setOrderTimers((prev) => {
        const next = { ...prev };
        delete next[orderId]; // Cancel Restaurant culinary timeout
        return next;
      });
      addSocketLog(`🏪 Merchant ACCEPTED Order #${orderId.slice(-6)}. Started preparing.`);
    } else if (status === OrderStatus.READY) {
      // Starts 5-minute Courier Broadcast Pool order claim countdown timer
      setOrderTimers((prev) => ({
        ...prev,
        [orderId]: { timeLeft: 300, type: "DRIVER_BROADCAST", expired: false },
      }));
      addSocketLog(`📦 Merchant marked Order #${orderId.slice(-6)} as READY. Placed on Courier broadcast feed.`);
    } else if (status === OrderStatus.DELIVERED) {
      setRatingTargetOrder(orderId); // activates Client Rating Modal/Form view
      addSocketLog(`🎉 Order #${orderId.slice(-6)} delivered! Settle physical cash COD.`);
    }
  };

  const handleAcceptDelivery = (orderId: string, driverId: string) => {
    // Race conditions resolution: verify first driver assignment
    setOrders((prev) => {
      const match = prev.find((o) => o.id === orderId);
      if (match && match.driverId) {
        alert("This order was already claimed by another nearby Livreur!");
        return prev;
      }
      return prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              driverId,
              status: OrderStatus.PICKED_UP,
              updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
          : o
      );
    });

    // Cancel driver broadcast pool timer
    setOrderTimers((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
    addSocketLog(`🚴 Driver Rachid CLAIMED Order #${orderId.slice(-6)}. In route...`);
  };

  // Driver Report Client No-Show (Faux Bond Logic with Penalties & Fallback flash)
  const handleReportClientNoShow = (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    // 1. Deduct 25% from client trust score
    setClientTrustScore((prev) => Math.max(0, prev - 25));

    // 2. Fetch the store allow_flash_fallback settings
    const store = stores.find((s) => s.id === order.storeId);
    const allowFlash = store ? store.allow_flash_fallback : true;
    const discountPct = store ? store.flash_discount_percentage || 40 : 40;

    if (allowFlash) {
      // Fallback True: convert to is_flash = true, status = VENTE_FLASH and apply discount
      const discountedPrice = Math.round(order.subtotal * (1 - discountPct / 100));
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: OrderStatus.VENTE_FLASH,
                is_flash: true,
                price_flash: discountedPrice + 15,
                taux_reduction: discountPct,
                updatedAt: new Date().toLocaleTimeString(),
              }
            : o
        )
      );
      addSocketLog(`🚨 CLIENT FAUX BOND detected on #${orderId.slice(-6)}! Trust score dropped by 25%. Allow flashfallback true: List as VENTE_FLASH at ${discountPct}% off!`);
    } else {
      // Fallback False: returned back to store. Hanout owner compensates driver out-of-pocket
      const outOfPocketPayout = Math.round((adminDriverFallbackRate / 100) * order.total);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: OrderStatus.RETURNED_TO_STORE,
                driver_compensation_payout: outOfPocketPayout,
                updatedAt: new Date().toLocaleTimeString(),
              }
            : o
        )
      );
      addSocketLog(`🚨 CLIENT FAUX BOND on #${orderId.slice(-6)}. Flash fallback disabled! Driver returns order to store. Merchant pays Rachid compensation of ${outOfPocketPayout} DH (${adminDriverFallbackRate}% fallback rate).`);
    }
  };

  // Buying a Flash Deal by another mock client
  const handlePurchaseFlashDeal = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              customerId: "another_client_hamid",
              customerName: "Hamid Bensalah",
              status: OrderStatus.DELIVERED,
              updatedAt: new Date().toLocaleTimeString(),
            }
          : o
      )
    );
    addSocketLog(`⚡ FLASH DEAL CLAIMED! Hamid bought discounted flash order #${orderId.slice(-6)} instantly.`);
    alert("Flash Deal claimed successfully! Order dispatched and settled.");
  };

  // Hanout reviews submitter
  const handleSubmitReviews = () => {
    if (!ratingTargetOrder) return;
    const order = orders.find((o) => o.id === ratingTargetOrder);
    if (!order) return;

    // 1. Append a review to the store
    setStores((prevStores) =>
      prevStores.map((st) => {
        if (st.id === order.storeId) {
          const newRev: IReview = {
            customer_name: order.customerName,
            star_rating: storeRating,
            review_text: storeReviewText || "Tasty Moroccan food!",
            timestamp: new Date().toLocaleDateString(),
          };
          const nextReviews = [...(st.reviews || []), newRev];
          const newAvg = parseFloat((nextReviews.reduce((sum, r) => sum + r.star_rating, 0) / nextReviews.length).toFixed(1));
          return { ...st, reviews: nextReviews, average_rating: newAvg };
        }
        return st;
      })
    );

    // 2. Mark order as rated
    setOrders((prev) =>
      prev.map((o) => (o.id === ratingTargetOrder ? { ...o, ratingsSubmitted: true } : o))
    );

    setRatingTargetOrder(null);
    setStoreReviewText("");
    setDriverReviewText("");
    setProductReviewText("");
    addSocketLog(`⭐️ Submitted star ratings and logs for Chef L-Haj and Driver Rachid.`);
    alert("Shukran! Your ratings for the products, Hanout, and Livreur have been securely saved to the Mongoose DB!");
  };

  const handleSimulateCall = (phoneNum: string, name: string) => {
    setCallToast(`SIMULATING GSM DIAL: Rachid (Livreur) is calling ${name} at ${phoneNum}... [Handover Confirmed]`);
    setTimeout(() => {
      setCallToast(null);
    }, 4500);
  };

  // Helper quantities for cart
  const addToCart = (item: MenuItem) => {
    setCart((prev) => ({
      ...prev,
      [item.id]: { item, qty: (prev[item.id]?.qty || 0) + 1 },
    }));
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      if (!copy[itemId]) return prev;
      if (copy[itemId].qty <= 1) {
        delete copy[itemId];
      } else {
        copy[itemId] = { ...copy[itemId], qty: copy[itemId].qty - 1 };
      }
      return copy;
    });
  };

  const currentSubtotal = (Object.values(cart) as Array<{ item: MenuItem; qty: number }>).reduce((sum, item) => sum + item.item.price * item.qty, 0);
  const currentTotalQuantity = (Object.values(cart) as Array<{ item: MenuItem; qty: number }>).reduce((sum, item) => sum + item.qty, 0);

  // Status Styling helper
  const getSimStatusColor = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.PENDING: return "bg-rose-100 text-black border-2 border-black shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] font-black uppercase";
      case OrderStatus.ACCEPTED: return "bg-sky-200 text-black border-2 border-black shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] font-black uppercase";
      case OrderStatus.PREPARING: return "bg-amber-200 text-black border-2 border-black shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] font-black uppercase";
      case OrderStatus.READY: return "bg-emerald-300 text-black border-2 border-black shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] font-black uppercase";
      case OrderStatus.PICKED_UP: return "bg-fuchsia-200 text-black border-2 border-black shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] font-black uppercase";
      case OrderStatus.DELIVERED: return "bg-emerald-500 text-black border-2 border-black shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] font-black uppercase";
      case OrderStatus.CANCELLED: return "bg-zinc-200 text-black border-2 border-black shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] font-black uppercase";
      default: return "bg-white text-black border-2 border-black font-black uppercase";
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F9F7] text-[#1A1A1A] font-sans flex flex-col select-none" id="root-layout">
      
      {/* Top Professional Header Bar */}
      <header className="bg-white border-b-4 border-black py-5 px-6 flex flex-col xl:flex-row items-center justify-between gap-5" id="header-nav">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <span className="text-black font-black text-xl">D</span>
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-700 leading-none block mb-1">Morocco Dispatch</span>
            <h1 className="text-3xl font-display font-black leading-none tracking-tight uppercase text-black">
              LIVE ORDERS & LOGISTICS
            </h1>
            <p className="text-xs font-semibold text-zinc-500 mt-1">Shared React Native Simulator & Expo SDK 54</p>
          </div>
        </div>

        {/* Global tab Switcher (Simulator vs Spec vs Code) */}
        <div className="flex bg-[#ECECE8] p-1 rounded-2xl border-2 border-black" id="tabs-navigation">
          <button
            onClick={() => setActiveTab("simulator")}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer ${
              activeTab === "simulator"
                ? "bg-emerald-500 text-black border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                : "text-zinc-650 hover:text-black"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Simulator
          </button>
          <button
            onClick={() => setActiveTab("code")}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer ${
              activeTab === "code"
                ? "bg-emerald-500 text-black border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                : "text-zinc-650 hover:text-black"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Component Files
          </button>
          <button
            onClick={() => setActiveTab("spec")}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer ${
              activeTab === "spec"
                ? "bg-emerald-500 text-black border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                : "text-zinc-650 hover:text-black"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Logistics Spec
          </button>
        </div>
      </header>

      {/* Main Container Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" id="main-content">
        
        {/* Left Side: Workspace Area */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6 h-full font-sans" id="left-workspace">
          
          {/* TAB 1: INTERACTIVE MOBILE SIMULATOR */}
          {activeTab === "simulator" && (
            <div className="bg-white border-4 border-black rounded-[40px] p-6 md:p-8 flex flex-col gap-6 shadow-[8px_8px_0px_0px_#10B981]">
              <div className="flex flex-col md:flex-row md:items-end justify-between border-b-2 border-zinc-150 pb-4 gap-2">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-700 mb-1">State Sync Engine</span>
                  <h3 className="text-4xl font-display font-black leading-none tracking-tight uppercase text-black">
                    Live Memory DB
                  </h3>
                </div>
                <p className="text-xs font-semibold text-zinc-500 max-w-xs md:text-right mt-1 leading-relaxed">
                  Real-time synchronization across Customer, Kitchen, and Driver cellular roles.
                </p>
              </div>

              {/* Simulation State Log / Breadcrumbs */}
              <div className="bg-[#F9F9F7] border-2 border-black p-5 rounded-3xl flex flex-col gap-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                  <span className="text-xs font-black text-black uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-emerald-700" /> Database Transition Log
                  </span>
                  <span className="text-[10px] font-mono font-black text-black bg-emerald-300 border-2 border-black px-2.5 py-0.5 rounded-full shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]">
                    {orders.length} Rows
                  </span>
                </div>
                
                {orders.length === 0 ? (
                  <p className="text-xs text-zinc-500 font-medium italic py-1">No orders logged in PostgreSQL orders state tree. Fill your cart in the simulated phone and place a Cash order!</p>
                ) : (
                  <div className="max-h-28 overflow-y-auto flex flex-col gap-2 divide-y divide-zinc-250 pr-1">
                    {orders.map((o) => (
                      <div key={o.id} className="text-xs flex justify-between items-center pt-2 first:pt-0">
                        <div className="flex items-center gap-2 text-zinc-800">
                          <span className="font-mono text-black font-black bg-zinc-200 border border-black px-1.5 py-0.5 rounded">#{o.id.slice(-6)}</span>
                          <span className="font-bold">{o.storeName} &rarr; <span className="text-black font-black">{o.customerName}</span></span>
                          <span className="text-zinc-400 font-mono text-[10px] font-medium">{o.updatedAt}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-zinc-700 bg-zinc-100 border border-black/40 px-2 py-0.5 rounded font-mono font-bold">COD ({o.total} DH)</span>
                          <span className={`px-2 py-0.5 font-bold rounded text-[9px] border ${getSimStatusColor(o.status)}`}>
                            {o.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick instructions guide based on role */}
              <div className="p-5 rounded-3xl bg-amber-100 border-2 border-black text-[#1A1A1A] flex items-start gap-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <Info className="h-5 w-5 text-black shrink-0 mt-0.5" />
                <div className="text-xs text-black leading-relaxed font-semibold">
                  <span className="font-black uppercase tracking-wider block mb-1">Live Simulator Guide:</span>
                  {simulatedRole === UserRole.CUSTOMER && (
                    <p>Acting as customer Youssef. Choose an authentic Moroccan souk, add specialties, define a strict visual landmark (e.g., opposite Mosquee Badr), and complete dispatch.</p>
                  )}
                  {simulatedRole === UserRole.STORE && (
                    <p>Acting as store owner Moul L-Haj. Capture live orders and transition status from pending &rarr; preparing &rarr; ready.</p>
                  )}
                  {simulatedRole === UserRole.DRIVER && (
                    <p>Acting as courier Rachid. Claim available ready orders, examine landmark addresses, dial client phone, and complete cash settlement on-site.</p>
                  )}
                </div>
              </div>

              {/* Simulated active workflow map mockup */}
              <div className="bg-[#0b0c10] border-4 border-black rounded-[30px] p-5 shadow-[4px_4px_0px_0px_#10B981] relative overflow-hidden" id="interactive-grid-map">
                <div className="absolute inset-0 bg-[radial-gradient(#1f242d_1.2px,transparent_1.2px)] [background-size:16px_16px] opacity-35" />
                
                <h4 className="text-xs font-black uppercase text-emerald-450 tracking-widest mb-3 flex items-center gap-2 relative z-10 border-b border-zinc-800 pb-2">
                  <Map className="h-4 w-4 text-emerald-400" />
                  Mool El-Map: Live Medina GPS Routes
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 relative z-10">
                  {/* Left component: CSS simulated streets map */}
                  <div className="md:col-span-8 bg-[#12131a] border-2 border-zinc-800 h-44 rounded-2xl relative p-3 flex items-center justify-center overflow-hidden">
                    {/* Alleys vectors lines */}
                    <div className="absolute h-full w-0.5 bg-zinc-800/60 left-1/3 border-dashed" />
                    <div className="absolute h-full w-0.5 bg-zinc-800/60 left-2/3" />
                    <div className="absolute w-full h-0.5 bg-zinc-800/60 top-1/2" />
                    <div className="absolute w-full h-0.5 bg-zinc-800/60 top-1/4 border-dashed" />

                    {orders.length === 0 ? (
                      <div className="text-center font-semibold">
                        <p className="text-[11px] text-emerald-400 font-extrabold uppercase tracking-wide">Ready for Satellite GPS Fix</p>
                        <p className="text-[10px] text-zinc-500 mt-1 max-w-[200px] leading-tight">Coordinates will synchronize automatically upon order placement.</p>
                      </div>
                    ) : (
                      <>
                        {/* Store pin position (Left grid sector) */}
                        <div className="absolute left-[15%] top-[60%] flex flex-col items-center select-none">
                          <div className="w-8 h-8 rounded-full bg-orange-600 border border-black flex items-center justify-center shadow-lg relative">
                            <ChefHat className="h-4 w-4 text-white" />
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-zinc-950 animate-ping" />
                          </div>
                          <span className="text-[9px] font-black text-white bg-black/60 px-1 py-0.5 rounded mt-1 truncate max-w-[80px]" title={orders[0].storeName}>
                            {orders[0].storeName}
                          </span>
                        </div>

                        {/* Customer home pin position (Right grid sector) */}
                        <div className="absolute right-[15%] top-[30%] flex flex-col items-center select-none">
                          <div className="w-8 h-8 rounded-full bg-blue-600 border border-black flex items-center justify-center shadow-lg">
                            <User className="h-4 w-4 text-white" />
                          </div>
                          <span className="text-[9px] font-black text-white bg-black/60 px-1 py-0.5 rounded mt-1 truncate max-w-[80px]" title={orders[0].customerName}>
                            {orders[0].customerName}
                          </span>
                        </div>

                        {/* Animated Moto Rider (Moves between merchant and custom landmark) */}
                        {orders[0].driverId && (
                          <div 
                            className="absolute transition-all duration-1000 flex flex-col items-center z-20 select-none animate-pulse"
                            style={{
                              left: orders[0].status === OrderStatus.PICKED_UP || orders[0].status === OrderStatus.DELIVERED ? '52%' : '24%',
                              top: orders[0].status === OrderStatus.PICKED_UP || orders[0].status === OrderStatus.DELIVERED ? '42%' : '58%'
                            }}
                          >
                            <div className="w-8 h-8 rounded-full bg-emerald-500 border-2 border-black flex items-center justify-center shadow-[0_0_10px_#10b981] relative">
                              <Bike className="h-4 w-4 text-black transform -scale-x-100" />
                            </div>
                            <span className="text-[8px] font-extrabold text-black bg-emerald-400 px-1.5 py-0.5 rounded-full mt-1 font-mono uppercase">
                              Rachid Moto
                            </span>
                          </div>
                        )}

                        {/* Legend coordinates info */}
                        <div className="absolute bottom-1 right-2 bg-black/80 px-2 py-0.5 rounded border border-zinc-800 text-[8px] font-mono font-bold text-zinc-400">
                          {orders[0].coordinates ? `${orders[0].coordinates.lat.toFixed(4)}° N, ${orders[0].coordinates.lng.toFixed(4)}° W` : "No Coordinates Locked"}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Right segment component: Real-time Socket.io packet terminal feed */}
                  <div className="md:col-span-4 bg-black border-2 border-zinc-800 h-44 rounded-2xl p-3 flex flex-col justify-between overflow-hidden">
                    <span className="text-[9px] font-black font-mono text-emerald-400 uppercase tracking-widest block border-b border-zinc-900 pb-1 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
                      SOCKET.IO TRANSMITTER
                    </span>
                    <div className="flex-1 overflow-y-auto font-mono text-[9px] text-zinc-400 mt-1.5 pr-0.5 select-text lowercase space-y-1.5 leading-tight">
                      {socketLogs.length === 0 ? (
                        <p className="text-zinc-650 italic">Listening on ws://localhost:3000/api/dispatch-events...</p>
                      ) : (
                        socketLogs.map((log, idx) => (
                          <div key={idx} className="border-b border-zinc-950 pb-1 border-dotted last:border-b-0">
                            {log}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* NEW: Logistics Admin Panel (Mongoose Collection Manager) */}
              <div className="bg-white border-4 border-black p-5 rounded-[28px] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center justify-between border-b-2 border-black pb-2.5 mb-3.5">
                  <div className="flex items-center gap-2">
                    <Sliders className="h-5 w-5 text-indigo-600" />
                    <h4 className="font-display font-black text-xs uppercase text-slate-900 tracking-tight">🎛️ National Logistics Control Hub (Mongoose Config)</h4>
                  </div>
                  <span className="text-[9px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                    Global Parameters
                  </span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs text-slate-800">
                  <div>
                    <label className="font-bold text-zinc-700 block mb-1">Canceled Drive Out-of-Pocket Fallback Rate</label>
                    <div className="flex items-center gap-2.5">
                      <input 
                        type="range" 
                        min="10" 
                        max="100" 
                        value={adminDriverFallbackRate} 
                        onChange={(e) => {
                          setAdminDriverFallbackRate(Number(e.target.value));
                          addSocketLog(`🛠️ Tuned admin_driver_fallback_payout_rate config variable to ${e.target.value}%.`);
                        }} 
                        className="w-full h-1.5 bg-zinc-200 rounded-lg appearance-none cursor-pointer" 
                      />
                      <span className="font-mono font-black text-indigo-700 whitespace-nowrap bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">{adminDriverFallbackRate}%</span>
                    </div>
                    <p className="text-[9.5px] text-zinc-400 mt-1 lines-2 font-medium">Out-of-pocket payout compensated of total order given by merchant to Rachid if flash deal fallback is disabled (`allow_flash_fallback : false`).</p>
                  </div>
                  
                  <div className="flex flex-col gap-2 justify-end">
                    <span className="text-[9.5px] font-extrabold text-zinc-500 uppercase">Database & State Controllers</span>
                    <div className="flex gap-2.5">
                      <button 
                        onClick={() => {
                          setOrders([]);
                          setClientTrustScore(100);
                          setOrderTimers({});
                          addSocketLog("🧼 Purged simulated Mongoose collections. State sync reset.");
                          alert("Mongoose database and simulation stats resetted successfully!");
                        }}
                        className="flex-1 bg-red-50 hover:bg-red-100 border-2 border-black text-red-700 text-[10.5px] font-black py-2 rounded-xl active:translate-y-0.5 transition cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:shadow-none"
                      >
                        Reset Collections
                      </button>
                      <button 
                        onClick={() => {
                          // Seed a mock pending order with active prepare countdown timer
                          const seedId = `ord_${Math.floor(100000 + Math.random() * 900000)}`;
                          const seed: DeliveryOrder = {
                            id: seedId,
                            customerId: "cust_youssef",
                            customerName: "Youssef El Mansouri",
                            customerPhone: "0661985472",
                            storeId: "moroc_tajine",
                            storeName: "Tajine Medina",
                            storeNeighborhood: "Marrakech Medina",
                            deliveryLandmark: "[GPS: 31.6295, -7.9811] Near Ancient Fountain Bab L-Had",
                            coordinates: { lat: 31.6295, lng: -7.9811 },
                            items: [{ itemId: "tajine_cow", name: "Tajine Barkouk Classic", quantity: 1, price: 65 }],
                            subtotal: 65,
                            deliveryFee: 15,
                            total: 80,
                            status: OrderStatus.PENDING,
                            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                            updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                          };
                          setOrders(prev => [seed, ...prev]);
                          setOrderTimers(prev => ({
                            ...prev,
                            [seedId]: { timeLeft: 300, type: "RESTO", expired: false }
                          }));
                          addSocketLog(`🌱 Seeded fresh pending order #${seedId.slice(-6)} inside Mongoose collections.`);
                        }}
                        className="flex-1 bg-emerald-50 hover:bg-emerald-100 border-2 border-black text-emerald-850 text-[10.5px] font-black py-2 rounded-xl active:translate-y-0.5 transition cursor-pointer shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:shadow-none"
                      >
                        Seed Test Order
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: REACT NATIVE COMPONENT SOURCE COMPONENT FILES */}
          {activeTab === "code" && (
            <div className="bg-[#0F0F0F] text-zinc-100 border-4 border-black rounded-[40px] p-6 md:p-8 flex flex-col gap-6 shadow-[8px_8px_0px_0px_rgba(16,185,129,1)]">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between border-b-2 border-zinc-850 pb-5 gap-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-450 block mb-1">Source Code Explorer</span>
                  <h3 className="text-3xl font-display font-black text-white uppercase flex items-center gap-2">
                    <FileText className="h-6 w-6 text-emerald-400" />
                    React Native Modules
                  </h3>
                  <p className="text-xs font-semibold text-zinc-400 mt-1">
                    Expo Go SDK 54 native components built with high-fidelity containers.
                  </p>
                </div>

                <div className="flex bg-zinc-950 p-1.5 rounded-2xl border-2 border-zinc-800 max-w-full overflow-x-auto gap-1">
                  {([
                    "src/theme.ts",
                    "src/i18n.ts",
                    "src/store.ts",
                    "src/db/mongooseModels.ts",
                    "app/_layout.tsx",
                    "app/index.tsx",
                    "app/(client)/home.tsx",
                    "app/(client)/restaurant.tsx",
                    "app/(client)/customize.tsx",
                    "app/(merchant)/dashboard.tsx",
                    "app/(driver)/opportunities.tsx"
                  ] as const).map((file) => (
                    <button
                      key={file}
                      onClick={() => setSelectedCodeFile(file)}
                      className={`px-4 py-2 text-xs font-black tracking-wider rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                        selectedCodeFile === file
                          ? "bg-emerald-500 text-black border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {file}
                    </button>
                  ))}
                </div>
              </div>

              {/* Code Panel */}
              <div className="relative">
                <button
                  onClick={handleCopyCode}
                  className="absolute top-4 right-4 bg-white hover:bg-zinc-100 border-2 border-black text-black px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight shadow-[2px_2px_0px_0px_rgba(0,0,0,0.95)] active:translate-y-0.5 active:shadow-[0px_0px_0px_0px_rgba(0,0,0,1)] transition-all cursor-pointer"
                  title="Copy Code to Clipboard"
                >
                  {copied ? (
                    <span className="flex items-center gap-1">
                      <Check className="h-4 w-4 text-emerald-600 font-black" />
                      COPIED!
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <Copy className="h-4 w-4" />
                      COPY FILE
                    </span>
                  )}
                </button>
                <div className="bg-black p-5 rounded-2xl border-2 border-zinc-800 overflow-x-auto max-h-[500px] shadow-inner">
                  <pre className="font-mono text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                    {CODE_FILES[selectedCodeFile]}
                  </pre>
                </div>
              </div>

              <div className="bg-zinc-950 border-2 border-black p-5 rounded-3xl flex items-center gap-4 shadow-[4px_4px_0px_0px_rgba(16,185,129,1)]">
                <Info className="h-6 w-6 text-emerald-450 shrink-0" />
                <p className="text-xs text-zinc-350 font-semibold leading-relaxed">
                  <span className="font-black text-emerald-400 uppercase tracking-widest block mb-0.5">Workspace Sync Alert:</span> These React Native modules have also been completely written into your workspace's <span className="font-mono text-emerald-300 bg-zinc-905 border border-zinc-800 px-1.5 py-0.5 rounded">/src/react-native/</span> folder for clean offline extraction!
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: MOROCCAN DELIVERY SPEC */}
          {activeTab === "spec" && (
            <div className="bg-white border-4 border-black rounded-[40px] p-6 md:p-8 flex flex-col gap-6 shadow-[8px_8px_0px_0px_#10B981]">
              <div className="border-b-2 border-zinc-200 pb-5">
                <span className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-700 block mb-1">Architecture Spec & Guidelines</span>
                <h3 className="text-3xl font-display font-black text-black uppercase flex items-center gap-2">
                  <Layers className="h-6 w-6 text-emerald-600" />
                  Moroccan Dispatch Specs
                </h3>
                <p className="text-xs font-semibold text-zinc-500 mt-1 leading-relaxed">
                  High-fidelity translation from PostgreSQL database schemas into standard offline-ready React Native modular systems.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Spec Box 1 */}
                <div className="bg-[#F9F9F7] border-2 border-black p-5 rounded-3xl flex flex-col gap-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <h4 className="text-sm font-display font-black text-black uppercase flex items-center gap-2 border-b-2 border-black pb-2">
                    <span className="px-2 py-0.5 bg-emerald-500 text-black rounded-lg text-xs font-black border border-black">01</span>
                    State-Machine Orders Flow
                  </h4>
                  <p className="text-xs font-semibold text-zinc-650 leading-relaxed">
                    Order transitions match PostgreSQL database schemas precisely, preventing invalid transitions:
                  </p>
                  <ul className="text-xs font-semibold text-zinc-800 flex flex-col gap-2 pl-4 list-decimal">
                    <li><span className="font-black uppercase text-black font-mono">PENDING</span>: Intent registered by the client.</li>
                    <li><span className="font-black uppercase text-black font-mono">ACCEPTED</span>: Store owner locks in confirmation.</li>
                    <li><span className="font-black uppercase text-black font-mono">PREPARING</span>: Local merchant begins production.</li>
                    <li><span className="font-black uppercase text-black font-mono">READY</span>: Dispatched on nearby stream trackers.</li>
                    <li><span className="font-black uppercase text-black font-mono">PICKED_UP</span>: Assigned livreur claims and starts moto trip.</li>
                    <li><span className="font-black uppercase text-black font-mono">DELIVERED</span>: COD physically settled.</li>
                  </ul>
                </div>

                {/* Spec Box 2 */}
                <div className="bg-[#F9F9F7] border-2 border-black p-5 rounded-3xl flex flex-col gap-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <h4 className="text-sm font-display font-black text-black uppercase flex items-center gap-2 border-b-2 border-black pb-2">
                    <span className="px-2 py-0.5 bg-emerald-500 text-black rounded-lg text-xs font-black border border-black">02</span>
                    Landmark Locality Paradigm
                  </h4>
                  <p className="text-xs font-semibold text-zinc-650 leading-relaxed">
                    Moroccan Medina alleys or complex modern residential sectors require a structured descriptive mapping instead of pure raw geolocation coords:
                  </p>
                  <div className="p-4 bg-white rounded-2xl border-2 border-black text-zinc-800 text-xs flex flex-col gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <p className="font-black text-black uppercase tracking-wider text-[11px]">&rdquo;L&rsquo;Al-Hanut rep&egrave;re&rdquo; Approach:</p>
                    <p className="italic text-zinc-600 font-medium leading-relaxed">
                      &ldquo;Drivers request helpful nearest landmarks—such as masjids, primary schools, specific colorful gates, or famous local cafés—supplemented by mandatory cellular handover calls.&rdquo;
                    </p>
                  </div>
                </div>

                {/* Spec Box 3 */}
                <div className="bg-[#F9F9F7] border-2 border-black p-5 rounded-3xl flex flex-col gap-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <h4 className="text-sm font-display font-black text-black uppercase flex items-center gap-2 border-b-2 border-black pb-2">
                    <span className="px-2 py-0.5 bg-emerald-500 text-black rounded-lg text-xs font-black border border-black">03</span>
                    COD Cash Settlement Only
                  </h4>
                  <p className="text-xs font-semibold text-zinc-650 leading-relaxed">
                    Digital bank authorization is extremely minimal for local grocery and food dispatch. Cash on Delivery is the standard:
                  </p>
                  <div className="border-l-4 border-emerald-500 pl-3 py-1.5 font-bold text-xs text-black bg-emerald-100 border border-black/40 rounded-r-xl">
                    All deliveries are settled in Moroccan Dirhams (DH). Livreurs hold cash float to reconcile balance books at local centers during shift completion.
                  </div>
                </div>

                {/* Spec Box 4 */}
                <div className="bg-[#F9F9F7] border-2 border-black p-5 rounded-3xl flex flex-col gap-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <h4 className="text-sm font-display font-black text-black uppercase flex items-center gap-2 border-b-2 border-black pb-2">
                    <span className="px-2 py-0.5 bg-emerald-500 text-black rounded-lg text-xs font-black border border-black">04</span>
                    Expo Go Native Conformance
                  </h4>
                  <p className="text-xs font-semibold text-zinc-650 leading-relaxed">
                    Engineered precisely to match standard cellular hardware containers for iOS and Android:
                  </p>
                  <ul className="text-xs font-semibold text-zinc-750 flex flex-col gap-2 pl-4 list-disc">
                    <li>Recovers layout viewports via safe native <span className="font-black text-black">SafeAreaView</span>.</li>
                    <li>Utilizes recycle layouts through standard <span className="font-black text-black">FlatList</span> lists.</li>
                    <li>Bypasses viewport overflowing with absolute responsive aspect containment.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Interactive Mobile Device Frame Preview with Tab switcher */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col items-center justify-center sticky top-6" id="right-simulator">
          
          {/* Mobile phone frame */}
          <div className="w-full max-w-[365px] bg-slate-950 p-3 rounded-[44px] shadow-[0_25px_60px_-15px_rgba(15,23,42,0.3)] border-4 border-slate-800 relative">
            
            {/* Speaker and Camera notch */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-950 rounded-full z-30 flex items-center justify-center">
              <div className="w-12 h-1 bg-slate-800 rounded-full mb-1" />
              <div className="w-2.5 h-2.5 bg-slate-900 rounded-full absolute right-4 mb-1" />
            </div>

            {/* Simulated Live Call Toast inside mobile phone */}
            <AnimatePresence>
              {callToast && (
                <motion.div 
                  initial={{ opacity: 0, y: -20, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9, y: -20 }}
                  className="absolute top-12 left-4 right-4 bg-slate-900 text-white border border-slate-800 p-3.5 rounded-xl text-[10.5px] z-50 shadow-xl flex items-start gap-2"
                >
                  <Phone className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5 animate-bounce" />
                  <div className="flex-1">
                    <p className="font-bold text-emerald-400 flex items-center gap-1">Simulation Acteur GSM Call</p>
                    <p className="text-slate-300 mt-0.5 leading-tight">{callToast}</p>
                  </div>
                  <button onClick={() => setCallToast(null)}>
                    <X className="h-3 w-3 text-slate-500 hover:text-white" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Inner Phone Screen */}
            <div className="bg-[#F9F9F7] rounded-[32px] overflow-hidden border-4 border-black h-[640px] flex flex-col relative" id="inner-phone">
              
              {/* Simulated Mobile Status bar */}
              <div className="bg-white h-8 px-6 flex justify-between items-center text-slate-800 text-[10px] select-none font-bold z-20 border-b border-gray-100">
                <span>18:26 🇲🇦</span>
                <div className="flex items-center gap-1 font-mono text-slate-600">
                  <span>5G</span>
                  <div className="w-4 h-2 bg-slate-800 rounded-2xs inline-block" />
                </div>
              </div>

              {/* MULTILINGUAL FLAG BAR */}
              <div className="bg-white border-b border-zinc-150 p-2 flex justify-center items-center gap-1.5 overflow-x-auto select-none z-20" id="language-row-bar">
                {([
                  { code: "EN", flag: "🇬🇧" },
                  { code: "FR", flag: "🇫🇷" },
                  { code: "AR", flag: "🇲🇦" },
                  { code: "ES", flag: "🇪🇸" },
                  { code: "NL", flag: "🇳🇱" },
                  { code: "DE", flag: "🇩🇪" },
                  { code: "RIF", flag: "♓" }
                ] as const).map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      if (l.code === "RIF") {
                        setTarifitAlert(true);
                      } else {
                        setLanguage(l.code);
                        addSocketLog(`🌐 Handset language switched to: ${l.code}`);
                      }
                    }}
                    type="button"
                    className={`px-2 py-0.5 rounded-md text-[10.5px] flex items-center gap-1 transition-all ${
                      language === l.code && l.code !== "RIF"
                        ? "bg-slate-100 text-slate-900 font-bold border border-slate-300"
                        : "hover:bg-slate-50 border border-transparent"
                    }`}
                  >
                    <span>{l.flag}</span>
                    <span className="font-mono text-[8.5px] font-bold">{l.code}</span>
                  </button>
                ))}
              </div>

              {/* SIMULATED ROLE SELECTOR BAR INSIDE PHONE */}
              {isAuthenticated ? (
                <div className="bg-[#F3F4F6] py-1.5 px-2 flex justify-between items-center gap-1 z-20 border-b border-gray-200">
                  <button
                    onClick={() => setSimulatedRole(UserRole.CUSTOMER)}
                    className={`flex-1 flex flex-col items-center justify-center py-2 rounded-xl transition-all duration-200 cursor-pointer ${
                      simulatedRole === UserRole.CUSTOMER
                        ? "bg-white text-emerald-600 shadow-[0_3px_10px_rgba(0,0,0,0.06)] border border-slate-200/45 font-black scale-[1.02]"
                        : "text-slate-500 hover:text-slate-900 font-semibold"
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                    <span className="text-[9px] mt-0.5 uppercase tracking-wide font-black">
                      {language === "AR" ? "زبون" : language === "FR" ? "Client" : "Client"}
                    </span>
                  </button>
                  <button
                    onClick={() => setSimulatedRole(UserRole.STORE)}
                    className={`flex-1 flex flex-col items-center justify-center py-2 rounded-xl transition-all duration-200 cursor-pointer ${
                      simulatedRole === UserRole.STORE
                        ? "bg-white text-emerald-600 shadow-[0_3px_10px_rgba(0,0,0,0.06)] border border-slate-200/45 font-black scale-[1.02]"
                        : "text-slate-500 hover:text-slate-900 font-semibold"
                    }`}
                  >
                    <ChefHat className="h-3.5 w-3.5" />
                    <span className="text-[9px] mt-0.5 uppercase tracking-wide font-black">
                      {language === "AR" ? "حانوت" : language === "FR" ? "Hanout" : "Hanout"}
                    </span>
                  </button>
                  <button
                    onClick={() => setSimulatedRole(UserRole.DRIVER)}
                    className={`flex-1 flex flex-col items-center justify-center py-2 rounded-xl transition-all duration-200 cursor-pointer ${
                      simulatedRole === UserRole.DRIVER
                        ? "bg-white text-emerald-600 shadow-[0_3px_10px_rgba(0,0,0,0.06)] border border-slate-200/45 font-black scale-[1.02]"
                        : "text-slate-500 hover:text-slate-900 font-semibold"
                    }`}
                  >
                    <Bike className="h-3.5 w-3.5" />
                    <span className="text-[9px] mt-0.5 uppercase tracking-wide font-black">
                      {language === "AR" ? "موزع" : language === "FR" ? "Livreur" : "Livreur"}
                    </span>
                  </button>
                </div>
              ) : null}

              {/* BERBER TARIFIT ALERT POPUP DIALOG */}
              {tarifitAlert && (
                <div className="absolute inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl p-5 text-center shadow-2xl border-2 border-black max-w-[280px] animate-scale-in">
                    <span className="text-3xl block mb-2">♓</span>
                    <h5 className="font-extrabold text-xs uppercase text-zinc-900">Tarifit Berber (Coming Soon)</h5>
                    <p className="text-[10px] text-zinc-650 mt-1 leading-normal italic">
                      "S dhi we3 dhar gharngh s zath! Amsas isegran dhi tidet."
                    </p>
                    <p className="text-[9.5px] text-slate-550 mt-2 font-medium">
                      High-fidelity Berber (Tarifit) translation packages are loading in the next major build release.
                    </p>
                    <button
                      onClick={() => setTarifitAlert(false)}
                      className="mt-4 w-full bg-slate-900 hover:bg-black text-white text-[10px] font-black py-2 rounded-xl transition"
                    >
                      Iqqen (Close)
                    </button>
                  </div>
                </div>
              )}

              {/* PHONE WORKSPACE SCROLL CONTENT */}
              <div className="flex-1 overflow-y-auto flex flex-col" id="phone-screen-content">
                
                {!isAuthenticated ? (
                  <div className="flex-1 flex flex-col justify-between p-4 bg-white" id="unauthenticated-cell-portal">
                    <div className="space-y-4">
                      <div className="text-center py-3">
                        <div className="w-11 h-11 bg-orange-50 rounded-full flex items-center justify-center border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] mx-auto mb-2 animate-pulse">
                          <Smartphone className="h-5 w-5 text-orange-600" />
                        </div>
                        <h4 className="font-display font-black text-sm uppercase text-slate-900 tracking-tight">Morocco Cellular Entry</h4>
                        <p className="text-[9px] text-zinc-400 mt-0.5">Please authorize your credentials to lock Mongoose database nodes.</p>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label className="text-[8.5px] font-black uppercase text-zinc-400 block mb-0.5">Contact Full Name</label>
                          <input 
                            type="text" 
                            value={tempName}
                            onChange={(e) => setTempName(e.target.value)}
                            className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-1 focus:ring-orange-500 font-bold"
                            placeholder="Youssef El Mansouri"
                          />
                        </div>
                        <div>
                          <label className="text-[8.5px] font-black uppercase text-zinc-400 block mb-0.5">Mobile Phone (GSM)</label>
                          <input 
                            type="text" 
                            value={tempPhone}
                            onChange={(e) => setTempPhone(e.target.value)}
                            className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-1 focus:ring-orange-500 font-mono font-bold"
                            placeholder="0661985472"
                          />
                          <p className="text-[8px] text-zinc-400 leading-tight mt-1 select-none">
                            💡 Phone ending in <span className="font-extrabold text-[#111]">1</span> signs in as <span className="font-extrabold">Rider / Livreur</span>; ending in <span className="font-extrabold text-[#111]">2</span> signs in as <span className="font-extrabold">Merchant / Hanout</span>.
                          </p>
                        </div>
                      </div>

                      {!otpSent ? (
                        <button
                          onClick={handleTriggerOTP}
                          className="w-full bg-slate-900 hover:bg-black text-white font-black p-2.5 rounded-xl text-[10.5px] transition duration-200"
                        >
                          Send Verification SMS
                        </button>
                      ) : (
                        <div className="space-y-2.5 bg-zinc-50 border border-zinc-150 p-3 rounded-2xl animate-fade-in">
                          <div>
                            <label className="text-[8px] font-black uppercase text-[#B45309] block mb-1 text-center">4-Digit Verification SMS Code</label>
                            <input 
                              type="text" 
                              value={otpInput}
                              onChange={(e) => setOtpInput(e.target.value)}
                              className="w-full text-center text-sm tracking-[0.5em] p-2 bg-white border border-amber-300 rounded-xl outline-none font-mono font-black"
                              placeholder="xxxx"
                              maxLength={4}
                            />
                            <p className="text-[8px] text-amber-700 text-center mt-1">Enter code `<span className="font-black">1234</span>` to authenticate instantly.</p>
                          </div>
                          <button
                            onClick={handleVerifyOTP}
                            className="w-full bg-orange-600 hover:bg-orange-700 text-white font-black p-2 rounded-xl text-[10.5px] transition"
                          >
                            Verify & Synchronize
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Onboarding Work With Us channels */}
                    <div className="border-t border-zinc-100 pt-3 mt-4">
                      <span className="text-[8px] font-black uppercase text-slate-400 tracking-wider block text-center mb-2">🤝 Partner Channels / Work With Us</span>
                      <div className="flex gap-2 text-[9.5px]">
                        <button
                          type="button"
                          onClick={() => handleOnboardWorkWithUs("DRIVER")}
                          className="flex-1 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-slate-800 py-1.5 rounded-xl font-bold flex flex-col items-center justify-center transition border border-slate-205 cursor-pointer"
                        >
                          <Bike className="h-3.5 w-3.5 text-emerald-600 mb-0.5" />
                          <span>Join as Rider</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOnboardWorkWithUs("STORE")}
                          className="flex-1 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-slate-800 py-1.5 rounded-xl font-bold flex flex-col items-center justify-center transition border border-slate-205 cursor-pointer"
                        >
                          <ChefHat className="h-3.5 w-3.5 text-orange-600 mb-0.5" />
                          <span>Join as Merchant</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    
                    {/* CLIENT ROLE CUSTOMER */}
                    {simulatedRole === UserRole.CUSTOMER && (
                      <motion.div
                        key="customer"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        className="p-3"
                      >
                      {customerActiveOrder ? (
                        customerActiveOrder.status === OrderStatus.DELIVERED ? (
                          <div className="bg-white rounded-2xl border-2 border-slate-900 p-4 flex flex-col gap-3 shadow-md animate-scale-in">
                            <div className="text-center">
                              <span className="text-3xl block mb-1">🎉</span>
                              <h4 className="font-display font-black text-xs uppercase tracking-tight text-slate-900">Order Completed successfully!</h4>
                              <p className="text-[9px] text-zinc-500">Traditional food safely delivered via physical Cash on Delivery.</p>
                            </div>

                            <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl space-y-2">
                              {/* Store review stars selection */}
                              <div>
                                <label className="text-[8.5px] font-black uppercase text-slate-450 block mb-0.5">Rate {customerActiveOrder.storeName}</label>
                                <div className="flex gap-1">
                                  {[1, 2, 3, 4, 5].map((s) => (
                                    <button 
                                      key={s} 
                                      onClick={() => setStoreRating(s)}
                                      type="button"
                                      className={`text-base transition ${storeRating >= s ? "grayscale-0 text-amber-500" : "grayscale opacity-30"}`}
                                    >
                                      ★
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Review text comment */}
                              <div>
                                <label className="text-[8.5px] font-black uppercase text-slate-450 block mb-0.5">Your Review Comment</label>
                                <input 
                                  type="text" 
                                  value={storeReviewText}
                                  onChange={(e) => setStoreReviewText(e.target.value)}
                                  placeholder="Authentic local tags, delicious Tanjia!"
                                  className="w-full text-xs p-1.5 border border-slate-250 bg-white rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 font-medium"
                                />
                              </div>

                              {/* Rider selection stars */}
                              <div>
                                <label className="text-[8.5px] font-black uppercase text-slate-450 block mb-0.5">Rate Rider Rachid</label>
                                <div className="flex gap-1">
                                  {[1, 2, 3, 4, 5].map((s) => (
                                    <button 
                                      key={s} 
                                      onClick={() => setDriverRating(s)}
                                      type="button"
                                      className={`text-base transition ${driverRating >= s ? "grayscale-0 text-amber-500" : "grayscale opacity-30"}`}
                                    >
                                      ★
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>

                            <button 
                              onClick={() => {
                                // trigger backend review submission simulation!
                                setRatingTargetOrder(customerActiveOrder.id);
                                setTimeout(() => {
                                  handleSubmitReviews();
                                  alert("Review submitted! Rating synced with persistent Mongoose collections.");
                                }, 50);
                              }}
                              className="w-full bg-slate-900 hover:bg-black text-white font-black py-2 rounded-xl text-[10.5px] transition"
                            >
                              Publish Review & Start New Trip
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3">
                            <div className="bg-amber-50 rounded-xl border border-amber-200 p-3.5 text-center flex flex-col items-center gap-1.5 shadow-3xs">
                              <Clock className="h-6 w-6 text-amber-600 animate-spin" style={{ animationDuration: '4s' }} />
                              <div>
                                <p className="text-[11px] text-amber-800 font-semibold uppercase tracking-wider">Tracking Active Order</p>
                                <p className="text-xs font-bold text-slate-800">Status: {customerActiveOrder.status}</p>
                              </div>
                              <span className="text-[9px] text-amber-700 bg-amber-100/60 px-2 py-0.5 rounded-full border border-amber-200 font-mono">
                                #{customerActiveOrder.id.slice(-6)}
                              </span>
                            </div>

                            <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col gap-2.5 shadow-3xs">
                              <h4 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-1.5 flex items-center justify-between">
                                <span>Delivery Details</span>
                                <span className="text-[9.5px] px-2 py-0.5 bg-emerald-50 text-emerald-850 font-bold rounded">CASH ONLY (COD)</span>
                              </h4>
                              <div className="text-[11px] flex flex-col gap-1.5">
                                <div>
                                  <span className="text-slate-450 uppercase text-[9px] font-bold block">Merchant</span>
                                  <span className="text-slate-800 font-medium">{customerActiveOrder.storeName}</span>
                                </div>
                                <div>
                                  <span className="text-slate-450 uppercase text-[9px] font-bold block">Delivery Landmark Point</span>
                                  <span className="text-slate-800 font-medium leading-relaxed block">{customerActiveOrder.deliveryLandmark}</span>
                                </div>
                                <div>
                                  <span className="text-slate-450 uppercase text-[9px] font-bold block">Your Contact Phone</span>
                                  <span className="text-slate-800 font-medium leading-relaxed block">{customerActiveOrder.customerPhone}</span>
                                </div>
                              </div>
                            </div>

                            <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col gap-2 shadow-3xs">
                              <h4 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-1.5">Order Bundle</h4>
                              {customerActiveOrder.items.map((item, idx) => (
                                <div key={idx} className="text-[11px] flex justify-between text-slate-700">
                                  <span>{item.quantity}x {item.name}</span>
                                  <span className="font-medium">{item.price * item.quantity} DH</span>
                                </div>
                              ))}
                              <div className="border-t border-slate-100 pt-2 flex justify-between text-[11.5px] font-bold text-slate-900">
                                <span>Total collectable by Livreur:</span>
                                <span className="text-emerald-700">{customerActiveOrder.total} DH</span>
                              </div>
                            </div>

                            {customerActiveOrder.status === OrderStatus.PENDING && (
                              <button
                                onClick={() => handleCancelOrder(customerActiveOrder.id)}
                                className="w-full bg-red-100 hover:bg-red-200 border border-red-200/55 p-2.5 rounded-xl text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-3xs cursor-pointer"
                              >
                                <Undo2 className="h-3.5 w-3.5" />
                                Cancel Order
                              </button>
                            )}

                            <div className="bg-blue-50 border border-blue-200/55 rounded-xl p-3 text-[10px] text-blue-800 leading-normal">
                              <span className="font-bold flex items-center gap-1 mb-0.5"><Info className="h-3.5 w-3.5" /> Moroccan Delivery Note:</span>
                              The Livreur (Rachid) will dial your cellular phone once they arrive near your provided landmark for door-to-door handoff. Keep your calling lines open!
                            </div>
                          </div>
                        )
                      ) : customerSelectedStore ? (
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                setCustomerSelectedStore(null);
                                setCart({});
                              }}
                              className="text-[11px] font-bold text-orange-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                            >
                              &larr; Shops
                            </button>
                            <span className="text-[11px] text-slate-400">/ Customize items</span>
                          </div>

                          {/* Merch Header details */}
                          <div className="bg-slate-900 text-white rounded-xl p-3.5 flex flex-col gap-0.5">
                            <span className="text-[9px] text-orange-400 font-bold uppercase tracking-wider">{customerSelectedStore.category}</span>
                            <h4 className="text-sm font-bold">{customerSelectedStore.name}</h4>
                            <p className="text-[10px] text-slate-350">{customerSelectedStore.neighborhood}, {customerSelectedStore.city}</p>
                          </div>

                          {/* Item Listing menu */}
                          <div className="flex flex-col gap-2">
                            <h5 className="text-[11px] text-slate-500 font-bold uppercase tracking-wider px-1">Chahiya Tayiba / Food list:</h5>
                            {customerSelectedStore.menu.map((menuItem) => {
                              const qty = cart[menuItem.id]?.qty || 0;
                              return (
                                <div key={menuItem.id} className="bg-white border border-slate-200/80 rounded-xl p-3 flex justify-between items-center gap-2 shadow-4xs">
                                  <div className="flex-1">
                                    <h6 className="text-[12px] font-bold text-slate-900">{menuItem.name}</h6>
                                    <p className="text-[10px] text-orange-600 font-medium">{menuItem.nameAr}</p>
                                    <p className="text-[10px] text-slate-450 leading-relaxed mt-0.5">{menuItem.description}</p>
                                    <span className="text-[11px] font-bold text-emerald-700 block mt-1">{menuItem.price} DH (MAD)</span>
                                  </div>

                                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full p-1 leading-none">
                                    {qty > 0 ? (
                                      <>
                                        <button
                                          onClick={() => removeFromCart(menuItem.id)}
                                          className="h-5 w-5 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-705 text-xs hover:bg-slate-300 font-semibold cursor-pointer"
                                        >
                                          -
                                        </button>
                                        <span className="text-xs font-bold w-4 text-center text-slate-800">{qty}</span>
                                        <button
                                          onClick={() => addToCart(menuItem)}
                                          className="h-5 w-5 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-705 text-xs hover:bg-slate-300 font-semibold cursor-pointer"
                                        >
                                          +
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        onClick={() => addToCart(menuItem)}
                                        className="text-[10.5px] font-bold bg-orange-600 text-white px-3 py-1 rounded-full hover:bg-orange-700 transition"
                                      >
                                        Add
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Cart Summary Form info */}
                          {currentTotalQuantity > 0 && (
                            <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col gap-3 shadow-3xs mt-2">
                              {/* Reliability indicator inside checkouts list */}
                              <div className="bg-amber-50 border border-amber-200 p-2 text-center rounded-xl flex items-center justify-between gap-1">
                                <span className="text-[9px] font-black uppercase text-amber-800">Your Client Reliability</span>
                                <span className="text-xs font-mono font-black text-amber-700">⭐ {clientTrustScore}%</span>
                              </div>

                              {clientTrustScore < 60 && (
                                <div className="bg-rose-50 border border-rose-250 p-2 rounded-lg text-[9px] text-rose-800 font-medium">
                                  ⚠️ Warning: High cancellation rate penalizes instant order acceptance dispatch!
                                </div>
                              )}

                              <h5 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-1.5">
                                {language === "AR" ? "تفاصيل التوصيل" : language === "FR" ? "Détails de Livraison" : "Core Delivery Details"}
                              </h5>
                              
                              <div>
                                <label className="text-[9.5px] font-bold uppercase text-slate-450 block mb-0.5">Contact Client Name</label>
                                <input
                                  type="text"
                                  value={clientName}
                                  onChange={(e) => setClientName(e.target.value)}
                                  className="w-full text-xs p-1.5 border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 font-medium"
                                  placeholder="Youssef El Mansouri"
                                />
                              </div>

                              <div>
                                <label className="text-[9.5px] font-bold uppercase text-slate-450 block mb-[3px]">Mobile Phone for Livreur call</label>
                                <input
                                  type="text"
                                  value={clientPhone}
                                  onChange={(e) => setClientPhone(e.target.value)}
                                  className="w-full text-xs p-1.5 border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 font-medium"
                                  placeholder="e.g., 0661985472"
                                />
                              </div>

                              {/* Dual Geolocation method selector */}
                              <div>
                                <label className="text-[9.5px] font-bold uppercase text-slate-450 block mb-1">Geolocation Dispatch Mode</label>
                                <div className="grid grid-cols-2 gap-1.5 mb-2">
                                  <button 
                                    onClick={() => setGeolocationMethod("GPS")}
                                    type="button"
                                    className={`py-1 rounded text-[9.5px] font-black border transition-all ${
                                      geolocationMethod === "GPS"
                                        ? "bg-slate-900 text-white border-black" 
                                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                    }`}
                                  >
                                    🛰️ GPS Auto
                                  </button>
                                  <button 
                                    onClick={() => setGeolocationMethod("MANUAL")}
                                    type="button"
                                    className={`py-1 rounded text-[9.5px] font-black border transition-all ${
                                      geolocationMethod === "MANUAL"
                                        ? "bg-slate-900 text-white border-black" 
                                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                    }`}
                                  >
                                    ✍️ Manual Address
                                  </button>
                                </div>
                                
                                {geolocationMethod === "GPS" ? (
                                  <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-1.5">
                                    <div className="text-[9px] font-mono leading-tight">
                                      <span className="text-[7.5px] text-slate-400 block font-bold uppercase">SATELLITE POSITION FIX</span>
                                      <span className="text-emerald-700 font-extrabold">{gpsCoordinates.lat.toFixed(4)}° N, {gpsCoordinates.lng.toFixed(4)}° W</span>
                                    </div>
                                    <button 
                                      onClick={() => {
                                        const jitterLat = 31.6295 + (Math.random() - 0.5) * 0.05;
                                        const jitterLng = -7.9811 + (Math.random() - 0.5) * 0.05;
                                        setGpsCoordinates({ lat: jitterLat, lng: jitterLng });
                                        addSocketLog("🛰️ Calibrated device high-precision geolocation satellite coordinates.");
                                      }}
                                      type="button"
                                      className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-350 text-emerald-800 text-[8.5px] font-black px-2 py-0.5 rounded cursor-pointer"
                                    >
                                      Re-Fix GPS
                                    </button>
                                  </div>
                                ) : (
                                  <input 
                                    type="text" 
                                    value={manualAddress}
                                    onChange={(e) => setManualAddress(e.target.value)}
                                    className="w-full text-xs p-1.5 border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 font-medium"
                                    placeholder="e.g. Maarif, Rue Abou Hanifa, Casablanca, Maroc"
                                  />
                                )}
                              </div>

                              <div>
                                <label className="text-[9.5px] font-bold uppercase text-slate-450 block mb-0.5">Strict Landmark Address description</label>
                                <textarea
                                  value={landmarkInput}
                                  onChange={(e) => setLandmarkInput(e.target.value)}
                                  className="w-full text-xs p-1.5 border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 font-medium"
                                  placeholder="Maarif, Rue 4, next to Cafe de Paris, opposite Bab Al-Hassani Mosque."
                                  rows={3}
                                />
                                <span className="text-[9px] text-slate-400 block mt-0.5 leading-tight text-right">Must provide helpful visual guide markers.</span>
                              </div>

                              <div className="bg-amber-50 border border-amber-200/60 p-2.5 rounded-lg flex items-center gap-1.5">
                                <CreditCard className="h-4 w-4 text-amber-700 shrink-0" />
                                <span className="text-[10px] text-amber-850 font-semibold">Payment: CASH ONLY ON DELIVERY (Cash à la livraison)</span>
                              </div>

                              <div className="border-t border-slate-100 pt-2.5 text-[11px] text-slate-650 flex flex-col gap-1">
                                <div className="flex justify-between">
                                  <span>Subtotal:</span>
                                  <span className="font-semibold text-slate-950">{currentSubtotal} DH</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Livreur Service Fee:</span>
                                  <span className="font-semibold text-slate-950">15 DH</span>
                                </div>
                                <div className="flex justify-between text-xs font-bold text-slate-950 border-t border-slate-100 pt-1.5 mt-1">
                                  <span>Total to Pay:</span>
                                  <span className="text-emerald-700">{currentSubtotal + 15} DH</span>
                                </div>
                              </div>

                              <button
                                onClick={handlePlaceOrder}
                                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold p-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/10 cursor-pointer text-center"
                              >
                                <ShoppingBag className="h-4 w-4" />
                                Dispatch Order (Cash COD)
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3" id="customer-active-home">
                          {/* Client Profile Widget */}
                          <div className="bg-white border text-xs border-zinc-150 p-2.5 rounded-xl flex items-center justify-between shadow-4xs">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-orange-100 flex items-center justify-center font-bold text-xs shadow-3xs">
                                👤
                              </div>
                              <div className="leading-tight">
                                <h6 className="text-[11px] font-black text-slate-800 truncate max-w-[120px]">{clientName || "Youssef"}</h6>
                                <p className="text-[8.5px] text-zinc-450 font-mono">{clientPhone}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="text-[7.5px] font-mono font-black text-zinc-400 block uppercase">RELIABILITY VALUE</span>
                              <span className="text-[10px] font-black text-amber-600 bg-amber-50 border border-amber-200/50 px-1.5 py-0.5 rounded-md">
                                ⭐ {clientTrustScore}%
                              </span>
                            </div>
                          </div>

                          <div 
                            className="relative overflow-hidden rounded-xl p-4 text-white shadow-md bg-cover bg-center h-28 flex flex-col justify-end"
                            style={{ backgroundImage: `url('https://images.unsplash.com/photo-1539650116574-8efeb43e2750?auto=format&fit=crop&w=600&q=80')` }}
                          >
                            <div className="absolute inset-0 bg-black/60 z-0" />
                            <div className="relative z-10 flex flex-col gap-0.5">
                              <span className="text-[9px] uppercase tracking-widest font-extrabold text-emerald-400">Morocco Specialty</span>
                              <h4 className="text-sm font-extrabold tracking-tight">Traditional Souk Delivery</h4>
                              <p className="text-[10.5px] text-slate-105 font-medium leading-normal mt-0.5">Place clean landmark order requests to Chez L-Haj and local partners!</p>
                            </div>
                          </div>

                          {/* ⚡ FLASH DEALS FEED (Renders list of returned items listed on flash) */}
                          {orders.some(o => o.status === OrderStatus.VENTE_FLASH) ? (
                            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-dashed border-amber-300 rounded-xl p-3 flex flex-col gap-2">
                              <h5 className="text-[10px] font-mono font-black text-amber-800 uppercase tracking-wider flex items-center gap-1">
                                <span className="animate-bounce">⚡</span> Souk Medina Flash Deals Feed
                              </h5>
                              <p className="text-[8.5px] text-amber-700 leading-normal">Failed customer no-show deliverers transformed to discount flash deals instantly:</p>
                              <div className="space-y-2">
                                {orders.filter(o => o.status === OrderStatus.VENTE_FLASH).map(flash => (
                                  <div key={flash.id} className="bg-white border border-amber-200 p-2 rounded-lg flex items-center justify-between gap-1 shadow-4xs">
                                    <div className="leading-tight">
                                      <p className="text-[10.5px] font-black text-zinc-900 truncate max-w-[150px]">{flash.items[0]?.name || "Traditional dish"}</p>
                                      <p className="text-[8.5px] text-orange-600 font-extrabold">Flash Discount: 40% OFF</p>
                                    </div>
                                    <button
                                      onClick={() => {
                                        // Clone the order and set to customer bundle queue checkout representation!
                                        const replacementTotal = Math.round(flash.total * 0.6);
                                        const rebuyOrder: DeliveryOrder = {
                                          ...flash,
                                          id: `ord_${Math.floor(100000 + Math.random() * 900000)}`,
                                          customerName: clientName,
                                          customerPhone: clientPhone,
                                          total: replacementTotal + 15,
                                          status: OrderStatus.PENDING,
                                          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                          updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                        };
                                        // Delete the old flash item so it is consumed
                                        setOrders(prev => prev.filter(o => o.id !== flash.id));
                                        setOrders(prev => [rebuyOrder, ...prev]);
                                        addSocketLog(`⚡ Client re-claimed Medina Flash Sale deal for ${replacementTotal} DH.`);
                                        alert("Successfully claimed Flash Deal! Order is dispatched pending store confirmation.");
                                      }}
                                      className="bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-[9px] px-2.5 py-1 rounded-lg transition"
                                    >
                                      Grab Deal
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}

                          <h5 className="text-[10.5px] text-slate-500 font-black uppercase tracking-wider px-1">
                            {translations[language]?.discoverStores || "Discovered Stores:"}
                          </h5>
                          <div className="flex flex-col gap-2.5">
                            {MOROCCAN_STORES.map((store) => (
                              <button
                                key={store.id}
                                onClick={() => setCustomerSelectedStore(store)}
                                className="w-full bg-white border border-slate-200/80 rounded-xl p-2 text-left hover:border-orange-500/50 transition-all flex items-center justify-between gap-3 shadow-4xs cursor-pointer"
                              >
                                {store.image ? (
                                  <img 
                                    src={store.image} 
                                    alt={store.name} 
                                    className="w-12 h-12 rounded-lg object-cover bg-slate-100 shrink-0 border border-slate-100" 
                                  />
                                ) : (
                                  <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${store.imagePlaceholderColor} flex items-center justify-center text-white text-md font-black shrink-0`}>
                                    🇲🇦
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <span className="text-[9px] font-bold text-orange-600 uppercase tracking-wide block truncate">{store.category}</span>
                                  <h6 className="text-[12px] font-extrabold text-slate-900 leading-tight mt-0.5 truncate">{store.name}</h6>
                                  <p className="text-[10.5px] text-slate-500 mt-1 truncate">{store.neighborhood}, {store.city}</p>
                                </div>
                                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* CLIENT ROLE STORE / MERCHANT */}
                  {simulatedRole === UserRole.STORE && (
                    <motion.div
                      key="store"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="p-3 flex flex-col gap-3"
                    >
                      <div className="bg-white border border-slate-200 rounded-xl p-3 flex justify-between items-center shadow-4xs">
                        <div className="flex items-center gap-2">
                          <ChefHat className="h-4 w-4 text-orange-600" />
                          <div className="leading-tight">
                            <h4 className="text-[11.5px] font-bold text-slate-900">Chez L-Haj Kitchen</h4>
                            <p className="text-[9px] text-slate-400">Morocco partner console</p>
                          </div>
                        </div>
                        <span className="text-[9.5px] text-emerald-800 bg-emerald-50 px-2 py-0.5 font-bold rounded-full border border-emerald-100 uppercase font-mono">
                          Live Partner
                        </span>
                      </div>

                      {/* Store lists statistics */}
                      <div className="grid grid-cols-3 gap-1.5 text-center shadow-4xs">
                        <div className="bg-white border border-slate-200 p-2 rounded-lg">
                          <span className="text-xs font-bold text-slate-800 font-mono block">
                            {orders.filter((o) => o.status === OrderStatus.PENDING).length}
                          </span>
                          <span className="text-[9px] text-slate-400 font-bold uppercase block mt-0.5">Pending</span>
                        </div>
                        <div className="bg-white border border-slate-200 p-2 rounded-lg">
                          <span className="text-xs font-bold text-slate-800 font-mono block">
                            {orders.filter((o) => [OrderStatus.ACCEPTED, OrderStatus.PREPARING].includes(o.status)).length}
                          </span>
                          <span className="text-[9px] text-slate-400 font-bold uppercase block mt-0.5">Prep</span>
                        </div>
                        <div className="bg-white border border-slate-200 p-2 rounded-lg">
                          <span className="text-xs font-bold text-slate-800 font-mono block">
                            {orders.filter((o) => o.status === OrderStatus.READY).length}
                          </span>
                          <span className="text-[9px] text-slate-400 font-bold uppercase block mt-0.5">Ready</span>
                        </div>
                      </div>

                      <h5 className="text-[11px] text-slate-500 font-bold uppercase tracking-wider px-1">Orders Feed:</h5>

                      {orders.length === 0 ? (
                        <div className="bg-white border border-slate-200 border-dashed rounded-xl p-6 text-center flex flex-col items-center gap-2 shadow-4xs">
                          <ChefHat className="h-10 w-10 text-slate-350" />
                          <p className="text-[12.5px] font-bold text-slate-800">No active orders found</p>
                          <p className="text-[10px] text-slate-450 leading-normal">Switch to 👤 Customer role above, add delicious Moroccan items to your bundle queue and confirm cod order dispatch!</p>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3">
                          {orders.map((o) => {
                            const showAccept = o.status === OrderStatus.PENDING;
                            const showPrep = o.status === OrderStatus.ACCEPTED;
                            const showReady = o.status === OrderStatus.PREPARING;
                            
                            return (
                              <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col gap-2.5 shadow-3xs hover:border-slate-300 transition-all">
                                
                                <div className="flex justify-between items-start border-b border-slate-100 pb-1.5">
                                  <div>
                                    <span className="text-[10px] font-mono font-bold text-slate-400">ORDER #{o.id.slice(-6)}</span>
                                    <h6 className="text-[11px] font-bold text-slate-800 leading-tight mt-0.5">{o.customerName}</h6>
                                  </div>
                                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold border ${getSimStatusColor(o.status)}`}>
                                    {o.status}
                                  </span>
                                </div>

                                <div className="text-[10.5px] leading-relaxed">
                                  <span className="text-slate-400 uppercase text-[8.5px] font-bold block">Delivery Landmark Instruction</span>
                                  <p className="text-slate-705 font-medium leading-normal block">{o.deliveryLandmark}</p>
                                </div>

                                <div className="text-[11px] flex flex-col gap-0.5">
                                  <span className="text-slate-400 uppercase text-[8.5px] font-bold block mb-1">Ordered Bundle Items ({o.items.length})</span>
                                  {o.items.map((it, idx) => (
                                    <p key={idx} className="text-slate-800">• {it.quantity}x {it.name}</p>
                                  ))}
                                </div>

                                <div className="flex justify-between items-center bg-slate-50 p-2 rounded-lg border border-slate-100 text-[11px] font-semibold">
                                  <span className="text-slate-500">Total COD Collected:</span>
                                  <span className="text-emerald-700 font-bold">{o.total} DH</span>
                                </div>

                                {showAccept && (
                                  <button
                                    onClick={() => handleUpdateOrderStatus(o.id, OrderStatus.ACCEPTED)}
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold p-2 rounded-lg text-[11px] transition-all cursor-pointer"
                                  >
                                    Accept Order (قبول الطلب)
                                  </button>
                                )}

                                {showPrep && (
                                  <button
                                    onClick={() => handleUpdateOrderStatus(o.id, OrderStatus.PREPARING)}
                                    className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold p-2 rounded-lg text-[11px] transition-all cursor-pointer"
                                  >
                                    Start Prep (بدء التحضير)
                                  </button>
                                )}

                                {showReady && (
                                  <button
                                    onClick={() => handleUpdateOrderStatus(o.id, OrderStatus.READY)}
                                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold p-2 rounded-lg text-[11px] transition-all cursor-pointer"
                                  >
                                    Mark Ready (الطلب جاهز)
                                  </button>
                                )}

                                {o.status === OrderStatus.READY && (
                                  <div className="bg-slate-50 border border-slate-200 py-1.5 px-2 rounded-md flex items-center justify-center gap-1.5 text-[10px] text-slate-500">
                                    <Clock className="h-3.5 w-3.5 text-slate-400 rotate-0" />
                                    <span>Waiting for nearby Livreur dispatcher load</span>
                                  </div>
                                )}

                                {/* Hanout owner fallback rendering */}
                                {o.status === OrderStatus.RETURNED_TO_STORE && (
                                  <div className="bg-orange-50 border border-orange-250 p-2.5 rounded-lg text-[10px] space-y-1.5">
                                    <p className="font-extrabold text-orange-800 flex items-center gap-0.5">
                                      ⚠️ Absent Customer / Aborted Handoff
                                    </p>
                                    <div className="text-[9.5px] leading-tight text-slate-700 space-y-1">
                                      <p>
                                        The client did not meet the driver. Fallback configured: 
                                        <b className="text-black"> Return Store & Compensate Driver</b>.
                                      </p>
                                      <p className="font-semibold text-slate-900">
                                        Payout penalty to dispatch rider: 
                                        <span className="text-emerald-700 font-bold ml-1">
                                          {(o.total * (adminDriverFallbackRate / 100)).toFixed(1)} DH
                                        </span> ({adminDriverFallbackRate}% rate)
                                      </p>
                                    </div>
                                    <button
                                      onClick={() => {
                                        setOrders(prev => prev.filter(orderItem => orderItem.id !== o.id));
                                        addSocketLog(`💸 Hanout owner compensated Rider ${o.driverName} and closed order #${o.id.slice(-6)}.`);
                                        alert(`Compensated driver with ${(o.total * (adminDriverFallbackRate / 100)).toFixed(1)} DH from store vault. Order closed.`);
                                      }}
                                      className="w-full bg-slate-900 hover:bg-black text-white text-[9px] font-black py-1.5 rounded-md transition"
                                    >
                                      Disburse Rider Payout & Archive
                                    </button>
                                  </div>
                                )}

                                {o.status === OrderStatus.VENTE_FLASH && (
                                  <div className="bg-rose-50 border border-rose-200 p-2.5 rounded-lg text-[10px] leading-tight space-y-1 text-rose-800">
                                    <p className="font-extrabold flex items-center gap-1">
                                      ⚡ Listed as Medina Flash Deal!
                                    </p>
                                    <p className="text-[9px]">
                                      Since fallback is set to `allow_flash_fallback`, food bundle was relisted at 40% discount for other local consumers to buy on-the-fly.
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* CLIENT ROLE LIVREUR / DELIVERY DRIVER */}
                  {simulatedRole === UserRole.DRIVER && (
                    <motion.div
                      key="driver"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="p-3 flex flex-col gap-3"
                    >
                      <div className="bg-white border border-slate-200 rounded-xl p-3 flex justify-between items-center shadow-4xs">
                        <div className="flex items-center gap-2">
                          <Bike className="h-4 w-4 text-emerald-600 transform -scale-x-100" />
                          <div className="leading-tight">
                            <h4 className="text-[11.5px] font-bold text-slate-900">Rachid L-Livreur</h4>
                            <p className="text-[9px] text-slate-400">Rabat Medina dispatch</p>
                          </div>
                        </div>
                        <span className="text-[10px] text-emerald-850 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 font-bold font-mono">
                          Active Moto
                        </span>
                      </div>

                      {/* Active accepted deliveries */}
                      <h5 className="text-[11px] text-slate-500 font-bold uppercase tracking-wider px-1">Your Active Trip:</h5>
                      {orders.filter((o) => o.status === OrderStatus.PICKED_UP && o.driverId === "driver_rachid").length === 0 ? (
                        <div className="bg-slate-100 rounded-xl border border-dashed border-slate-300 p-4 text-center">
                          <p className="text-xs text-slate-500 font-semibold">No active courier task</p>
                          <p className="text-[9.5px] text-slate-400 leading-normal mt-0.5">Inspect the available pool below to claim and coordinate landmark routes!</p>
                        </div>
                      ) : (
                        orders.filter((o) => o.status === OrderStatus.PICKED_UP && o.driverId === "driver_rachid").map((active) => (
                          <div key={active.id} className="bg-white border border-slate-305/85 rounded-xl p-3.5 flex flex-col gap-2 shadow-sm">
                            <div className="flex justify-between items-center border-b border-slate-100 pb-1.5">
                              <span className="text-[10px] font-bold text-slate-500 uppercase font-mono">Active Run #{active.id.slice(-6)}</span>
                              <span className="text-xs font-bold text-emerald-700">{active.total} DH COD</span>
                            </div>

                            {/* Landmark routes map guide */}
                            <div className="text-[10.5px] space-y-2 border-l border-dashed border-slate-300 pl-3.5 relative">
                              <div className="relative">
                                <div className="absolute -left-[19.5px] top-0.5 h-2 w-2 rounded-full bg-orange-500 border border-white" />
                                <span className="text-slate-400 text-[8.5px] font-bold block uppercase">Pickup landmark</span>
                                <span className="text-slate-950 font-semibold">{active.storeName} ({active.storeNeighborhood})</span>
                              </div>
                              <div className="relative pt-1">
                                <div className="absolute -left-[19.5px] top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-600 border border-white" />
                                <span className="text-slate-400 text-[8.5px] font-bold block uppercase">Dropoff landmark (Client Address)</span>
                                <span className="text-slate-950 font-semibold leading-normal block">{active.deliveryLandmark}</span>
                              </div>
                            </div>

                            {/* Live phone calling interaction emulation */}
                            <div className="bg-slate-50 border border-slate-205 p-2 rounded-lg flex items-center justify-between gap-2 text-xs">
                              <span className="text-[10.5px] text-slate-650 font-bold truncate">Call Customer ({active.customerPhone})</span>
                              <button
                                onClick={() => handleSimulateCall(active.customerPhone, active.customerName)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white p-1.5 rounded-md transition-all cursor-pointer"
                                title="Coordinate Landmark details with Customer"
                              >
                                <Phone className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {/* Handover note */}
                            <div className="bg-amber-50 border border-amber-200/60 p-2.5 rounded-lg text-[9.5px] text-amber-800 leading-normal flex items-start gap-1">
                              <DollarSign className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                              <p>Collect exactly <span className="font-bold">{active.total} DH</span> cash physical bills upon delivery. No checks or visa accepted.</p>
                            </div>

                            <div className="flex gap-2">
                              <button
                                onClick={() => handleUpdateOrderStatus(active.id, OrderStatus.DELIVERED)}
                                className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white p-2.5 rounded-xl text-[10.5px] font-bold transition-all flex items-center justify-center gap-1 shadow-xs cursor-pointer text-center"
                              >
                                <Check className="h-4 w-4" />
                                Delivered
                              </button>
                              <button
                                onClick={() => {
                                  handleReportClientNoShow(active.id);
                                  alert("Client Absent reported! Reliability score deducted by 25%. Fallback applied.");
                                }}
                                className="flex-1 bg-rose-200 hover:bg-rose-300 text-rose-800 p-2.5 rounded-xl text-[10.5px] font-bold transition-all flex items-center justify-center gap-1 shadow-xs cursor-pointer text-center"
                              >
                                <X className="h-4 w-4" />
                                No-Show
                              </button>
                            </div>
                          </div>
                        ))
                      )}

                      {/* Pick up list pools */}
                      <h5 className="text-[11px] text-slate-500 font-bold uppercase tracking-wider px-1">Available to Claim:</h5>
                      {orders.filter((o) => o.status === OrderStatus.READY).length === 0 ? (
                        <div className="bg-white border border-slate-200 border-dashed rounded-xl p-4 text-center">
                          <p className="text-[11.5px] font-medium text-slate-450 leading-relaxed">No orders are labeled as READY currently.</p>
                          <p className="text-[9px] text-slate-400 leading-normal mt-0.5">Switch role back to 🏪 Store to accept and prepare active requests to trigger ready status!</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {orders.filter((o) => o.status === OrderStatus.READY).map((o) => (
                            <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-3 flex justify-between items-center gap-3 shadow-4xs">
                              <div className="flex-1 min-w-0">
                                <h6 className="text-[11px] font-bold text-slate-900 truncate">{o.storeName}</h6>
                                <p className="text-[9.5px] text-orange-600 font-bold uppercase">{o.storeNeighborhood}</p>
                                <p className="text-[10px] text-slate-500 truncate" title={o.deliveryLandmark}>To: {o.deliveryLandmark}</p>
                              </div>
                              <div className="flex flex-col items-end gap-1.5 shrink-0">
                                <span className="text-[11.5px] font-bold text-emerald-700 font-mono">{o.total} DH</span>
                                <button
                                  onClick={() => handleAcceptDelivery(o.id, "driver_rachid")}
                                  className="bg-sky-600 hover:bg-sky-700 text-white font-bold px-2.5 py-1 rounded text-[10px] transition cursor-pointer"
                                >
                                  Claim Tri
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
                )}
              </div>

              {/* Bottom simulated navigation bar inside of phone */}
              <div className="bg-white border-t border-slate-200/50 py-2.5 px-4 flex justify-around items-center text-slate-500 text-[10px] z-10 select-none font-medium">
                <div className="flex flex-col items-center gap-0.5 text-orange-600 font-semibold" id="tab-nav-home-footer">
                  <ShoppingBag className="h-4 w-4" />
                  <span>Delivery</span>
                </div>
                <div className="flex flex-col items-center gap-0.5 text-slate-400 cursor-not-allowed">
                  <MapPin className="h-4 w-4" />
                  <span>Souks Map</span>
                </div>
                <div className="flex flex-col items-center gap-0.5 text-slate-400 cursor-not-allowed">
                  <User className="h-4 w-4" />
                  <span>Hanut Profile</span>
                </div>
              </div>

            </div>
          </div>

          <div className="text-[11px] text-slate-600 text-center mt-3 bg-white px-4 py-2 border border-slate-200/80 rounded-xl max-w-[340px] shadow-3xs leading-relaxed" id="interactive-help-footer">
            <span className="font-bold text-orange-600">Simulate workflow: </span> Click the <span className="font-bold">👤 Customer</span>, <span className="font-bold">🏪 Store</span>, and <span className="font-bold">🏍️ Livreur</span> tabs directly above the phone frame to experience how order data reacts to different actions!
          </div>

        </div>

      </main>

      <footer className="bg-slate-900 text-slate-450 border-t border-slate-800/80 py-6 px-6 text-center text-xs mt-auto" id="applet-copyright">
        <p className="font-semibold text-slate-350">Moroccan Express Delivery Frontend Architecture • Developed for React Native & Expo Go SDK 54</p>
        <p className="text-[11px] text-slate-500 mt-1">Simulated via a shared client state, maintaining strict conformance to PostgreSQL schema user_role and order_status constraints.</p>
      </footer>
    </div>
  );
}

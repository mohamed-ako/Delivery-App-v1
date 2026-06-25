/**
 * app/(client)/restaurant.tsx
 * Premium Restaurant Menu Screen
 *
 * Overhauled UI/UX:
 *  - "+ Add" stays on page, swaps to inline quantity selector [- 1 +]
 *  - Premium card styling with soft bg, 16px radius, elevation, proportional images
 *  - Elevated obsidian "Examine Basket" bar with frosted-glass aesthetic
 *  - Spring scale micro-interactions on counter changes & basket updates
 *  - Uses shared design tokens (C, FONT) from constants/theme.ts
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Check, Clock, Info, Minus, Plus, ShoppingCart, Star, X } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Image, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { C, FONT } from "../../constants/theme";
import { selectStores } from "../../src/store/merchantSlice";
import { addToCart, removeFromCart } from "../../src/store/orderSlice";
import { RootState } from "../../src/store/store";

const { width } = Dimensions.get("window");
const CARD_GAP = 12;
const H_PADDING = 16;
const cardWidth = (width - H_PADDING * 2 - CARD_GAP) / 2;

// ─── Types ───────────────────────────────────────────────
export interface CustomOptionValue {
  name: string;
  price: number;
}

export interface ProductCustomizationField {
  id: string;
  _id?: string;
  groupName: string;
  type: string; // "RADIO" | "CHECKBOX"
  items?: CustomOptionValue[];
  values?: CustomOptionValue[];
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
  tags?: string[];
}

// ─── Spring Scale Component ──────────────────────────────
function SpringScale({ children, trigger }: { children: React.ReactNode; trigger: number }) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.15, useNativeDriver: true, damping: 8, stiffness: 200 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, damping: 12, stiffness: 180 }),
    ]).start();
  }, [trigger]);

  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

// ─── Main Screen ─────────────────────────────────────────
export default function RestaurantMenuScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id } = useLocalSearchParams<{ id: string }>();

  const store = useSelector(selectStores).find(r => r._id === id || r.id === id);
  const globalCart = useSelector((state: RootState) => state.orderState?.cart || []);
  const merchantCartItems = globalCart.filter((item: any) => item.storeId === id);

  // Modal state
  const [selectedProduct, setSelectedProduct] = useState<TraditionalMenuItem | null>(null);
  const [modalOptions, setModalOptions] = useState<ProductCustomizationField[]>([]);
  const [chosenOptions, setChosenOptions] = useState<{ [groupName: string]: CustomOptionValue[] }>({});

  // Basket bar spring trigger
  const [basketTrigger, setBasketTrigger] = useState(0);

  const totalCartItems = merchantCartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalCartCost = merchantCartItems.reduce((sum, item) => sum + (item.finalPricePerUnit * item.quantity), 0);

  // Increment basket trigger when totals change
  useEffect(() => {
    if (totalCartItems > 0) setBasketTrigger(prev => prev + 1);
  }, [totalCartItems, totalCartCost]);

  if (!store) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errorText}>Store information could not be found.</Text>
      </SafeAreaView>
    );
  }

  // Filter out unavailable items so clients can't see or order them
  const menuItems = (store.menu || []).filter((item: any) => item.isAvailable !== false);
  const tagsArray = store.category ? [store.category] : ["Kitchen"];

  // ── Item-Level Sub-Menu Category Filter ──────────────
  const [activeItemCategory, setActiveItemCategory] = useState<string | null>(null);

  // Extract unique item categories from menu items' tags
  const itemCategories = React.useMemo(() => {
    const cats = new Set<string>();
    menuItems.forEach((item: any) => {
      const tags = item.tags || [];
      tags.forEach((tag: string) => cats.add(tag));
    });
    return Array.from(cats);
  }, [menuItems]);

  // Filter menu items by active category
  const filteredMenuItems = React.useMemo(() => {
    if (!activeItemCategory) return menuItems;
    return menuItems.filter((item: any) => {
      const tags = item.tags || [];
      return tags.includes(activeItemCategory);
    });
  }, [menuItems, activeItemCategory]);

  // ── Handlers ──────────────────────────────────────────
  const handleAddToCart = useCallback((item: TraditionalMenuItem) => {
    let productOptions: ProductCustomizationField[] = [];
    if (item.options) {
      productOptions = typeof item.options === "string" ? JSON.parse(item.options) : item.options;
    }

    // If product has options, open customization modal
    if (productOptions && productOptions.length > 0) {
      setSelectedProduct(item);
      setModalOptions(productOptions);

      const defaultSelections: typeof chosenOptions = {};
      productOptions.forEach(group => {
        const choices = group.values || group.items || [];
        if (group.type === "RADIO" && choices.length > 0) {
          defaultSelections[group.groupName] = [choices[0]];
        } else {
          defaultSelections[group.groupName] = [];
        }
      });
      setChosenOptions(defaultSelections);
    } else {
      // No customization — add directly, STAY on this page
      dispatch(addToCart({
        storeId: id || "",
        storeName: store.name || "",
        storeNeighborhood: store.neighborhood || "Al Hoceima",
        item: {
          id: item.id || item._id,
          _id: item._id,
          name: item.name,
          nameAr: item.nameAr,
          price: item.price,
        },
        selectedOptions: [],
      }));
    }
  }, [dispatch, id, store]);

  const handleRemoveFromCart = useCallback((itemId: string) => {
    dispatch(removeFromCart({ itemId }));
  }, [dispatch]);

  const handleToggleOptionValue = useCallback((groupName: string, type: string, value: CustomOptionValue) => {
    if (type === "RADIO") {
      setChosenOptions(prev => ({ ...prev, [groupName]: [value] }));
    } else {
      setChosenOptions(prev => {
        const selectedGroupItems = [...(prev[groupName] || [])];
        const matchIndex = selectedGroupItems.findIndex(i => i.name === value.name);
        if (matchIndex > -1) {
          selectedGroupItems.splice(matchIndex, 1);
        } else {
          selectedGroupItems.push(value);
        }
        return { ...prev, [groupName]: selectedGroupItems };
      });
    }
  }, []);

  const handleConfirmCustomizationOptions = useCallback(() => {
    if (!selectedProduct) return;

    const extraOptionsCost = Object.values(chosenOptions)
      .flatMap(arr => arr)
      .reduce((total, option) => total + option.price, 0);

    const formattedOptionsPayload = Object.keys(chosenOptions).map(groupKey => ({
      groupName: groupKey,
      selected: chosenOptions[groupKey],
    }));

    dispatch(addToCart({
      storeId: id || "",
      storeName: store.name || "",
      storeNeighborhood: store.neighborhood || "Al Hoceima",
      item: {
        id: selectedProduct.id || selectedProduct._id,
        _id: selectedProduct._id,
        name: selectedProduct.name,
        nameAr: selectedProduct.nameAr,
        price: selectedProduct.price + extraOptionsCost,
      },
      selectedOptions: formattedOptionsPayload,
    }));

    setSelectedProduct(null);
    setModalOptions([]);
    setChosenOptions({});
  }, [selectedProduct, chosenOptions, dispatch, id]);

  // ── Render ────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeContainer} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.scrollPadding} showsVerticalScrollIndicator={false}>
        {/* ── Hero Image ──────────────────────────────── */}
        <View style={styles.heroContainer}>
          {store.image && store.image !== "default_food.png" ? (
            <Image
              source={{ uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${store.image}` }}
              style={styles.heroImage}
            />
          ) : (
            <View style={[styles.heroImage, { backgroundColor: C.surfaceAlt, justifyContent: "center", alignItems: "center" }]}>
              <Text style={{ fontSize: 48 }}>🍽️</Text>
            </View>
          )}
          <View style={styles.blurGradientOverlay} />
          <TouchableOpacity style={styles.floatingBackButton} onPress={() => router.back()} activeOpacity={0.8}>
            <ArrowLeft size={20} color={C.text} />
          </TouchableOpacity>
        </View>

        {/* ── Store Info ──────────────────────────────── */}
        <View style={styles.infoContainer}>
          <View style={styles.titleRow}>
            <Text style={styles.storeName}>{store.name}</Text>
            <View style={styles.ratingBox}>
              <Star size={14} color="#D97706" />
              <Text style={styles.ratingText}>{store.rating || "4.5"}</Text>
              <Text style={styles.reviewsCount}>({store.reviewsCount || "100+"})</Text>
            </View>
          </View>

          <Text style={styles.categoriesText}>{tagsArray.join(" • ")}</Text>

          <View style={styles.bannerMetaRow}>
            <View style={styles.badgeItem}>
              <Clock size={14} color={C.emerald} />
              <Text style={styles.badgeText}>{store.deliveryTime || "20-30"} mins</Text>
            </View>
            <View style={styles.metaDivider} />
            <View style={styles.badgeItem}>
              <ShoppingCart size={14} color={C.emerald} />
              <Text style={styles.badgeText}>
                {store.deliveryFee === 0 ? "Free" : `${store.deliveryFee} DH`} Delivery
              </Text>
            </View>
          </View>

          <View style={styles.noticeBox}>
            <Info size={14} color={C.muted} />
            <Text style={styles.noticeText}>Livreur orders require physical COD billing. Keep GSM open!</Text>
          </View>
        </View>

        {/* ── Item-Level Sub-Menu Category Filter Banner ── */}
        {itemCategories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: H_PADDING, marginBottom: 12 }}
            contentContainerStyle={{ gap: 8 }}
          >
            <TouchableOpacity
              style={[styles.itemCatPill, !activeItemCategory && styles.itemCatPillActive]}
              onPress={() => setActiveItemCategory(null)}
            >
              <Text style={[styles.itemCatPillText, !activeItemCategory && styles.itemCatPillTextActive]}>All</Text>
            </TouchableOpacity>
            {itemCategories.map(cat => (
              <TouchableOpacity
                key={cat}
                style={[styles.itemCatPill, activeItemCategory === cat && styles.itemCatPillActive]}
                onPress={() => setActiveItemCategory(activeItemCategory === cat ? null : cat)}
              >
                <Text style={[styles.itemCatPillText, activeItemCategory === cat && styles.itemCatPillTextActive]}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* ── Menu Grid ───────────────────────────────── */}
        <Text style={styles.sectionHeader}>Traditional Culinary Menu</Text>
        <View style={styles.twoColumnGrid}>
          {filteredMenuItems.map((item: any) => {
            const cartMatch = merchantCartItems.find((c: any) => c.itemId === (item._id || item.id));
            const qty = cartMatch ? cartMatch.quantity : 0;

            return (
              <View key={item._id || item.id} style={[styles.productCard, { width: cardWidth }]}>
                {/* Image Container — fixed aspect ratio */}
                <View style={styles.productImageContainer}>
                  {item.image && item.image !== "default_food.png" ? (
                    <Image
                      source={{ uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${item.image}` }}
                      style={styles.productImage}
                    />
                  ) : (
                    <View style={[styles.productImage, { backgroundColor: C.surfaceAlt, justifyContent: "center", alignItems: "center" }]}>
                      <Text style={{ fontSize: 32 }}>🍽️</Text>
                    </View>
                  )}
                  {item.discountPercentage > 0 && (
                    <View style={styles.discountBadge}>
                      <Text style={styles.discountBadgeText}>-{item.discountPercentage}%</Text>
                    </View>
                  )}
                </View>

                <View style={styles.productDetails}>
                  <Text style={styles.productTitle} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.productDescription} numberOfLines={2}>
                    {item.description || "Fresh, handcrafted delicious local dish prepared daily."}
                  </Text>

                  <View style={styles.priceRow}>
                    <View>
                      <Text style={styles.productPrice}>{item.price} DH</Text>
                      {item.oldPrice && (
                        <Text style={styles.oldPrice}>{item.oldPrice} DH</Text>
                      )}
                    </View>

                    {/* Inline Quantity Selector OR "+ Add" Button */}
                    {qty > 0 ? (
                      <SpringScale trigger={qty}>
                        <View style={styles.qtyControlsContainer}>
                          <TouchableOpacity
                            style={styles.qtyMinButton}
                            onPress={() => handleRemoveFromCart(item._id || item.id)}
                            activeOpacity={0.7}
                          >
                            <Minus size={14} color={C.text} />
                          </TouchableOpacity>
                          <Text style={styles.qtyTextLabel}>{qty}</Text>
                          <TouchableOpacity
                            style={styles.qtyAddButton}
                            onPress={() => handleAddToCart(item)}
                            activeOpacity={0.7}
                          >
                            <Plus size={14} color="#FFF" />
                          </TouchableOpacity>
                        </View>
                      </SpringScale>
                    ) : (
                      <TouchableOpacity
                        style={styles.addMiniButton}
                        onPress={() => handleAddToCart(item)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.addMiniButtonText}>+ Add</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* ── Customisation Modal ────────────────────────── */}
      <Modal visible={selectedProduct !== null} animationType="slide" transparent>
        <View style={styles.modalBackdropShadow}>
          <View style={styles.optionsSheetContainer}>
            <View style={styles.optionsSheetHeader}>
              <View>
                <Text style={styles.sheetProductName}>{selectedProduct?.name}</Text>
                <Text style={styles.sheetProductBasePrice}>Base Price: {selectedProduct?.price.toFixed(2)} DH</Text>
              </View>
              <TouchableOpacity
                style={styles.closeSheetCrossButton}
                onPress={() => { setSelectedProduct(null); setModalOptions([]); setChosenOptions({}); }}
              >
                <X size={20} color={C.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.optionsGroupItemsScroll} showsVerticalScrollIndicator={false}>
              {modalOptions.map((group, groupIndex) => {
                const optionChoices = group.values || group.items || [];
                return (
                  <View key={`${group.groupName}-${groupIndex}`} style={styles.optionGroupWrapperCard}>
                    <Text style={styles.optionGroupHeadingTitle}>
                      {group.groupName} {group.type === "RADIO" ? "(Required)" : "(Optional)"}
                    </Text>
                    <View style={styles.optionRowsStackLayout}>
                      {optionChoices.map((itemValue, valueIndex) => {
                        const isSelected = (chosenOptions[group.groupName] || [])
                          .some(selected => selected.name === itemValue.name);
                        return (
                          <TouchableOpacity
                            key={`${itemValue.name}-${valueIndex}`}
                            style={[styles.interactiveOptionRow, isSelected && styles.interactiveOptionRowSelected]}
                            onPress={() => handleToggleOptionValue(group.groupName, group.type, itemValue)}
                          >
                            <View style={styles.rowItemLeftBlock}>
                              {group.type === "RADIO" ? (
                                <View style={[styles.customRadioOuterBorder, isSelected && styles.customRadioOuterBorderSelected]}>
                                  {isSelected && <View style={styles.customRadioInnerCircleFill} />}
                                </View>
                              ) : (
                                <View style={[styles.customCheckboxOuterBorder, isSelected && styles.customCheckboxOuterBorderSelected]}>
                                  {isSelected && <Check size={12} color="#FFF" />}
                                </View>
                              )}
                              <Text style={styles.optionItemValueTextLabel}>{itemValue.name}</Text>
                              {itemValue.name === "Normal" && (
                                <View style={styles.defaultBadge}>
                                  <Text style={styles.defaultBadgeText}>Default</Text>
                                </View>
                              )}
                            </View>
                            <Text style={styles.optionItemValuePriceLabel}>
                              {itemValue.price > 0 ? `+${itemValue.price.toFixed(2)} DH` : "Free"}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.sheetFooterActionBlock}>
              <TouchableOpacity style={styles.sheetConfirmButtonCommit} onPress={handleConfirmCustomizationOptions}>
                <Text style={styles.sheetConfirmButtonCommitText}>Add to Basket</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Elevated Bottom "Examine Basket" Bar ───────── */}
      {totalCartItems > 0 && (
        <SpringScale trigger={basketTrigger}>
          <TouchableOpacity
            style={styles.floatingCartContainer}
            onPress={() => router.push({ pathname: "/(client)/cart", params: { id } })}
            activeOpacity={0.9}
          >
            {/* Item count circle */}
            <View style={styles.basketBadge}>
              <Text style={styles.basketBadgeText}>{totalCartItems}</Text>
            </View>

            {/* Label + Price */}
            <View style={styles.basketTextBlock}>
              <Text style={styles.basketTitle}>Basket Total</Text>
              <Text style={styles.basketPriceText}>{totalCartCost.toFixed(2)} DH</Text>
            </View>

            {/* CTA */}
            <View style={styles.basketActionButton}>
              <Text style={styles.basketActionButtonText}>Examine Basket</Text>
            </View>
          </TouchableOpacity>
        </SpringScale>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────
const styles = StyleSheet.create({
  // ── Layout ──────────────────────────────────────────
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: C.bg },
  errorText: { fontSize: FONT.base, color: C.red },
  safeContainer: { flex: 1, backgroundColor: C.bg },
  scrollPadding: { paddingBottom: 120 },

  // ── Hero ────────────────────────────────────────────
  heroContainer: { height: 200, width: "100%", position: "relative" },
  heroImage: { width: "100%", height: "100%", resizeMode: "cover" },
  blurGradientOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.15)" },
  floatingBackButton: { position: "absolute", top: Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 16, left: 16, backgroundColor: C.surface, padding: 8, borderRadius: 20, ...C.shadowSm },

  // ── Store Info ──────────────────────────────────────
  infoContainer: { padding: H_PADDING },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  storeName: { fontSize: FONT.xxl, fontWeight: FONT.weight.black, color: C.text },
  ratingBox: { flexDirection: "row", alignItems: "center" },
  ratingText: { fontWeight: FONT.weight.bold, color: C.text, marginRight: 2, fontSize: FONT.sm },
  reviewsCount: { color: C.muted, fontSize: FONT.xs },
  categoriesText: { color: C.textSecondary, marginVertical: 4, fontSize: FONT.sm },
  bannerMetaRow: { flexDirection: "row", alignItems: "center", marginVertical: 8 },
  badgeItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  badgeText: { fontSize: FONT.sm, color: C.textSecondary },
  metaDivider: { width: 4, height: 4, borderRadius: 2, backgroundColor: C.mutedLight, marginHorizontal: 8 },
  noticeBox: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.surfaceAlt, padding: 10, borderRadius: C.radiusXs, marginTop: 8 },
  noticeText: { fontSize: FONT.xs, color: C.textSecondary, flex: 1 },

  // ── Section ─────────────────────────────────────────
  sectionHeader: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text, marginHorizontal: H_PADDING, marginTop: 8, marginBottom: 12 },
  twoColumnGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: H_PADDING, gap: CARD_GAP },

  // ── Product Card ────────────────────────────────────
  productCard: {
    backgroundColor: C.surface,
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: CARD_GAP,
    ...C.shadowMd,
  },
  productImageContainer: {
    width: "100%",
    aspectRatio: 1.2,
    overflow: "hidden",
    backgroundColor: C.surfaceAlt,
  },
  productImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  discountBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: C.red,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  discountBadgeText: {
    color: "#FFF",
    fontSize: 9,
    fontWeight: FONT.weight.bold,
  },
  productDetails: { padding: 10 },
  productTitle: { fontSize: FONT.base, fontWeight: FONT.weight.bold, color: C.text },
  productDescription: { fontSize: FONT.xs, color: C.muted, marginVertical: 4, height: 32, lineHeight: 15 },
  priceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  productPrice: { fontSize: FONT.base, fontWeight: FONT.weight.bold, color: C.emerald },
  oldPrice: { fontSize: FONT.xs, color: C.mutedLight, textDecorationLine: "line-through", marginTop: 1 },

  // ── Add / Quantity Controls ─────────────────────────
  addMiniButton: {
    backgroundColor: C.emerald,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addMiniButtonText: { color: "#FFF", fontSize: FONT.sm, fontWeight: FONT.weight.bold },
  qtyControlsContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surfaceAlt,
    borderRadius: 8,
    overflow: "hidden",
  },
  qtyMinButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: C.surfaceAlt,
  },
  qtyAddButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: C.emerald,
  },
  qtyControlText: { fontSize: FONT.base, fontWeight: FONT.weight.bold, color: C.text },
  qtyTextLabel: { fontSize: FONT.base, fontWeight: FONT.weight.bold, paddingHorizontal: 8, minWidth: 20, textAlign: "center", color: C.text },

  // ── Floating Basket Bar ─────────────────────────────
  floatingCartContainer: {
    position: "absolute",
    bottom: 20,
    left: H_PADDING,
    right: H_PADDING,
    backgroundColor: "#1A1A2E",
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 18,
    ...C.shadowLg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  basketBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.accent,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  basketBadgeText: { color: "#FFF", fontSize: FONT.base, fontWeight: FONT.weight.black },
  basketTextBlock: { flex: 1 },
  basketTitle: { color: "rgba(255,255,255,0.5)", fontSize: FONT.xs, fontWeight: FONT.weight.semibold },
  basketPriceText: { color: "#FFF", fontWeight: FONT.weight.black, fontSize: FONT.md },
  basketActionButton: {
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  basketActionButtonText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },

  // ── Modal ───────────────────────────────────────────
  modalBackdropShadow: { flex: 1, backgroundColor: C.overlay, justifyContent: "flex-end" },
  optionsSheetContainer: { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "80%", padding: H_PADDING },
  optionsSheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  sheetProductName: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text },
  sheetProductBasePrice: { fontSize: FONT.sm, color: C.muted, marginTop: 2 },
  closeSheetCrossButton: { padding: 4 },
  optionsGroupItemsScroll: { marginBottom: 16 },
  optionGroupWrapperCard: { marginBottom: 20 },
  optionGroupHeadingTitle: { fontSize: FONT.base, fontWeight: FONT.weight.bold, color: C.textSecondary, marginBottom: 10 },
  optionRowsStackLayout: { gap: 8 },
  interactiveOptionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 12, borderRadius: C.radiusXs, borderWidth: 1, borderColor: C.border },
  interactiveOptionRowSelected: { borderColor: C.emerald, backgroundColor: C.emeraldLight },
  rowItemLeftBlock: { flexDirection: "row", alignItems: "center", gap: 10 },
  customRadioOuterBorder: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.border, justifyContent: "center", alignItems: "center" },
  customRadioOuterBorderSelected: { borderColor: C.emerald },
  customRadioInnerCircleFill: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.emerald },
  customCheckboxOuterBorder: { width: 18, height: 18, borderRadius: 4, borderWidth: 2, borderColor: C.border, justifyContent: "center", alignItems: "center" },
  customCheckboxOuterBorderSelected: { borderColor: C.emerald, backgroundColor: C.emerald },
  optionItemValueTextLabel: { fontSize: FONT.base, color: C.text },
  optionItemValuePriceLabel: { fontSize: FONT.sm, color: C.muted },
  sheetFooterActionBlock: { borderTopWidth: 1, borderColor: C.border, paddingTop: 12 },
  sheetConfirmButtonCommit: { backgroundColor: C.emerald, padding: 14, borderRadius: C.radiusSm, alignItems: "center" },
  sheetConfirmButtonCommitText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.base },

  // ── Item Category Filter Pills ──────────────────────
  itemCatPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: C.surfaceAlt,
    borderWidth: 1,
    borderColor: C.border,
  },
  itemCatPillActive: {
    backgroundColor: C.text,
    borderColor: C.text,
  },
  itemCatPillText: {
    fontSize: FONT.sm,
    color: C.textSecondary,
    fontWeight: FONT.weight.regular,
  },
  itemCatPillTextActive: {
    color: "#FFF",
    fontWeight: FONT.weight.bold,
  },

  // ── Default Badge ───────────────────────────────────
  defaultBadge: { backgroundColor: C.surfaceAlt, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 12, marginLeft: 8 },
  defaultBadgeText: { fontSize: 9, color: C.textSecondary, fontWeight: FONT.weight.semibold },
});
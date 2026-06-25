import { useRouter } from "expo-router";
import { Clock, Flame, Search, ShoppingCart, SlidersHorizontal, Star, Zap } from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, Dimensions, Easing, FlatList, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { C, FONT } from "../../constants/theme";
import { fetchAllStoresThunk, selectStores, TraditionalMenuItem, TraditionalStore } from "../../src/store/merchantSlice";
import { addToCart, clearCart, fetchActiveAdsThunk, fetchFailedDealsThunk, selectCartItems } from "../../src/store/orderSlice";
import { AppDispatch, RootState } from "../../src/store/store";

const { width } = Dimensions.get("window");
const CARD_GAP = 12;
const H_PADDING = 16;
const popCardWidth = 160;

// ─── Types ───────────────────────────────────────────────
interface AdBanner {
  id: string;
  merchantId: string;
  title: string;
  subtitle: string;
  image: string | null;
  rating: number;
  deliveryTime: string;
  cta: string;
}

interface FailedDeal {
  id: string;
  orderId: string;
  merchantId: string;
  merchantName: string;
  merchantImage: string | null;
  neighborhood: string;
  productName: string;
  originalPrice: number;
  dealPrice: number;
  discountPercentage: number;
  createdAt: string;
  expiresAt: string;
}

interface SearchResult {
  type: 'store' | 'item';
  store: TraditionalStore;
  item?: TraditionalMenuItem;
  relevance: number;
}

// ─── Animated Components ─────────────────────────────────
function FadeIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 400, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 400, delay, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }),
    ]).start();
  }, []);

  return <Animated.View style={{ opacity, transform: [{ translateY }] }}>{children}</Animated.View>;
}

// ─── Countdown Timer Component ───────────────────────────
function CountdownTimer({ expiresAt }: { expiresAt: string }) {
  const [remaining, setRemaining] = useState("");

  useEffect(() => {
    const update = () => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      if (diff <= 0) { setRemaining("Expired"); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      setRemaining(`${h}h ${m}m`);
    };
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  return (
    <View style={dealStyles.timerBadge}>
      <Clock size={10} color="#FFF" />
      <Text style={dealStyles.timerText}>{remaining}</Text>
    </View>
  );
}

// ─── Categories ──────────────────────────────────────────
const categories = [
  { name: "Deal", emoji: "🏷️" },
  { name: "Healthy", emoji: "🥑" },
  { name: "Asian", emoji: "🥢" },
  { name: "Burgers", emoji: "🍔" },
];

// ─── Main Screen ─────────────────────────────────────────
export default function ClientHomeScreen() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const merchants = useSelector(selectStores);
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const globalCart = useSelector(selectCartItems);
  const authStatus = useSelector((state: RootState) => state.auth.status);

  // ── Local State ───────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"rating" | "time" | null>(null);
  const [ads, setAds] = useState<AdBanner[]>([]);
  const [deals, setDeals] = useState<FailedDeal[]>([]);
  const [adsLoading, setAdsLoading] = useState(true);
  const [dealsLoading, setDealsLoading] = useState(true);
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  // ── Data Fetching ─────────────────────────────────────
  useEffect(() => { dispatch(fetchAllStoresThunk()); }, [dispatch]);

  useEffect(() => {
    const loadAds = async () => {
      try {
        const result = await dispatch(fetchActiveAdsThunk());
        if (fetchActiveAdsThunk.fulfilled.match(result)) setAds(result.payload);
      } finally { setAdsLoading(false); }
    };
    loadAds();
  }, [dispatch]);

  useEffect(() => {
    if (!currentUser?.id) { setDealsLoading(false); return; }
    const loadDeals = async () => {
      try {
        const result = await dispatch(fetchFailedDealsThunk(currentUser.id));
        if (fetchFailedDealsThunk.fulfilled.match(result)) setDeals(result.payload);
      } finally { setDealsLoading(false); }
    };
    loadDeals();
  }, [dispatch, currentUser?.id]);

  // ── Auto-advancing Ad Carousel ────────────────────────
  useEffect(() => {
    if (ads.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentAdIndex(prev => {
        const next = (prev + 1) % ads.length;
        flatListRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, [ads.length]);

  // ── Navigation ────────────────────────────────────────
  const handlePressStore = useCallback((storeId: string) => {
    router.push({ pathname: "/(client)/restaurant", params: { id: storeId } });
  }, [router]);

  const handlePressAd = useCallback((merchantId: string) => {
    router.push({ pathname: "/(client)/restaurant", params: { id: merchantId } });
  }, [router]);

  // ── RIGID SINGLE-STORE CART VALIDATION LAW (Requirement #4) ──
  const handleAddToCartWithValidation = useCallback((storeId: string, storeName: string, storeNeighborhood: string, item: any) => {
    // Check if cart has items from a DIFFERENT store
    if (globalCart.length > 0 && globalCart[0].storeId !== storeId) {
      Alert.alert(
        "Clear Basket?",
        "Your cart already contains items from another establishment. Would you like to empty your current basket to order from this store instead?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Confirm",
            style: "destructive",
            onPress: () => {
              dispatch(clearCart());
              // Small delay to ensure cart is cleared before adding
              setTimeout(() => {
                dispatch(addToCart({ storeId, storeName, storeNeighborhood, item, selectedOptions: [] }));
              }, 50);
            }
          }
        ]
      );
      return;
    }
    // Same store or empty cart — add directly
    dispatch(addToCart({ storeId, storeName, storeNeighborhood, item, selectedOptions: [] }));
  }, [globalCart, dispatch]);

  // ── Search & Filter Logic ─────────────────────────────
  const searchResults = useMemo<SearchResult[]>(() => {
    const results: SearchResult[] = [];
    const query = searchQuery.trim().toLowerCase();

    merchants.forEach(store => {
      // TWIN-LAYER FILTERING ENGINE: Store-level category filter
      // activeCategory strictly filters by the merchant's type/category taxonomy
      const storeCat = (store.category || "").toLowerCase();
      const catMatch = !activeCategory || storeCat === activeCategory.toLowerCase();
      
      const storeMatch = !query || store.name?.toLowerCase().includes(query) || store.city?.toLowerCase().includes(query) || storeCat.includes(query);

      // If store matches search + category, add it
      if (storeMatch && catMatch) {
        results.push({ type: 'store', store, relevance: query ? 100 : 50 });
      }

      // Search within menu items — only show available items
      if (query && store.menu) {
        store.menu.forEach(item => {
          if (item.isAvailable === false) return; // Skip unavailable items
          if (item.name?.toLowerCase().includes(query) || item.nameAr?.toLowerCase().includes(query) || item.description?.toLowerCase().includes(query)) {
            results.push({ type: 'item', store, item, relevance: 80 });
          }
        });
      }
    });

    // Sort by relevance
    results.sort((a, b) => b.relevance - a.relevance);
    return results;
  }, [merchants, searchQuery, activeCategory]);

  // ── Loading State ─────────────────────────────────────
  if (authStatus === "loading") {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: C.bg }}>
        <ActivityIndicator size="large" color={C.accent} />
      </SafeAreaView>
    );
  }

  // ── Render: Ad Carousel Item ──────────────────────────
  const renderAdItem = ({ item }: { item: AdBanner }) => (
    <TouchableOpacity
      style={adStyles.card}
      onPress={() => handlePressAd(item.merchantId)}
      activeOpacity={0.9}
    >
      <View style={adStyles.imageContainer}>
        {item.image ? (
          <Image source={{ uri: `https://sip-splinter-velcro.ngrok-free.dev${item.image}` }} style={adStyles.image} />
        ) : (
          <View style={[adStyles.image, { backgroundColor: C.accentLight, justifyContent: "center", alignItems: "center" }]}>
            <Text style={{ fontSize: 32 }}>🎉</Text>
          </View>
        )}
        <View style={adStyles.overlay}>
          <Text style={adStyles.title}>{item.title}</Text>
          <Text style={adStyles.subtitle}>{item.subtitle}</Text>
          <View style={adStyles.metaRow}>
            <Star size={12} color="#FFD700" />
            <Text style={adStyles.metaText}>{item.rating}</Text>
            <Text style={adStyles.metaDivider}>|</Text>
            <Clock size={12} color="#FFF" />
            <Text style={adStyles.metaText}>{item.deliveryTime}</Text>
          </View>
          <View style={adStyles.ctaBtn}>
            <Text style={adStyles.ctaText}>{item.cta}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  // ── Render: Deal Card ─────────────────────────────────
  const renderDealCard = (deal: FailedDeal) => (
    <TouchableOpacity
      key={deal.id}
      style={dealStyles.card}
      onPress={() => {
        // Auto-redirect to merchant + add item to cart via validation
        handleAddToCartWithValidation(
          deal.merchantId,
          deal.merchantName,
          deal.neighborhood,
          { id: deal.orderId, name: deal.productName, price: deal.dealPrice }
        );
        router.push({ pathname: "/(client)/restaurant", params: { id: deal.merchantId } });
      }}
      activeOpacity={0.9}
    >
      <View style={dealStyles.imageWrap}>
        {deal.merchantImage ? (
          <Image source={{ uri: `https://sip-splinter-velcro.ngrok-free.dev${deal.merchantImage}` }} style={dealStyles.image} />
        ) : (
          <View style={[dealStyles.image, { backgroundColor: C.redLight, justifyContent: "center", alignItems: "center" }]}>
            <Text style={{ fontSize: 24 }}>⚡</Text>
          </View>
        )}
        <View style={dealStyles.discountPill}>
          <Text style={dealStyles.discountText}>-{deal.discountPercentage}%</Text>
        </View>
        <CountdownTimer expiresAt={deal.expiresAt} />
      </View>
      <View style={dealStyles.info}>
        <Text style={dealStyles.productName} numberOfLines={1}>{deal.productName}</Text>
        <Text style={dealStyles.merchantName} numberOfLines={1}>{deal.merchantName}</Text>
        <View style={dealStyles.priceRow}>
          <Text style={dealStyles.dealPrice}>{deal.dealPrice} DH</Text>
          <Text style={dealStyles.originalPrice}>{deal.originalPrice} DH</Text>
        </View>
        <TouchableOpacity style={dealStyles.claimBtn} activeOpacity={0.8}>
          <Zap size={12} color="#FFF" />
          <Text style={dealStyles.claimText}>Claim & Buy Deal</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  // ── Render: Item Discovery Card (for search results) ──
  const renderItemCard = (result: SearchResult) => {
    if (result.type === 'store') {
      return (
        <TouchableOpacity
          key={`store-${result.store._id || result.store.id}`}
          style={searchStyles.itemCard}
          onPress={() => handlePressStore(result.store._id || result.store.id)}
          activeOpacity={0.9}
        >
          <Image
            source={result.store.image && result.store.image !== "default_food.png"
              ? { uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${result.store.image}` }
              : { uri: 'https://via.placeholder.com/150' }}
            style={searchStyles.itemImage}
          />
          <View style={searchStyles.itemInfo}>
            <Text style={searchStyles.itemName} numberOfLines={1}>{result.store.name}</Text>
            <Text style={searchStyles.itemMeta}>{result.store.category || 'Kitchen'} • {result.store.city}</Text>
            <View style={searchStyles.itemMetaRow}>
              <Star size={10} color="#D97706" />
              <Text style={searchStyles.itemMetaText}>{result.store.rating || '4.5'}</Text>
              <Text style={searchStyles.itemMetaDivider}>|</Text>
              <Clock size={10} color={C.muted} />
              <Text style={searchStyles.itemMetaText}>{result.store.deliveryTime || '25-35'} min</Text>
            </View>
          </View>
        </TouchableOpacity>
      );
    }

    // Item discovery card — clicking auto-redirects to restaurant + adds to cart
    const item = result.item!;
    return (
      <TouchableOpacity
        key={`item-${item.id || item._id}`}
        style={searchStyles.itemCard}
        onPress={() => {
          // Auto-Cart Pipeline Matrix: add item to cart, then navigate to restaurant
          handleAddToCartWithValidation(
            result.store._id || result.store.id,
            result.store.name,
            result.store.neighborhood || "Al Hoceima",
            { id: item.id || item._id, name: item.name, price: item.price }
          );
          handlePressStore(result.store._id || result.store.id);
        }}
        activeOpacity={0.9}
      >
        <Image
          source={item.image && item.image !== "default_food.png"
            ? { uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${item.image}` }
            : { uri: 'https://via.placeholder.com/100' }}
          style={searchStyles.itemImage}
        />
        <View style={searchStyles.itemInfo}>
          <Text style={searchStyles.itemName} numberOfLines={1}>{item.name}</Text>
          <Text style={searchStyles.itemMeta}>{result.store.name}</Text>
          <View style={searchStyles.priceTag}>
            <Text style={searchStyles.priceText}>{item.price} DH</Text>
          </View>
          {item.oldPrice && (
            <Text style={searchStyles.oldPrice}>{item.oldPrice} DH</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // ── Render ────────────────────────────────────────────
  return (
    <SafeAreaView style={s.safe}>
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.headerSub}>🇲🇦 FAST DISPATCH</Text>
          <Text style={s.headerTitle}>Morocco Express</Text>
        </View>
        <TouchableOpacity style={s.ordersBtn} onPress={() => router.push("/(client)/orders")}>
          <Text style={s.ordersBtnText}>My Orders 📦</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={s.searchRow}>
        <Search size={16} color={C.muted} />
        <TextInput
          style={s.searchInput}
          placeholder="Try 'pizza' or 'dumplings'..."
          placeholderTextColor={C.mutedLight}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <TouchableOpacity style={{ padding: 4 }}>
          <SlidersHorizontal size={16} color={C.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* ── 1. DYNAMIC ROTATING ADS BANNER ─────────────── */}
        <FadeIn delay={0}>
          {adsLoading ? (
            <View style={adStyles.loadingContainer}>
              <ActivityIndicator size="small" color={C.accent} />
            </View>
          ) : ads.length > 0 ? (
            <View style={adStyles.container}>
              <FlatList
                ref={flatListRef}
                data={ads}
                renderItem={renderAdItem}
                keyExtractor={item => item.id}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                snapToInterval={width - H_PADDING * 2}
                decelerationRate="fast"
                onMomentumScrollEnd={(e) => {
                  const index = Math.round(e.nativeEvent.contentOffset.x / (width - H_PADDING * 2));
                  setCurrentAdIndex(index);
                }}
                contentContainerStyle={{ paddingRight: H_PADDING }}
              />
              {/* Dots */}
              {ads.length > 1 && (
                <View style={adStyles.dotsContainer}>
                  {ads.map((_, i) => (
                    <View key={i} style={[adStyles.dot, i === currentAdIndex && adStyles.dotActive]} />
                  ))}
                </View>
              )}
            </View>
          ) : null}
        </FadeIn>

        {/* ── 3. FLASH LIQUIDATION DEALS ⚡ ──────────────── */}
        {deals.length > 0 && (
          <FadeIn delay={40}>
            <View style={dealStyles.section}>
              <View style={s.sectionRow}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Flame size={18} color={C.red} />
                  <Text style={[s.sectionTitle, { marginBottom: 0, paddingHorizontal: 0 }]}>Flash Liquidation Deals ⚡</Text>
                </View>
                <Text style={s.sectionLink}>See all</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: H_PADDING }}>
                {deals.map(renderDealCard)}
              </ScrollView>
            </View>
          </FadeIn>
        )}

        {/* ── 2. UNIFIED DISCOVERY SEARCH RESULTS ────────── */}
        {searchQuery.trim() ? (
          <FadeIn delay={80}>
            <View style={s.divider} />
            <Text style={s.sectionTitle}>
              {searchResults.length > 0
                ? `Results for "${searchQuery}"`
                : `No results for "${searchQuery}"`}
            </Text>
            {searchResults.length > 0 && (
              <View style={{ paddingHorizontal: H_PADDING }}>
                {searchResults.slice(0, 20).map(renderItemCard)}
              </View>
            )}
          </FadeIn>
        ) : (
          <>
            {/* Categories */}
            <FadeIn delay={80}>
              <Text style={s.sectionTitle}>Explore Souks & Kitchens</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }} contentContainerStyle={{ paddingRight: 24 }}>
                {categories.map(cat => {
                  const sel = activeCategory === cat.name;
                  return (
                    <TouchableOpacity key={cat.name} style={{ alignItems: "center", marginRight: 20 }} onPress={() => setActiveCategory(sel ? null : cat.name)}>
                      <View style={[s.catCircle, sel && s.catCircleActive]}>
                        <Text style={{ fontSize: 22 }}>{cat.emoji}</Text>
                      </View>
                      <Text style={[s.catLabel, sel && s.catLabelActive]}>{cat.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </FadeIn>

            {/* Filters */}
            <FadeIn delay={120}>
              <View style={{ flexDirection: "row", paddingHorizontal: 16, marginBottom: 12, gap: 8 }}>
                <TouchableOpacity style={[s.pill, sortBy === "rating" && s.pillActive]} onPress={() => setSortBy(sortBy === "rating" ? null : "rating")}>
                  <Text style={[s.pillText, sortBy === "rating" && s.pillTextActive]}>Top Rated 🌟</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.pill, sortBy === "time" && s.pillActive]} onPress={() => setSortBy(sortBy === "time" ? null : "time")}>
                  <Text style={[s.pillText, sortBy === "time" && s.pillTextActive]}>Fast Delivery ⚡</Text>
                </TouchableOpacity>
                {activeCategory && (
                  <TouchableOpacity style={[s.pill, { backgroundColor: C.redLight }]} onPress={() => setActiveCategory(null)}>
                    <Text style={{ fontSize: FONT.sm, color: C.red, fontWeight: FONT.weight.bold }}>Clear ×</Text>
                  </TouchableOpacity>
                )}
              </View>
            </FadeIn>

            {/* Store Listings */}
            {searchResults.length === 0 ? (
              <View style={{ padding: 40, alignItems: "center" }}>
                <Text style={{ color: C.muted, fontSize: FONT.base }}>No restaurants found.</Text>
              </View>
            ) : (
              <>
                {/* Popular */}
                <FadeIn delay={160}>
                  <View style={s.sectionRow}>
                    <Text style={s.sectionTitle}>Popular Brands</Text>
                    <Text style={s.sectionLink}>See all</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 24 }}>
                    {searchResults.filter(r => r.type === 'store').slice(0, 5).map((result) => {
                      const store = result.store;
                      const storeId = store._id || store.id || "";
                      return (
                        <TouchableOpacity key={`pop-${storeId}`} style={s.popCard} onPress={() => handlePressStore(storeId)} activeOpacity={0.9}>
                          <Image source={store.image && store.image !== "default_food.png" ? { uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${store.image}` } : { uri: 'https://via.placeholder.com/150' }} style={s.popImg} />
                          <View style={s.popBadge}><Text style={{ fontSize: 10, fontWeight: FONT.weight.bold }}>🌟 {store.rating || '4.5'}</Text></View>
                          <View style={{ padding: 10 }}>
                            <Text style={s.popName} numberOfLines={1}>{store.name}</Text>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 4 }}>
                              <Text style={{ fontSize: 10, color: C.muted }}>{store.deliveryTime || '25-35'} min</Text>
                              <Text style={{ fontSize: 10, color: C.mutedLight }}>•</Text>
                              <Text style={{ fontSize: 10, color: C.muted }}>Free Del.</Text>
                            </View>
                            <View style={s.tag}><Text style={s.tagText}>{store.category || 'Kitchen'}</Text></View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </FadeIn>

                {/* Favorites Grid */}
                <FadeIn delay={240}>
                  <View style={s.divider} />
                  <Text style={s.sectionTitle}>Your Picks</Text>
                  <Text style={s.sectionSub}>Handpicked traditional favorites for you</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, gap: 12 }}>
                    {searchResults.filter(r => r.type === 'store').slice(0, 4).map(result => {
                      const store = result.store;
                      const storeId = store._id || store.id || "";
                      return (
                        <TouchableOpacity key={`fav-${storeId}`} style={s.gridCard} onPress={() => handlePressStore(storeId)} activeOpacity={0.9}>
                          <View style={{ height: 100 }}>
                            <Image source={store.image && store.image !== "default_food.png" ? { uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${store.image}` } : { uri: 'https://via.placeholder.com/150' }} style={s.gridImg} />
                            <View style={s.gridBadge}><Text style={{ color: "#FFF", fontSize: 9, fontWeight: FONT.weight.bold }}>{store.rating || '4.5'}</Text></View>
                          </View>
                          <View style={{ padding: 10 }}>
                            <Text style={s.gridName} numberOfLines={1}>{store.name}</Text>
                            <Text style={{ fontSize: 10, color: C.muted }}>{store.deliveryTime || '20'} min • Free</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </FadeIn>

                {/* All Kitchens */}
                <FadeIn delay={320}>
                  <View style={s.divider} />
                  <Text style={s.sectionTitle}>All Kitchens near you</Text>
                  <View style={{ paddingHorizontal: 16 }}>
                    {searchResults.filter(r => r.type === 'store').map(result => {
                      const store = result.store;
                      const storeId = store._id || store.id || "";
                      return (
                        <TouchableOpacity key={`all-${storeId}`} style={s.rowCard} onPress={() => handlePressStore(storeId)} activeOpacity={0.9}>
                          <Image source={store.image && store.image !== "default_food.png" ? { uri: `https://sip-splinter-velcro.ngrok-free.dev/uploads/${store.image}` } : { uri: 'https://via.placeholder.com/150' }} style={s.rowImg} />
                          <View style={{ flex: 1 }}>
                            <Text style={s.rowName}>{store.name}</Text>
                            <Text style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>{store.category || 'Traditional'} • {store.city}</Text>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                              <Text style={{ fontSize: 10, color: C.textSecondary, fontWeight: FONT.weight.semibold }}>⭐ {store.rating || '4.5'}</Text>
                              <Text style={{ fontSize: 10, color: C.mutedLight }}>|</Text>
                              <Text style={{ fontSize: 10, color: C.textSecondary, fontWeight: FONT.weight.semibold }}>🕒 {store.deliveryTime || '30'} min</Text>
                              <Text style={{ fontSize: 10, color: C.mutedLight }}>|</Text>
                              <Text style={{ fontSize: 10, color: C.textSecondary, fontWeight: FONT.weight.semibold }}>🛵 Free</Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </FadeIn>
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: C.surface },
  headerSub: { fontSize: FONT.xs, fontWeight: FONT.weight.bold, color: C.accent, letterSpacing: 0.3 },
  headerTitle: { fontSize: FONT.xxl, fontWeight: FONT.weight.black, color: C.text },
  ordersBtn: { backgroundColor: C.accent, paddingHorizontal: 14, paddingVertical: 8, borderRadius: C.radiusXs },
  ordersBtnText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  searchRow: { flexDirection: "row", alignItems: "center", backgroundColor: C.surfaceAlt, borderRadius: C.radiusSm, paddingHorizontal: 14, height: 46, marginHorizontal: 16, marginBottom: 8, gap: 8, ...C.shadowSm },
  searchInput: { flex: 1, color: C.text, fontSize: FONT.base, fontWeight: FONT.weight.regular },
  scroll: { paddingBottom: 30 },
  sectionTitle: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text, paddingHorizontal: 16, marginBottom: 10 },
  sectionSub: { fontSize: FONT.sm, color: C.muted, paddingHorizontal: 16, marginBottom: 12 },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, marginBottom: 12 },
  sectionLink: { fontSize: FONT.base, color: C.accent, fontWeight: FONT.weight.semibold },
  divider: { height: 8, backgroundColor: C.surfaceAlt, marginVertical: 16 },
  catCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.surfaceAlt, justifyContent: "center", alignItems: "center", marginBottom: 6, ...C.shadowSm },
  catCircleActive: { backgroundColor: C.accentLight },
  catLabel: { fontSize: FONT.sm, color: C.textSecondary, fontWeight: FONT.weight.regular },
  catLabelActive: { color: C.accent, fontWeight: FONT.weight.bold },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: C.surfaceAlt },
  pillActive: { backgroundColor: C.text },
  pillText: { fontSize: FONT.sm, color: C.textSecondary, fontWeight: FONT.weight.regular },
  pillTextActive: { color: "#FFF" },
  popCard: { width: 160, marginRight: 16, borderRadius: C.radiusSm, backgroundColor: C.surface, ...C.shadowMd },
  popImg: { width: "100%", height: 110, borderTopLeftRadius: C.radiusSm, borderTopRightRadius: C.radiusSm },
  popBadge: { position: "absolute", top: 8, right: 8, backgroundColor: "rgba(255,255,255,0.92)", paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8 },
  popName: { fontSize: FONT.base, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 2 },
  tag: { backgroundColor: C.accentLight, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, alignSelf: "flex-start" },
  tagText: { fontSize: 9, color: C.accentDark, fontWeight: FONT.weight.semibold },
  gridCard: { width: "47%", backgroundColor: C.surface, borderRadius: C.radiusSm, marginBottom: 16, ...C.shadowSm },
  gridImg: { width: "100%", height: "100%", borderTopLeftRadius: C.radiusSm, borderTopRightRadius: C.radiusSm },
  gridBadge: { position: "absolute", bottom: 8, left: 8, backgroundColor: C.text, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  gridName: { fontSize: FONT.sm, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 2 },
  rowCard: { flexDirection: "row", backgroundColor: C.surface, borderRadius: C.radiusSm, padding: 10, marginBottom: 12, alignItems: "center", ...C.shadowSm },
  rowImg: { width: 72, height: 72, borderRadius: C.radiusXs, marginRight: 14 },
  rowName: { fontSize: FONT.md, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 2 },
});

// ─── Ad Carousel Styles ──────────────────────────────────
const adStyles = StyleSheet.create({
  container: { marginBottom: 8 },
  loadingContainer: { height: 160, justifyContent: "center", alignItems: "center" },
  card: { width: width - H_PADDING * 2, marginLeft: H_PADDING, borderRadius: C.radiusSm, overflow: "hidden", ...C.shadowMd },
  imageContainer: { width: "100%", height: 160, position: "relative" },
  image: { width: "100%", height: "100%", resizeMode: "cover" },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
    padding: 16,
  },
  title: { color: "#FFF", fontSize: FONT.lg, fontWeight: FONT.weight.black, marginBottom: 2 },
  subtitle: { color: "rgba(255,255,255,0.8)", fontSize: FONT.sm, marginBottom: 6 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8 },
  metaText: { color: "#FFF", fontSize: FONT.xs, fontWeight: FONT.weight.semibold },
  metaDivider: { color: "rgba(255,255,255,0.5)", marginHorizontal: 4 },
  ctaBtn: { backgroundColor: C.accent, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, alignSelf: "flex-start" },
  ctaText: { color: "#FFF", fontSize: FONT.sm, fontWeight: FONT.weight.bold },
  dotsContainer: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 8, gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.border },
  dotActive: { width: 20, height: 6, borderRadius: 3, backgroundColor: C.accent },
});

// ─── Deal Card Styles ───────────────────────────────────
const dealStyles = StyleSheet.create({
  section: { marginBottom: 8 },
  card: { width: 180, marginRight: 12, borderRadius: C.radiusSm, backgroundColor: C.surface, overflow: "hidden", ...C.shadowMd },
  imageWrap: { width: "100%", height: 110, position: "relative" },
  image: { width: "100%", height: "100%", resizeMode: "cover" },
  discountPill: { position: "absolute", top: 6, left: 6, backgroundColor: C.red, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  discountText: { color: "#FFF", fontSize: 10, fontWeight: FONT.weight.bold },
  timerBadge: { position: "absolute", bottom: 6, right: 6, backgroundColor: "rgba(0,0,0,0.6)", flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  timerText: { color: "#FFF", fontSize: 9, fontWeight: FONT.weight.bold },
  info: { padding: 10 },
  productName: { fontSize: FONT.sm, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 2 },
  merchantName: { fontSize: FONT.xs, color: C.muted, marginBottom: 4 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  dealPrice: { fontSize: FONT.base, fontWeight: FONT.weight.black, color: C.red },
  originalPrice: { fontSize: FONT.xs, color: C.mutedLight, textDecorationLine: "line-through" },
  claimBtn: { backgroundColor: C.red, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 6, borderRadius: 8 },
  claimText: { color: "#FFF", fontSize: FONT.xs, fontWeight: FONT.weight.bold },
});

// ─── Search Result Card Styles ──────────────────────────
const searchStyles = StyleSheet.create({
  itemCard: { flexDirection: "row", backgroundColor: C.surface, borderRadius: C.radiusSm, padding: 10, marginBottom: 10, alignItems: "center", ...C.shadowSm },
  itemImage: { width: 64, height: 64, borderRadius: C.radiusXs, marginRight: 12 },
  itemInfo: { flex: 1 },
  itemName: { fontSize: FONT.md, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 2 },
  itemMeta: { fontSize: FONT.xs, color: C.muted, marginBottom: 4 },
  itemMetaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  itemMetaText: { fontSize: FONT.xs, color: C.textSecondary, fontWeight: FONT.weight.semibold },
  itemMetaDivider: { color: C.mutedLight, marginHorizontal: 2 },
  priceTag: { backgroundColor: C.emeraldLight, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: "flex-start", marginTop: 2 },
  priceText: { fontSize: FONT.sm, color: C.emerald, fontWeight: FONT.weight.bold },
  oldPrice: { fontSize: FONT.xs, color: C.mutedLight, textDecorationLine: "line-through", marginTop: 1 },
});

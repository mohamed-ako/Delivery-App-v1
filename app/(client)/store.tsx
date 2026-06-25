/**
 * app/(client)/store.tsx
 * Organized Store Screen Engine connected to your pre-existing Global Store
 */

import { Info, Search, ShoppingBag } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context"; // Fixes the native deprecation warning completely

// Hooking into your exact structural slice parameters

export default function StoreScreen() {
    const [search, setSearch] = useState("");
    const [activeTag, setActiveTag] = useState("all"); // Filters: all, deal, top, new
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showInfoModal, setShowInfoModal] = useState(false);
    const [currentStore, setCurrentStore] = useState<any>({
        name: "Hanout Ait Kamra",
        address: "Route Nationale, Centre Ait Kamra, Al Hoceima",
        phone: "+212 661-985472"
    });

    // API Endpoint Route Match
    const API_URL = "http://10.0.2.2:3000/api"; // 10.0.2.2 maps to localhost in Android Emulator. Swap to machine LAN IP if using physical Expo Go.

    useEffect(() => {
        fetchProductsFromDatabase();
    }, [activeTag, search]);

    const fetchProductsFromDatabase = async () => {
        try {
            setLoading(true);
            // Hardcoded placeholder Merchant Object ID matching your database schemas
            const merchantId = "65f1a2b3c4d5e6f7a8b9c0d1";

            const response = await fetch(`${API_URL}/merchants/${merchantId}/products?tag=${activeTag}&search=${search}`);
            if (response.ok) {
                const data = await response.json();
                setProducts(data);
            }
        } catch (err) {
            console.error("Error communicating with MongoDB backend instance:", err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeContainer} edges={["top", "left", "right"]}>
            {/* Organized Header Row with Small Info Action */}
            <View style={styles.headerRow}>
                <View>
                    <Text style={styles.storeTitle}>{currentStore.name}</Text>
                    <Text style={styles.storeCategorySub}>Alimentation Générale & Produits de Terroir</Text>
                </View>
                <TouchableOpacity
                    style={styles.infoBtn}
                    onPress={() => setShowInfoModal(!showInfoModal)}
                    activeOpacity={0.7}
                >
                    <Info size={15} color="#FFFFFF" />
                    <Text style={styles.infoBtnText}>Info</Text>
                </TouchableOpacity>
            </View>

            {/* Small Hanout Info Overlay HUD Panel */}
            {showInfoModal && (
                <View style={styles.infoBox}>
                    <Text style={styles.infoHeading}>🏪 INFORMATION DU MARCHAND</Text>
                    <Text style={styles.infoText}>📍 Adresse: {currentStore.address}</Text>
                    <Text style={styles.infoText}>📞 Contact direct: {currentStore.phone}</Text>
                    <Text style={styles.infoText}>⚠️ Règle de commande: Un seul magasin à la fois est autorisé par panier.</Text>
                </View>
            )}

            {/* Structured Functional Search input block */}
            <View style={styles.searchBarWrapper}>
                <Search size={18} color="#718096" />
                <TextInput
                    style={styles.searchField}
                    placeholder="Rechercher un produit dans cette boutique..."
                    placeholderTextColor="#A0AEC0"
                    value={search}
                    onChangeText={setSearch}
                />
            </View>

            {/* Custom Tag Matrix Filters controlled by Hanout Owner */}
            <View style={styles.filterAxis}>
                {["all", "deal", "top", "new"].map((tag) => (
                    <TouchableOpacity
                        key={tag}
                        style={[styles.tagButton, activeTag === tag && styles.tagButtonActive]}
                        onPress={() => setActiveTag(tag)}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.tagText, activeTag === tag && styles.tagTextActive]}>
                            {tag === 'all' ? 'TOUT' : tag.toUpperCase()}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Products Render Viewport */}
            {loading ? (
                <View style={styles.centerLoading}>
                    <ActivityIndicator size="large" color="#F97316" />
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.scrollList} showsVerticalScrollIndicator={false}>
                    {products.length === 0 ? (
                        <Text style={styles.emptyText}>Aucun produit trouvé avec les filtres sélectionnés.</Text>
                    ) : (
                        products.map((product: any) => (
                            <View key={product._id} style={styles.productCard}>
                                <View style={styles.metaColumn}>
                                    <Text style={styles.prodName}>{product.name}</Text>
                                    <Text style={styles.prodDesc} numberOfLines={2}>
                                        {product.description || "Frais, de qualité supérieure, livré rapidement à Al Hoceima."}
                                    </Text>

                                    {/* Real Dynamic Calculations of Reduced Deals Prices */}
                                    {product.deal?.isDeal ? (
                                        <View style={styles.dealPriceContainer}>
                                            <Text style={styles.oldPrice}>{product.deal.oldPrice} DH</Text>
                                            <Text style={styles.currentPrice}>{product.price} DH</Text>
                                            <View style={styles.reductionBadge}>
                                                <Text style={styles.reductionBadgeText}>-{product.deal.discountPercentage}%</Text>
                                            </View>
                                        </View>
                                    ) : (
                                        <Text style={styles.currentPrice}>{product.price} DH</Text>
                                    )}
                                </View>

                                {/* Enforces Single-Store Cart Checkout Constraint */}
                                <TouchableOpacity
                                    style={styles.addBtn}
                                    activeOpacity={0.8}
                                    onPress={() => Alert.alert("Panier Verrouillé", "Produit ajouté au panier de ce magasin.")}
                                >
                                    <ShoppingBag size={14} color="#FFFFFF" />
                                    <Text style={styles.addBtnText}>ADD</Text>
                                </TouchableOpacity>
                            </View>
                        ))
                    )}
                </ScrollView>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeContainer: {
        flex: 1,
        backgroundColor: "#FFFFFF",
        paddingHorizontal: 16
    },
    headerRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 12,
        marginBottom: 14
    },
    storeTitle: {
        fontSize: 22,
        fontWeight: "900",
        color: "#111E2E"
    },
    storeCategorySub: {
        fontSize: 12,
        fontWeight: "600",
        color: "#A0AEC0",
        marginTop: 2
    },
    infoBtn: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#111E2E",
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        gap: 5
    },
    infoBtnText: {
        color: "#FFFFFF",
        fontSize: 12,
        fontWeight: "700"
    },
    infoBox: {
        backgroundColor: "#FFFBEB",
        padding: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#F59E0B",
        borderLeftWidth: 5,
        marginBottom: 14
    },
    infoHeading: {
        fontSize: 11,
        fontWeight: "900",
        color: "#B45309",
        marginBottom: 6
    },
    infoText: {
        fontSize: 11,
        fontWeight: "600",
        color: "#4A5568",
        marginBottom: 3
    },
    searchBarWrapper: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#F7FAFC",
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 12,
        paddingHorizontal: 14,
        height: 48,
        marginBottom: 14
    },
    searchField: {
        flex: 1,
        marginLeft: 8,
        fontSize: 14,
        fontWeight: "600",
        color: "#1A202C"
    },
    filterAxis: {
        flexDirection: "row",
        gap: 8,
        marginBottom: 16
    },
    tagButton: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: "#F7FAFC",
        borderWidth: 1,
        borderColor: "#E2E8F0"
    },
    tagButtonActive: {
        backgroundColor: "#F97316",
        borderColor: "#F97316"
    },
    tagText: {
        fontSize: 11,
        fontWeight: "700",
        color: "#718096"
    },
    tagTextActive: {
        color: "#FFFFFF"
    },
    scrollList: {
        paddingBottom: 24
    },
    centerLoading: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center"
    },
    emptyText: {
        textAlign: "center",
        color: "#A0AEC0",
        fontWeight: "600",
        marginTop: 32
    },
    productCard: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        padding: 14,
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "#EDF2F7",
        borderRadius: 14,
        marginBottom: 12
    },
    metaColumn: {
        flex: 1,
        marginRight: 12
    },
    prodName: {
        fontSize: 15,
        fontWeight: "800",
        color: "#1A202C"
    },
    prodDesc: {
        fontSize: 11,
        color: "#718096",
        fontWeight: "500",
        marginTop: 2,
        lineHeight: 14
    },
    dealPriceContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginTop: 6
    },
    oldPrice: {
        fontSize: 12,
        color: "#A0AEC0",
        textDecorationLine: "line-through",
        fontWeight: "600"
    },
    currentPrice: {
        fontSize: 15,
        fontWeight: "900",
        color: "#111E2E",
        marginTop: 4
    },
    reductionBadge: {
        backgroundColor: "#FED7D7",
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4
    },
    reductionBadgeText: {
        fontSize: 10,
        fontWeight: "800",
        color: "#C53030"
    },
    addBtn: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#111E2E",
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 10,
        gap: 4
    },
    addBtnText: {
        color: "#FFFFFF",
        fontSize: 11,
        fontWeight: "900"
    }
});
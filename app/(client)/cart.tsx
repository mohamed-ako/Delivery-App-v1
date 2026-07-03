import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Compass, ShoppingBag, Trash2 } from "lucide-react-native";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { C, FONT } from "../../constants/theme";
import { addNewOrder, clearCart, removeFromCart, selectCartItems } from "../../src/store/orderSlice";
import { fetchUserProfileThunk, OrderDbStatus, RootState } from "../../src/store/store";

const { width, height } = Dimensions.get("window");

export default function CartScreen() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { id: merchantId } = useLocalSearchParams<{ id: string }>();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  console.log("currentUser ; ; ; ", currentUser)
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [addressText, setAddressText] = useState(currentUser?.defaultLocation?.address || "");
  const [latitude, setLatitude] = useState(currentUser?.defaultLocation?.latitude ?? 35.2443);
  const [longitude, setLongitude] = useState(currentUser?.defaultLocation?.longitude ?? -3.9312);

  React.useEffect(() => {
    if (currentUser?.defaultLocation) {
      if (currentUser.defaultLocation.address) setAddressText(currentUser.defaultLocation.address);
      if (currentUser.defaultLocation.latitude !== undefined) setLatitude(currentUser.defaultLocation.latitude);
      if (currentUser.defaultLocation.longitude !== undefined) setLongitude(currentUser.defaultLocation.longitude);
    }
  }, [currentUser]);

  const globalCart = useSelector(selectCartItems) || [];
  const cartItems = globalCart.filter((item: any) => item.storeId === merchantId);
  const totalAmount = cartItems.reduce((sum, item) => sum + (item.finalPricePerUnit * item.quantity), 0);

  // Draggable FAB
  const pan = useRef(new Animated.ValueXY({ x: width - 80, y: height - 200 })).current;
  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { pan.setOffset({ x: (pan.x as any)._value, y: (pan.y as any)._value }); pan.setValue({ x: 0, y: 0 }); },
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: () => {
      pan.flattenOffset();
      if ((pan.x as any)._value < 0) pan.x.setValue(16);
      if ((pan.x as any)._value > width - 70) pan.x.setValue(width - 80);
      if ((pan.y as any)._value < 50) pan.y.setValue(60);
      if ((pan.y as any)._value > height - 120) pan.y.setValue(height - 140);
    }
  })).current;

  const handleGetGpsLocation = async () => {
    setIsFetchingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { Alert.alert("Permission Denied", "Location access was denied."); return; }
      const location = await Location.getCurrentPositionAsync({});
      setLatitude(location.coords.latitude);
      setLongitude(location.coords.longitude);
      setAddressText(`GPS: ${location.coords.latitude.toFixed(4)}, ${location.coords.longitude.toFixed(4)}`);
      Alert.alert("GPS Success 📍", "Location retrieved!");
    } catch (error: any) {
      Alert.alert("Location Error", error.message || "Could not retrieve GPS.");
    } finally { setIsFetchingLocation(false); }
  };

  // 📍 Address Bottom Sheet State
  const [showAddressSheet, setShowAddressSheet] = useState(false);
  const [newAddressLabel, setNewAddressLabel] = useState("");
  const [newAddressText, setNewAddressText] = useState("");
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  const handleSaveAddressToProfile = async () => {
    if (!newAddressText.trim() || !currentUser?.id) {
      Alert.alert("Missing Info", "Please enter an address.");
      return;
    }
    setIsSavingAddress(true);
    try {
      const res = await fetch(`https://sip-splinter-velcro.ngrok-free.dev/api/users/${currentUser.id}/addresses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: newAddressLabel || "Home",
          text: newAddressText,
          latitude,
          longitude,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAddressText(newAddressText);
        // Re-hydrate Redux state with updated profile (savedAddresses + defaultLocation)
        if (currentUser?.id) {
          dispatch(fetchUserProfileThunk(currentUser.id) as any);
        }
        Alert.alert("Address Saved ✅", "Delivery address has been saved to your profile.");
        setShowAddressSheet(false);
      } else {
        const errText = await res.text();
        Alert.alert("Error", errText.substring(0, 100));
      }
    } catch (err: any) {
      Alert.alert("Network Error", err.message || "Could not save address.");
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    setIsFetchingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { Alert.alert("Permission Denied", "Location access was denied."); return; }
      const location = await Location.getCurrentPositionAsync({});
      const lat = location.coords.latitude;
      const lng = location.coords.longitude;
      setLatitude(lat);
      setLongitude(lng);
      const addrText = `GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      setNewAddressText(addrText);
      Alert.alert("GPS Success 📍", "Location retrieved! Now save it.");
    } catch (error: any) {
      Alert.alert("Location Error", error.message || "Could not retrieve GPS.");
    } finally { setIsFetchingLocation(false); }
  };

  const handlePlaceOrder = async () => {
    if (cartItems.length === 0) return;
    
    const hasAddress = addressText && addressText.trim() !== "";
    const hasGps = latitude !== undefined && longitude !== undefined && latitude !== 0 && longitude !== 0;

    if (!hasAddress && !hasGps) {
      Alert.alert("Missing Delivery Info", "Please enter a delivery address or pin your GPS coordinates.");
      return;
    }
    
    setIsSubmitting(true);
    const resolvedAddress = hasAddress ? addressText : `GPS Location Pinned (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;

    const payload = {
      clientId: currentUser?.id || "CLIENT_ID",
      merchantId,
      items: cartItems.map(i => ({ productName: i.name, quantity: i.quantity, price: i.finalPricePerUnit, selectedOptions: i.selectedOptions || [] })),
      totalAmount,
      address: resolvedAddress,
      deliveryOverride: { phoneNumber: currentUser?.nom || "+212625051615", addressText: resolvedAddress, latitude, longitude }
    };

    try {
      const res = await fetch("https://sip-splinter-velcro.ngrok-free.dev/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        dispatch(addNewOrder({
          id: data._id || data.id || Math.random().toString(),
          customerId: currentUser?.id || "cust",
          customerName: currentUser ? `${currentUser.firstName || ""} ${currentUser.lastName || ""}` : "User",
          customerPhone: currentUser?.nom || "+212625051615",
          storeId: merchantId || "",
          storeName: cartItems[0]?.name || "Restaurant",
          storeNeighborhood: "Al Hoceima Center",
          deliveryLandmark: addressText,
          items: cartItems.map(i => ({ itemId: i.itemId, name: i.name, quantity: i.quantity, price: i.finalPricePerUnit, optionsSummary: i.selectedOptions?.map((o: any) => o.selected?.map((s: any) => s.name).join(", ")).join("; ") || "" })),
          subtotal: totalAmount, deliveryFee: 10, total: totalAmount + 10,
          status: OrderDbStatus.PENDING, createdAt: new Date().toISOString()
        }));
        Alert.alert("Success 🎉", "Your order has been placed!");
        dispatch(clearCart());
        router.replace("/(client)/orders");
      } else {
        const text = await res.text();
        Alert.alert("Error", text.substring(0, 150));
      }
    } catch (error: any) {
      Alert.alert("Network Error", error.message || "Could not connect.");
    } finally { setIsSubmitting(false); }
  };

  return (
    <SafeAreaView style={s.safe} edges={["bottom"]}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ArrowLeft size={18} color={C.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Your Basket</Text>
        <TouchableOpacity onPress={() => dispatch(clearCart())}>
          <Text style={{ color: C.red, fontWeight: FONT.weight.semibold, fontSize: FONT.base }}>Clear</Text>
        </TouchableOpacity>
      </View>

      {cartItems.length === 0 ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 12 }}>
          <ShoppingBag size={56} color={C.mutedLight} />
          <Text style={{ color: C.muted, fontSize: FONT.base }}>Your basket is empty.</Text>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
            {cartItems.map((item, idx) => (
              <View key={`${item.itemId}-${idx}`} style={s.itemCard}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.itemName}>{item.name}</Text>
                    <Text style={s.itemQty}>{item.quantity}x <Text style={{ color: C.accent, fontWeight: FONT.weight.bold }}>{item.finalPricePerUnit} DH</Text></Text>
                  </View>
                  <TouchableOpacity style={{ padding: 6 }} onPress={() => dispatch(removeFromCart({ itemId: item.itemId }))}>
                    <Trash2 size={16} color={C.red} />
                  </TouchableOpacity>
                </View>
                {item.selectedOptions?.length > 0 && (
                  <View style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: C.borderLight, paddingTop: 8, gap: 2 }}>
                    {item.selectedOptions.map((og: any) => (
                      <Text key={og.groupName} style={{ fontSize: FONT.sm, color: C.muted }}>• {og.groupName}: {og.selected.map((s: any) => s.name).join(", ")}</Text>
                    ))}
                  </View>
                )}
              </View>
            ))}

            {/* Address */}
            <View style={s.billingCard}>
              <Text style={s.billingTitle}>Delivery Location</Text>
              <TextInput
                style={s.addressInput}
                placeholder="Street, landmark, apartment..."
                value={addressText}
                onChangeText={setAddressText}
              />
              <TouchableOpacity style={s.gpsBtn} onPress={handleGetGpsLocation} disabled={isFetchingLocation}>
                <Compass size={14} color={C.accent} />
                <Text style={{ color: C.accent, fontWeight: FONT.weight.bold, fontSize: FONT.sm }}>
                  {isFetchingLocation ? "Fetching..." : "Pin GPS Coordinates"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Payment */}
            <View style={s.billingCard}>
              <Text style={s.billingTitle}>Payment Details</Text>
              <View style={s.billRow}>
                <Text style={s.billLabel}>Subtotal</Text>
                <Text style={s.billValue}>{totalAmount.toFixed(2)} DH</Text>
              </View>
              <View style={s.billRow}>
                <Text style={s.billLabel}>Delivery Fee</Text>
                <Text style={s.billValue}>15.00 DH</Text>
              </View>
              <View style={[s.billRow, { borderTopWidth: 1, borderTopColor: C.borderLight, paddingTop: 12, marginTop: 4 }]}>
                <Text style={{ fontSize: FONT.base, fontWeight: FONT.weight.bold, color: C.text }}>Total</Text>
                <Text style={{ fontSize: FONT.lg, fontWeight: FONT.weight.black, color: C.accent }}>{(totalAmount + 15).toFixed(2)} DH</Text>
              </View>
            </View>
          </ScrollView>

          {/* Footer */}
          <View style={s.footer}>
            <TouchableOpacity style={[s.checkoutBtn, isSubmitting && { opacity: 0.6 }]} onPress={handlePlaceOrder} disabled={isSubmitting}>
              {isSubmitting ? <ActivityIndicator color="#FFF" /> : <Text style={s.checkoutText}>Confirm & Send COD Order</Text>}
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Draggable FAB */}
      {cartItems.length > 0 && (
        <Animated.View {...panResponder.panHandlers} style={[pan.getLayout(), s.fab]}>
          <TouchableOpacity style={s.fabInner} onPress={() => Alert.alert("Quick Nav", "Floating context active.")} activeOpacity={0.85}>
            <ShoppingBag size={20} color="#FFF" />
            <View style={s.fabBadge}>
              <Text style={s.fabBadgeText}>{cartItems.reduce((s, i) => s + i.quantity, 0)}</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* 📍 Mandatory Bottom Sheet */}
      <Modal visible={showAddressSheet} transparent animationType="slide" onRequestClose={() => setShowAddressSheet(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
          <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }} activeOpacity={1} onPress={() => setShowAddressSheet(false)} />
          <View style={s.addressSheet}>
            <View style={s.sheetHandle} />
            <Text style={s.sheetTitle}>📍 Delivery Address Required</Text>
            <Text style={s.sheetSub}>Please enter your delivery address or use your current location to continue.</Text>

            {/* Label */}
            <Text style={s.sheetLabel}>Address Label</Text>
            <TextInput
              style={s.sheetInput}
              placeholder="e.g. Home, Work, etc."
              value={newAddressLabel}
              onChangeText={setNewAddressLabel}
            />

            {/* Address Text */}
            <Text style={s.sheetLabel}>Street / Landmark</Text>
            <TextInput
              style={s.sheetInput}
              placeholder="Street, building, apartment..."
              value={newAddressText}
              onChangeText={setNewAddressText}
              multiline
            />

            {/* Use Current Location */}
            <TouchableOpacity style={s.sheetGpsBtn} onPress={handleUseCurrentLocation} disabled={isFetchingLocation}>
              <Compass size={16} color={C.accent} />
              <Text style={{ color: C.accent, fontWeight: FONT.weight.bold, fontSize: FONT.sm }}>
                {isFetchingLocation ? "Fetching..." : "Use Current Location"}
              </Text>
            </TouchableOpacity>

            {/* Save & Continue */}
            <TouchableOpacity
              style={[s.sheetSaveBtn, isSavingAddress && { opacity: 0.6 }]}
              onPress={handleSaveAddressToProfile}
              disabled={isSavingAddress}
            >
              {isSavingAddress ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={s.sheetSaveText}>Save Address & Continue</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, backgroundColor: C.surface },
  backBtn: { width: 36, height: 36, justifyContent: "center", alignItems: "center", borderRadius: 18, backgroundColor: C.surfaceAlt },
  headerTitle: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text },
  itemCard: { backgroundColor: C.surface, borderRadius: C.radiusSm, padding: 14, marginBottom: 10, ...C.shadowSm },
  itemName: { fontSize: FONT.md, fontWeight: FONT.weight.bold, color: C.text },
  itemQty: { fontSize: FONT.sm, color: C.textSecondary, marginTop: 4 },
  billingCard: { backgroundColor: C.surface, borderRadius: C.radiusSm, padding: 16, marginTop: 10, ...C.shadowSm },
  billingTitle: { fontSize: FONT.base, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 12 },
  addressInput: { height: 44, backgroundColor: C.surfaceAlt, borderRadius: C.radiusXs, paddingHorizontal: 12, fontSize: FONT.sm, color: C.text, marginBottom: 10 },
  gpsBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.accentLight, paddingHorizontal: 12, paddingVertical: 8, borderRadius: C.radiusXs, borderStyle: "dashed", borderWidth: 1, borderColor: C.accentLight, alignSelf: "flex-start" },
  billRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  billLabel: { fontSize: FONT.sm, color: C.muted },
  billValue: { fontSize: FONT.sm, color: C.text, fontWeight: FONT.weight.semibold },
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: C.surface },
  checkoutBtn: { backgroundColor: C.accent, height: 50, borderRadius: C.radiusXs, justifyContent: "center", alignItems: "center" },
  checkoutText: { color: "#FFF", fontSize: FONT.md, fontWeight: FONT.weight.bold },
  fab: { position: "absolute", width: 54, height: 54, borderRadius: 27, elevation: 8, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4.65 },
  fabInner: { width: "100%", height: "100%", borderRadius: 27, backgroundColor: C.text, justifyContent: "center", alignItems: "center", position: "relative" },
  fabBadge: { position: "absolute", top: -4, right: -4, backgroundColor: C.accent, minWidth: 20, height: 20, borderRadius: 10, justifyContent: "center", alignItems: "center", paddingHorizontal: 4 },
  fabBadgeText: { color: "#FFF", fontSize: 10, fontWeight: FONT.weight.bold },
  // Address Bottom Sheet
  addressSheet: { backgroundColor: C.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  sheetHandle: { width: 40, height: 4, backgroundColor: C.borderLight, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetTitle: { fontSize: FONT.lg, fontWeight: FONT.weight.black, color: C.text, marginBottom: 6 },
  sheetSub: { fontSize: FONT.sm, color: C.muted, marginBottom: 20, lineHeight: 20 },
  sheetLabel: { fontSize: FONT.sm, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 6, marginTop: 4 },
  sheetInput: { height: 44, backgroundColor: C.surfaceAlt, borderRadius: C.radiusXs, paddingHorizontal: 12, fontSize: FONT.sm, color: C.text, marginBottom: 12 },
  sheetGpsBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.accentLight, paddingHorizontal: 16, paddingVertical: 12, borderRadius: C.radiusXs, borderStyle: "dashed", borderWidth: 1, borderColor: C.accent, justifyContent: "center", marginBottom: 16 },
  sheetSaveBtn: { backgroundColor: C.accent, height: 50, borderRadius: C.radiusXs, justifyContent: "center", alignItems: "center" },
  sheetSaveText: { color: "#FFF", fontSize: FONT.md, fontWeight: FONT.weight.bold },
});
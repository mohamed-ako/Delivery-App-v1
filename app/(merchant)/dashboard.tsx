import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import {
  ClipboardList,
  Clock,
  Compass,
  Edit3,
  Eye,
  Image as ImageIcon,
  Info,
  Landmark,
  Layers,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Store,
  Truck,
  X
} from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import OrderMerchantView from "./orders";
// Import your orders view component cleanly from your components path

import { useDispatch, useSelector } from "react-redux";
import { createMerchantStoreThunk, updateMerchantStoreThunk } from "../../src/store/merchantSlice";
import { AppDispatch, RootState } from "../../src/store/store";


export default function MerchantDashboardView() {
  const dispatch = useDispatch<AppDispatch>();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const allStores = useSelector((state: any) => state.merchant.stores);

  // ─── NEW NAVIGATION TAB CONTROLLER ───
  const [currentModule, setCurrentModule] = useState<"orders" | "profile">("orders");


  const targetId = currentUser?.id || currentUser?._id;
  const myStore = allStores.find((store: any) => store.ownerId === targetId || store.user_id === targetId);

  // Mode control state tracking hook
  const [isEditing, setIsEditing] = useState(false);

  // Form input state hooks
  const [storeName, setStoreName] = useState("");
  const [storeCategory, setStoreCategory] = useState("");
  const [storeDesc, setStoreDesc] = useState("");
  const [storePhone, setStorePhone] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [storeCity, setStoreCity] = useState("Al Hoceima");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [deliveryTime, setDeliveryTime] = useState("25");
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);

  // Separate & Optional GPS State Hook
  const [gpsCoords, setGpsCoords] = useState<{ latitude: string; longitude: string } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Open Google Maps application with exact coordinates extracted from store logs
  const handleOpenGoogleMaps = () => {
    let lat = "";
    let lng = "";

    if (myStore?.location?.coordinates && Array.isArray(myStore.location.coordinates)) {
      lng = String(myStore.location.coordinates[0]);
      lat = String(myStore.location.coordinates[1]);
    } else if (myStore?.location?.latitude && myStore?.location?.longitude) {
      lat = String(myStore.location.latitude);
      lng = String(myStore.location.longitude);
    }

    if (!lat || !lng || lat === "undefined" || lng === "undefined") {
      Alert.alert("Mapping Error", "No geographic coordinates are attached to this shop workspace.");
      return;
    }

    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    Linking.canOpenURL(mapUrl)
      .then((supported) => {
        if (supported) {
          Linking.openURL(mapUrl);
        } else {
          Alert.alert("Error", "Unable to open tracking platform mapping tools.");
        }
      })
      .catch(() => Alert.alert("Error", "An error occurred while launching maps."));
  };

  // Pre-populate input fields matching all properties safely (with full old data fallback)
  const handleEnterEditMode = () => {
    if (!myStore) return;
    setStoreName(myStore.name || "");
    setStoreCategory(myStore.category || myStore.type || "");
    setStoreDesc(myStore.description || "");
    setStorePhone(myStore.phone || "");
    setStoreAddress(myStore.address || myStore.neighborhood || "");
    setStoreCity(myStore.city || "Al Hoceima");
    setDeliveryFee(String(myStore.deliveryFee ?? "0"));
    setDeliveryTime(String(myStore.deliveryTime ?? "25"));
    setSelectedImageUri(myStore.image || null);

    if (myStore.location?.coordinates && Array.isArray(myStore.location.coordinates)) {
      setGpsCoords({
        latitude: String(myStore.location.coordinates[1]),
        longitude: String(myStore.location.coordinates[0]),
      });
    } else if (myStore.location?.latitude && myStore.location?.longitude) {
      setGpsCoords({
        latitude: String(myStore.location.latitude),
        longitude: String(myStore.location.longitude),
      });
    }
    setIsEditing(true);
  };

  const handleFetchGPS = async () => {
    setIsLocating(true);
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Location access was denied.");
        setIsLocating(false);
        return;
      }

      const liveLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setGpsCoords({
        latitude: String(liveLocation.coords.latitude),
        longitude: String(liveLocation.coords.longitude),
      });

      Alert.alert("GPS Locked", "Coordinates loaded successfully into form data.");
    } catch (error: any) {
      Alert.alert("GPS Error", "Could not retrieve live coordinates.");
    } finally {
      setIsLocating(false);
    }
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission Denied", "We need storage access authorization keys to choose photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled) {
      setSelectedImageUri(result.assets[0].uri);
    }
  };

  const handleSaveStoreData = async () => {
    if (!storeName || !storeCategory || !storePhone || !storeAddress || !storeCity || !selectedImageUri) {
      Alert.alert("Missing Configurations", "Please supply Name, Category, Phone, Address, City, and a Cover Image.");
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("name", storeName);
      formData.append("category", storeCategory);
      formData.append("type", storeCategory);
      formData.append("phone", storePhone);
      formData.append("address", storeAddress);
      formData.append("neighborhood", storeAddress);
      formData.append("city", storeCity);
      formData.append("deliveryFee", deliveryFee);
      formData.append("deliveryTime", deliveryTime);
      formData.append("description", storeDesc || "Standard traditional quality selection.");

      if (gpsCoords?.latitude && gpsCoords?.longitude) {
        formData.append("latitude", gpsCoords.latitude);
        formData.append("longitude", gpsCoords.longitude);
      }

      const isLocalFile =
        selectedImageUri.startsWith("file://") ||
        selectedImageUri.startsWith("content://") ||
        selectedImageUri.startsWith("/");

      if (isLocalFile) {
        const filename = selectedImageUri.split("/").pop() || "upload.jpg";
        const match = /\.(\w+)$/.exec(filename);
        const mimeType = match ? `image/${match[1]}` : `image/jpeg`;

        formData.append("image", {
          uri: selectedImageUri,
          name: filename,
          type: mimeType,
        } as any);
      } else {
        formData.append("image", myStore?.image || "");
      }

      if (isEditing) {
        const shopDatabaseId = myStore?.id || myStore?._id;
        if (!shopDatabaseId) {
          throw new Error("Unable to locate a valid unique Mongo record ID key.");
        }

        await dispatch(updateMerchantStoreThunk({ id: shopDatabaseId, formData })).unwrap();
        Alert.alert("Success", "Store profile updated successfully.");
        setIsEditing(false);
      } else {
        formData.append("user_id", targetId);
        formData.append("ownerId", targetId);
        await dispatch(createMerchantStoreThunk(formData)).unwrap();
        Alert.alert("Success", "Store profile registered successfully.");
      }
    } catch (err: any) {
      const errorMsg = typeof err === "object" ? (err.message || JSON.stringify(err)) : String(err);
      Alert.alert("Deployment Failure", errorMsg || "An unresolved validation error happened.");
    } finally {
      setIsUploading(false);
    }
  };

  const STATIC_ASSET_URL = "https://sip-splinter-velcro.ngrok-free.dev/uploads";

  // Safely evaluate coordinates arrays vs fields
  const displayLat = myStore?.location?.coordinates && Array.isArray(myStore.location.coordinates)
    ? myStore.location.coordinates[1]
    : myStore?.location?.latitude;

  const displayLng = myStore?.location?.coordinates && Array.isArray(myStore.location.coordinates)
    ? myStore.location.coordinates[0]
    : myStore?.location?.longitude;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      {myStore && !isEditing ? (
        <View style={styles.viewContainer}>
          {/* Hero Banner Layer with Custom Fallback Backgrounds */}
          <View style={styles.heroWrapper}>
            <Image
              source={{
                uri: myStore.image && (myStore.image.startsWith("http") || myStore.image.startsWith("file:"))
                  ? myStore.image
                  : `${STATIC_ASSET_URL}/${myStore.image}`
              }}
              style={styles.heroBanner}
            />
            <View style={styles.overlayGradient} />

            <View style={styles.floatingHeaderRow}>
              <View style={styles.categoryBadge}>
                <Layers size={12} color="#fff" />
                <Text style={styles.categoryBadgeText}>{myStore.category || myStore.type || "Shop"}</Text>
              </View>
              {myStore.isValidatedByAdmin && (
                <View style={styles.verifiedBadge}>
                  <ShieldCheck size={14} color="#fff" />
                  <Text style={styles.verifiedText}>Verified Merchant</Text>
                </View>
              )}
            </View>

            <View style={styles.floatingTitleContainer}>
              <Text style={styles.floatingStoreName}>{myStore.name}</Text>
              <View style={styles.ratingRow}>
                <Star size={14} color="#f59e0b" fill="#f59e0b" />
                <Text style={styles.ratingText}>{myStore.rating || "5.0"} ({myStore.reviewsCount || 0} reviews)</Text>
                <View style={[styles.statusIndicator, { backgroundColor: myStore.isOpen !== false ? "#10b981" : "#ef4444" }]} />
                <Text style={styles.statusText}>{myStore.isOpen !== false ? "Open Now" : "Closed"}</Text>
              </View>
            </View>
          </View>

          {/* Quick Metrics Delivery Strip Panel */}
          <View style={styles.metricsStrip}>
            <View style={styles.metricItem}>
              <Truck size={18} color="#4f46e5" />
              <Text style={styles.metricValue}>{myStore.deliveryFee === 0 ? "Free" : `${myStore.deliveryFee} DH`}</Text>
              <Text style={styles.metricLabel}>Delivery Fee</Text>
            </View>
            <View style={styles.dividerLine} />
            <View style={styles.metricItem}>
              <Clock size={18} color="#06b6d4" />
              <Text style={styles.metricValue}>{myStore.deliveryTime || "25"} min</Text>
              <Text style={styles.metricLabel}>Delivery Estimate</Text>
            </View>
          </View>

          {/* Details Content Card Body Block */}
          <View style={styles.detailsCard}>
            <View style={styles.infoSection}>
              <View style={styles.sectionTitleRow}>
                <Info size={16} color="#4a5568" />
                <Text style={styles.sectionLabel}>Store Description Summary</Text>
              </View>
              <Text style={styles.descriptionParagraph}>
                {myStore.description || "No description provided for this store profile workspace."}
              </Text>
            </View>

            {/* Structured Property Field Rows */}
            <View style={styles.propertyGrid}>
              <View style={styles.gridRow}>
                <View style={styles.iconContainer}>
                  <Landmark size={18} color="#4a5568" />
                </View>
                <View style={styles.propertyTextColumn}>
                  <Text style={styles.propertyTitle}>Street Location Address</Text>
                  <Text style={styles.propertyValue}>{myStore.address || myStore.neighborhood || "N/A"}</Text>
                </View>
              </View>

              <View style={styles.gridRow}>
                <View style={styles.iconContainer}>
                  <Compass size={18} color="#4a5568" />
                </View>
                <View style={styles.propertyTextColumn}>
                  <Text style={styles.propertyTitle}>City Region</Text>
                  <Text style={styles.propertyValue}>{myStore.city || "Al Hoceima"}</Text>
                </View>
              </View>

              <View style={styles.gridRow}>
                <View style={styles.iconContainer}>
                  <Phone size={18} color="#4a5568" />
                </View>
                <View style={styles.propertyTextColumn}>
                  <Text style={styles.propertyTitle}>Store Telephone Reference</Text>
                  <Text style={styles.propertyValue}>{myStore.phone || "N/A"}</Text>
                </View>
              </View>

              {/* Actionable Google Maps Tracker Row Link Block */}
              {displayLat && displayLng && (
                <TouchableOpacity style={styles.mapsInteractiveRow} onPress={handleOpenGoogleMaps} activeOpacity={0.8}>
                  <View style={styles.iconContainerActive}>
                    <MapPin size={22} color="#fff" />
                  </View>
                  <View style={styles.propertyTextColumn}>
                    <Text style={styles.mapsRowTitle}>GPS Geo-Lock Target Anchored</Text>
                    <Text style={styles.mapsRowCoordinates}>
                      {parseFloat(String(displayLat)).toFixed(6)}, {parseFloat(String(displayLng)).toFixed(6)}
                    </Text>
                    <View style={styles.actionMapHintRow}>
                      <Eye size={12} color="#15803d" />
                      <Text style={styles.mapLinkHintText}>Tap to project in Google Maps App</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}
            </View>

            {/* Form Toggle Modify Trigger Action Button */}
            <TouchableOpacity style={styles.actionModifyBtn} onPress={handleEnterEditMode}>
              <Edit3 size={16} color="#fff" />
              <Text style={styles.actionModifyBtnText}>Modify Configuration Parameters</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.formCard}>
          <View style={styles.formHeaderRow}>
            <View>
              <Text style={styles.formMainHeading}>
                {isEditing ? "Update Core Architecture" : "Register Store Instance"}
              </Text>
              <Text style={styles.formSubHeading}>Fill out database entry coordinates and variables</Text>
            </View>
            {isEditing && (
              <TouchableOpacity style={styles.closeEditModeButton} onPress={() => setIsEditing(false)}>
                <X size={18} color="#e53e3e" />
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.fieldLabel}>Shop Business Name *</Text>
          <TextInput style={styles.styledInput} placeholder="e.g., Cafe Ayoub" value={storeName} onChangeText={setStoreName} placeholderTextColor="#a0aec0" />

          <Text style={styles.fieldLabel}>Business Category Tag *</Text>
          <TextInput style={styles.styledInput} placeholder="e.g., Cafe, Restaurant, Hanout" value={storeCategory} onChangeText={setStoreCategory} placeholderTextColor="#a0aec0" />

          <Text style={styles.fieldLabel}>Direct Phone Connection *</Text>
          <TextInput style={styles.styledInput} placeholder="e.g., 0625051610" value={storePhone} onChangeText={setStorePhone} keyboardType="phone-pad" placeholderTextColor="#a0aec0" />

          <Text style={styles.fieldLabel}>Physical Street Address *</Text>
          <TextInput style={styles.styledInput} placeholder="e.g., Rue Barrio Haddou" value={storeAddress} onChangeText={setStoreAddress} placeholderTextColor="#a0aec0" />

          <Text style={styles.fieldLabel}>City Coordinates Origin *</Text>
          <TextInput style={styles.styledInput} placeholder="Al Hoceima" value={storeCity} onChangeText={setStoreCity} placeholderTextColor="#a0aec0" />

          {/* New Grid Row Inputs for Extended Parameters */}
          <View style={styles.formRowFieldsGrid}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.fieldLabel}>Delivery Fee (DH)</Text>
              <TextInput style={styles.styledInput} placeholder="0" value={deliveryFee} onChangeText={setDeliveryFee} keyboardType="numeric" placeholderTextColor="#a0aec0" />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.fieldLabel}>Est Time (Min)</Text>
              <TextInput style={styles.styledInput} placeholder="25" value={deliveryTime} onChangeText={setDeliveryTime} keyboardType="numeric" placeholderTextColor="#a0aec0" />
            </View>
          </View>

          <Text style={styles.fieldLabel}>Geographic Telemetry Tracking (Optional)</Text>
          <TouchableOpacity
            style={[styles.gpsFetchTriggerButton, gpsCoords && styles.gpsFetchTriggerButtonActive]}
            onPress={handleFetchGPS}
            disabled={isLocating}
          >
            {isLocating ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <MapPin size={16} color="#fff" />
                <Text style={styles.gpsFetchTriggerButtonText}>
                  {gpsCoords
                    ? `GPS Anchored (${parseFloat(gpsCoords.latitude).toFixed(4)}, ${parseFloat(gpsCoords.longitude).toFixed(4)})`
                    : "Calibrate Live Coordinates"}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.fieldLabel}>Workspace Profile Overview Description</Text>
          <TextInput
            style={[styles.styledInput, styles.styledTextArea]}
            placeholder="Write a clear statement overview about your business workspace establishment..."
            value={storeDesc}
            onChangeText={setStoreDesc}
            multiline
            numberOfLines={4}
            placeholderTextColor="#a0aec0"
          />

          <Text style={styles.fieldLabel}>Establishment Display Branding Asset *</Text>
          <TouchableOpacity style={styles.brandingAssetFrameButton} onPress={handlePickImage}>
            {selectedImageUri ? (
              <View style={{ width: "100%", height: "100%" }}>
                <Image
                  source={{
                    uri: selectedImageUri.startsWith("http") || selectedImageUri.startsWith("file:") || selectedImageUri.startsWith("content://")
                      ? selectedImageUri
                      : `${STATIC_ASSET_URL}/${selectedImageUri}`
                  }}
                  style={styles.brandingAssetPreviewImage}
                />
                <View style={styles.brandingAssetChangeOverlay}>
                  <Text style={styles.brandingAssetChangeText}>Tap to switch cover frame asset</Text>
                </View>
              </View>
            ) : (
              <View style={styles.brandingAssetPlaceholderContainer}>
                <ImageIcon size={32} color="#475569" />
                <Text style={styles.brandingAssetPlaceholderMainText}>Upload Cover Frame Asset</Text>
                <Text style={styles.brandingAssetPlaceholderSubText}>Landscape configurations recommended</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={[styles.mainSubmitCommitBtn, isUploading && styles.mainSubmitCommitBtnDisabled]} onPress={handleSaveStoreData} disabled={isUploading}>
            {isUploading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Store size={18} color="#fff" />
                <Text style={styles.mainSubmitCommitBtnText}>
                  {isEditing ? "Commit Saved Changes" : "Deploy Active Instance"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* ─── MASTER HEADER MODULE SELECTOR SWITCHER ─── */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => setCurrentModule("orders")}
          style={[styles.topBarButton, currentModule === "orders" && styles.topBarButtonActive]}
        >
          <ClipboardList size={18} color={currentModule === "orders" ? "#1E293B" : "#94A3B8"} />
          <Text style={[styles.topBarText, currentModule === "orders" && styles.topBarTextActive]}>Live Orders</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setCurrentModule("profile")}
          style={[styles.topBarButton, currentModule === "profile" && styles.topBarButtonActive]}
        >
          <Store size={18} color={currentModule === "profile" ? "#1E293B" : "#94A3B8"} />
          <Text style={[styles.topBarText, currentModule === "profile" && styles.topBarTextActive]}>Store Settings</Text>
        </TouchableOpacity>
      </View>

      {/* ─── CONDITIONAL CONTENT RENDERING MATRIX ─── */}
      {currentModule === "orders" ? (
        <OrderMerchantView />
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {/* Keep your complete profile render code here */}
          <View style={{ padding: 16 }}>
            <Text style={{ fontSize: 16, fontWeight: "bold", color: "#1E293B" }}>Store Management Framework</Text>
            <Text style={{ fontSize: 13, fontStyle: "italic", textDecorationLine: "underline", paddingTop: 18, textAlign: "center", color: "#28303eff" }}>coming soon!</Text>

            {/* ... Rest of your existing JSX structure for editing and store fields ... */}
          </View>
        </ScrollView>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  viewContainer: { flex: 1 },

  /* Hero Banner Layout Configs */
  heroWrapper: { width: "100%", height: 230, backgroundColor: "#0f172a", position: "relative" },
  heroBanner: { width: "100%", height: "100%", resizeMode: "cover" },
  overlayGradient: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15, 23, 42, 0.45)" },
  floatingHeaderRow: { position: "absolute", top: 16, left: 16, right: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  categoryBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(15, 23, 42, 0.75)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  categoryBadgeText: { color: "#fff", fontSize: 11, fontWeight: "700", marginLeft: 4, textTransform: "uppercase", letterSpacing: 0.5 },
  verifiedBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "#059669", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  verifiedText: { color: "#fff", fontSize: 11, fontWeight: "700", marginLeft: 4 },
  floatingTitleContainer: { position: "absolute", bottom: 20, left: 20, right: 20 },
  floatingStoreName: { fontSize: 26, fontWeight: "800", color: "#fff", textShadowColor: "rgba(0, 0, 0, 0.8)", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
  ratingRow: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  ratingText: { color: "#f8fafc", fontSize: 12, fontWeight: "600", marginLeft: 4, marginRight: 12 },
  statusIndicator: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  statusText: { color: "#f8fafc", fontSize: 12, fontWeight: "600" },

  /* Dashboard Metrics Custom Ribbon Strips */
  metricsStrip: { flexDirection: "row", backgroundColor: "#fff", marginHorizontal: 16, marginTop: -20, borderRadius: 16, paddingVertical: 14, shadowColor: "#0f172a", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.08, shadowRadius: 15, elevation: 6, alignItems: "center" },
  metricItem: { flex: 1, alignItems: "center" },
  metricValue: { fontSize: 15, fontWeight: "700", color: "#1e293b", marginTop: 4 },
  metricLabel: { fontSize: 11, color: "#64748b", fontWeight: "500", marginTop: 1 },
  dividerLine: { width: 1, height: 30, backgroundColor: "#e2e8f0" },

  /* Details Core Content Cards Frame Blocks */
  detailsCard: { backgroundColor: "#fff", margin: 16, marginTop: 12, borderRadius: 16, padding: 20, shadowColor: "#0f172a", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.03, shadowRadius: 10, elevation: 2 },
  infoSection: { marginBottom: 20, backgroundColor: "#f8fafc", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#e2e8f0" },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  sectionLabel: { fontSize: 11, fontWeight: "700", color: "#64748b", marginLeft: 6, textTransform: "uppercase", letterSpacing: 0.5 },
  descriptionParagraph: { fontSize: 14, color: "#334155", lineHeight: 22 },

  /* Grid Property Rows Display Layers */
  propertyGrid: { marginBottom: 20 },
  gridRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  iconContainer: { width: 36, height: 36, borderRadius: 8, backgroundColor: "#f1f5f9", justifyContent: "center", alignItems: "center" },
  iconContainerActive: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#16a34a", justifyContent: "center", alignItems: "center", shadowColor: "#16a34a", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 6, elevation: 4 },
  propertyTextColumn: { flex: 1, marginLeft: 14 },
  propertyTitle: { fontSize: 11, fontWeight: "600", color: "#94a3b8", textTransform: "uppercase", letterSpacing: 0.5 },
  propertyValue: { fontSize: 14, fontWeight: "600", color: "#1e293b", marginTop: 2 },

  /* Google Maps Highlight Container Element */
  mapsInteractiveRow: { flexDirection: "row", alignItems: "center", padding: 14, backgroundColor: "#f0fdf4", borderRadius: 14, borderWidth: 1, borderColor: "#bbf7d0", marginTop: 14 },
  mapsRowTitle: { fontSize: 11, fontWeight: "700", color: "#16a34a", textTransform: "uppercase", letterSpacing: 0.5 },
  mapsRowCoordinates: { fontSize: 15, fontWeight: "700", color: "#14532d", marginTop: 2 },
  actionMapHintRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  mapLinkHintText: { fontSize: 12, fontWeight: "600", color: "#15803d", marginLeft: 4, textDecorationLine: "underline" },

  /* Primary Management Action Buttons Base Sheets */
  actionModifyBtn: { backgroundColor: "#0f172a", padding: 14, borderRadius: 12, flexDirection: "row", justifyContent: "center", alignItems: "center", shadowColor: "#0f172a", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 },
  actionModifyBtnText: { color: "#fff", fontWeight: "700", marginLeft: 8, fontSize: 14 },

  /* Configuration Fields Form Control Elements Blueprint */
  formCard: { backgroundColor: "#fff", margin: 16, padding: 20, borderRadius: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 4 },
  formHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, borderBottomWidth: 1, borderBottomColor: "#f1f5f9", paddingBottom: 12 },
  formMainHeading: { fontSize: 18, fontWeight: "800", color: "#0f172a" },
  formSubHeading: { fontSize: 12, color: "#64748b", marginTop: 2 },
  closeEditModeButton: { padding: 6, backgroundColor: "#fee2e2", borderRadius: 8 },
  fieldLabel: { fontSize: 13, fontWeight: "700", color: "#334155", marginBottom: 6, marginTop: 10 },
  styledInput: { backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 10, padding: 12, marginBottom: 8, color: "#0f172a", fontSize: 14 },
  formRowFieldsGrid: { flexDirection: "row", justifyContent: "space-between" },
  styledTextArea: { height: 90, textAlignVertical: "top" },
  gpsFetchTriggerButton: { backgroundColor: "#334155", padding: 12, borderRadius: 10, flexDirection: "row", justifyContent: "center", alignItems: "center", marginBottom: 12, marginTop: 2 },
  gpsFetchTriggerButtonActive: { backgroundColor: "#16a34a" },
  gpsFetchTriggerButtonText: { color: "#fff", fontWeight: "700", marginLeft: 8, fontSize: 13 },
  brandingAssetFrameButton: { width: "100%", height: 155, backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#cbd5e1", borderStyle: "dashed", borderRadius: 12, overflow: "hidden", justifyContent: "center", alignItems: "center", marginBottom: 24, marginTop: 4 },
  brandingAssetPlaceholderContainer: { alignItems: "center", paddingHorizontal: 20 },
  brandingAssetPlaceholderMainText: { color: "#334155", fontSize: 13, marginTop: 8, fontWeight: "700" },
  brandingAssetPlaceholderSubText: { color: "#64748b", fontSize: 11, marginTop: 2, textAlign: "center" },
  brandingAssetPreviewImage: { width: "100%", height: "100%", resizeMode: "cover" },
  brandingAssetChangeOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(15, 23, 42, 0.45)", justifyContent: "center", alignItems: "center" },
  brandingAssetChangeText: { color: "#fff", fontWeight: "700", fontSize: 12, backgroundColor: "rgba(15,23,42,0.75)", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 },
  mainSubmitCommitBtn: { backgroundColor: "#d97706", padding: 15, borderRadius: 12, flexDirection: "row", justifyContent: "center", alignItems: "center", shadowColor: "#d97706", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4 },
  mainSubmitCommitBtnDisabled: { backgroundColor: "#fcd34d" },
  mainSubmitCommitBtnText: { color: "#fff", fontWeight: "800", marginLeft: 8, fontSize: 15 },
  topBar: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    gap: 12
  },
  topBarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    gap: 8
  },
  topBarButtonActive: {
    backgroundColor: "#E2E8F0",
    borderWidth: 1,
    borderColor: "#CBD5E1"
  },
  topBarText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B"
  },
  topBarTextActive: {
    color: "#1E293B"
  }
});
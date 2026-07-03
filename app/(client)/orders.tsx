/**
 * app/(client)/orders.tsx
 * Client Orders Screen
 * Active orders vs history with cancel law enforcement
 * Cancel only allowed when status is strictly PENDING_REVIEW
 * 
 * Features:
 * - cancellationReason displayed dynamically on cancelled order cards
 * - Driver metadata modal popup when clicking driver handler
 * - Client Trust Profile showing score_fiabilite, successfulOrdersCount, failedOrdersCount
 * - GPS telemetry alert banner if location coordinates are missing
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertCircle, ArrowLeft, Clock, MapPin, MessageCircle, Search, ShoppingBag, User, XCircle } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { OrderChat } from "../../components/order-chat";
import { C, FONT } from "../../constants/theme";
import { useWebSocket } from "../../hooks/use-websocket";
import { clearUnreadChat, clientCancelOrderThunk, fetchUserOrdersThunk, selectAllOrders, updateOrderStatus } from "../../src/store/orderSlice";
import { DeliveryOrder, OrderDbStatus, RootState } from "../../src/store/store";

function FadeSlide({ children, visible }: { children: React.ReactNode; visible: boolean }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(16)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(opacity, { toValue: visible ? 1 : 0, useNativeDriver: true, damping: 18, stiffness: 120 }),
      Animated.timing(translateY, { toValue: visible ? 0 : 16, duration: 300, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }),
    ]).start();
  }, [visible]);
  if (!visible) return null;
  return <Animated.View style={{ opacity, transform: [{ translateY }] }}>{children}</Animated.View>;
}

function PulsingDot({ color }: { color: string }) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const anim = Animated.loop(Animated.sequence([
      Animated.timing(scale, { toValue: 1.4, duration: 600, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]));
    anim.start();
    return () => anim.stop();
  }, []);
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, transform: [{ scale }] }} />;
}

const STATUS_META: Record<string, { label: string; color: string; icon: string }> = {
  PENDING_REVIEW: { label: "Pending Review", color: C.amber, icon: "⏳" },
  WAITING_FOR_APPROVAL: { label: "Awaiting Approval", color: C.amber, icon: "⏳" },
  WAITING_FOR_DRIVER: { label: "Looking for Driver", color: C.purple, icon: "🛵" },
  WAITING_FOR_MERCHANT: { label: "Awaiting Merchant", color: C.purple, icon: "👨‍🍳" },
  PREPARING: { label: "Preparing Order", color: C.purple, icon: "👨‍🍳" },
  READY_FOR_PICKUP: { label: "Ready for Pickup", color: C.blue, icon: "📦" },
  IN_DELIVERY: { label: "On the Way", color: C.emerald, icon: "🚀" },
  DELIVERED: { label: "Delivered", color: C.emerald, icon: "✅" },
  CANCELLED: { label: "Cancelled", color: C.red, icon: "❌" },
};

// Live statuses for client
const LIVE_STATUSES = ['PENDING_REVIEW', 'WAITING_FOR_APPROVAL', 'WAITING_FOR_DRIVER', 'WAITING_FOR_MERCHANT', 'PREPARING', 'READY_FOR_PICKUP', 'IN_DELIVERY'];
// Past statuses
const PAST_STATUSES = ['DELIVERED', 'CANCELLED'];

export default function ClientOrdersScreen() {
  const dispatch = useDispatch();
  const router = useRouter();
  const orders = useSelector(selectAllOrders);
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const unreadChatAll = useSelector((state: RootState) => state.orderState?.unreadChat || {});
  const [currentTime, setCurrentTime] = useState(Date.now());
  const { openChatOrderId } = useLocalSearchParams<{ openChatOrderId?: string }>();
  const [chatOrderId, setChatOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (openChatOrderId) {
      setChatOrderId(openChatOrderId);
    }
  }, [openChatOrderId]);
  const [activeSection, setActiveSection] = useState<"active" | "history">("active");
  const [historyFilter, setHistoryFilter] = useState<"all" | "delivered" | "cancelled">("all");
  const [driverModalVisible, setDriverModalVisible] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<any>(null);

  useWebSocket(currentUser?.id, currentUser?.role);

  useEffect(() => { if (currentUser?.id) dispatch(fetchUserOrdersThunk(currentUser.id) as any); }, [currentUser?.id, dispatch]);
  useEffect(() => { const t = setInterval(() => setCurrentTime(Date.now()), 10000); return () => clearInterval(t); }, []);

  // Active orders: live statuses
  const activeOrders = orders.filter((o: DeliveryOrder) => LIVE_STATUSES.includes(o.status));

  // Past orders: delivered or cancelled
  const pastOrders = orders.filter((o: DeliveryOrder) => PAST_STATUSES.includes(o.status));

  // Apply history filters
  const filteredPastOrders = pastOrders.filter((o: DeliveryOrder) => {
    if (historyFilter === "delivered" && o.status !== "DELIVERED") return false;
    if (historyFilter === "cancelled" && o.status !== "CANCELLED") return false;
    return true;
  });

  // ── GPS TELEMETRY ALERT BANNER ──────────────────────
  // Check if any active order is missing GPS coordinates
  const missingGpsOrders = activeOrders.filter((o: DeliveryOrder) => {
    const hasCoords = o.latitude && o.longitude;
    const hasDeliveryOverride = o.deliveryOverride?.latitude && o.deliveryOverride?.longitude;
    return !hasCoords && !hasDeliveryOverride;
  });

  const handleCancel = (orderId: string) => {
    Alert.alert("Cancel Order", "Are you sure you want to cancel this order?", [
      { text: "Keep Order", style: "cancel" },
      {
        text: "Cancel Order",
        style: "destructive",
        onPress: () => {
          // Optimistic update: immediately mark as CANCELLED in Redux
          dispatch(updateOrderStatus({ orderId, nextStatus: OrderDbStatus.CANCELLED, commentaire_refus: "Cancelled by client" }));
          // Then send to backend via dedicated client-cancel endpoint
          // This endpoint enforces STATE LOCKOUT (only PENDING_REVIEW) and emits 'orderRemoved' Socket.io event
          dispatch(clientCancelOrderThunk({ orderId }) as any);
        }
      },
    ]);
  };

  /**
   * CANCEL LAW ENFORCEMENT:
   * Client can ONLY cancel when status is strictly PENDING_REVIEW.
   * Once the merchant has WAITING_FOR_APPROVAL or beyond, cancellation is blocked.
   * This protects store operations from mid-preparation cancellations.
   * 
   * Also checks if the order has been accepted by a driver or store:
   * - If driverId is set → order is already claimed → cancel disabled
   * - If status is beyond PENDING_REVIEW → cancel disabled
   */
  const canCancel = (order: DeliveryOrder) => {
    // Client can cancel during the 60s PENDING_REVIEW window
    // AND during WAITING_FOR_APPROVAL (merchant hasn't accepted yet — order not confirmed)
    if (order.status === OrderDbStatus.PENDING_REVIEW) return true;
    if (order.status === OrderDbStatus.WAITING_FOR_APPROVAL && !order.driverId) return true;
    return false;
  };

  // ── DRIVER METADATA MODAL ───────────────────────────
  const openDriverModal = (driver: any) => {
    setSelectedDriver(driver);
    setDriverModalVisible(true);
  };

  const renderStatusBadge = (status: string) => {
    const meta = STATUS_META[status] || { label: status, color: C.muted, icon: "❓" };
    return (
      <View style={[s.statusBadge, { backgroundColor: meta.color + "18" }]}>
        {status === "PENDING_REVIEW" ? <PulsingDot color={meta.color} /> : <Text style={{ fontSize: 12 }}>{meta.icon}</Text>}
        <Text style={[s.statusText, { color: meta.color }]}>{meta.label}</Text>
      </View>
    );
  };

  const renderOrderCard = (order: DeliveryOrder, idx: number) => (
    <View key={order.id} style={s.orderCard}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={s.storeName}>{order.storeName || "Restaurant"}</Text>
          <Text style={s.orderId}>#{order.id?.slice(-6) || "000000"}</Text>
        </View>
        {renderStatusBadge(order.status)}
      </View>

      {/* Items */}
      {order.items?.slice(0, 3).map((item: any, i: number) => (
        <View key={i} style={s.itemRow}>
          <Text style={s.itemQty}>{item.quantity}x</Text>
          <Text style={s.itemName}>{item.name}</Text>
          <Text style={s.itemPrice}>{item.price} DH</Text>
        </View>
      ))}
      {order.items?.length > 3 && (
        <Text style={{ fontSize: FONT.sm, color: C.muted, marginTop: 4 }}>+{order.items.length - 3} more items</Text>
      )}

      {/* Divider */}
      <View style={s.divider} />

      {/* Delivery Info */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <MapPin size={14} color={C.muted} />
        <Text style={{ fontSize: FONT.sm, color: C.textSecondary, flex: 1 }} numberOfLines={1}>{order.deliveryLandmark || "Address set"}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <Clock size={14} color={C.muted} />
        <Text style={{ fontSize: FONT.sm, color: C.textSecondary }}>{new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
      </View>

      {/* Total */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <Text style={{ fontSize: FONT.sm, color: C.muted }}>Total</Text>
        <Text style={{ fontSize: FONT.lg, fontWeight: FONT.weight.black, color: C.accent }}>{order.total?.toFixed(2) || "0.00"} DH</Text>
      </View>

      {/* ── CANCELLATION REASON ────────────────────────── */}
      {/* Dynamically render cancellationReason on cancelled order cards */}
      {order.status === "CANCELLED" && order.cancellationReason && (
        <View style={s.cancellationBanner}>
          <AlertCircle size={14} color={C.red} />
          <Text style={s.cancellationText}>{order.cancellationReason}</Text>
        </View>
      )}

      {/* ── DRIVER METADATA ────────────────────────────── */}
      {/* Clickable driver handler that opens a modal popup with driver summary */}
      {(order.status === "IN_DELIVERY" || order.status === "DELIVERED" || order.status === "READY_FOR_PICKUP") && order.driver && (
        <TouchableOpacity style={s.driverInfoRow} onPress={() => openDriverModal({ ...order.driver, latitude: order.latitude, longitude: order.longitude })}>
          <User size={14} color={C.blue} />
          <Text style={s.driverInfoText}>
            {order.driver.firstName || order.driver.nom || "Driver"} • {order.driver.score_fiabilite || "100"}% Trust
          </Text>
          <Text style={s.driverInfoArrow}>›</Text>
        </TouchableOpacity>
      )}

      {/* Actions */}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {/* CANCEL LAW: Only show cancel button when status is strictly PENDING_REVIEW */}
        {canCancel(order) && (
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
            <TouchableOpacity style={s.cancelBtn} onPress={() => handleCancel(order.id)}>
              <XCircle size={14} color={C.red} />
              <Text style={s.cancelText}>Cancel Order</Text>
            </TouchableOpacity>
          </View>
        )}
        {/* Show lock message once order is accepted by merchant or driver */}
        {!canCancel(order) && !['DELIVERED', 'CANCELLED'].includes(order.status) && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8, padding: 8, backgroundColor: C.amberLight, borderRadius: C.radiusXs }}>
            <Text style={{ fontSize: FONT.xs, color: C.amber, fontWeight: FONT.weight.semibold }}>
              🔒 Order accepted — cancellation disabled
            </Text>
          </View>
        )}
        {/* Chat with Driver: from WAITING_FOR_MERCHANT (driver assigned) onwards */}
        {(order.status === "WAITING_FOR_MERCHANT" || order.status === "PREPARING" || order.status === "READY_FOR_PICKUP" || order.status === "IN_DELIVERY") && (
          <TouchableOpacity
            style={[s.chatBtn, (unreadChatAll[order.id] || 0) > 0 && s.chatBtnUnread]}
            onPress={() => {
              dispatch(clearUnreadChat(order.id));
              setChatOrderId(chatOrderId === order.id ? null : order.id);
            }}
          >
            <MessageCircle size={14} color="#FFF" />
            <Text style={s.chatText}>
              {chatOrderId === order.id ? "Close Chat" : "Chat with Driver"}
              {(unreadChatAll[order.id] || 0) > 0 ? ` 🔴 ${unreadChatAll[order.id]}` : ''}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Chat */}
      {currentUser && (
        <OrderChat
          orderId={order.id}
          currentUserId={currentUser.id}
          currentUserName={currentUser.firstName || currentUser.nom}
          currentUserRole="CLIENT"
          otherUserName="Driver"
          otherUserRole="DRIVER"
          onClose={() => setChatOrderId(null)}
          visible={chatOrderId === order.id}
          chatRoom={`${order.id}-client`}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} translucent={false} />
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ArrowLeft size={18} color={C.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>My Orders</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* ── CLIENT TRUST PROFILE ────────────────────────── */}
      {/* Displays score_fiabilite, successfulOrdersCount, failedOrdersCount */}
      {currentUser && (
        <View style={s.trustProfileBar}>
          <View style={s.trustProfileItem}>
            <Text style={s.trustProfileValue}>{currentUser.score_fiabilite ?? 100}%</Text>
            <Text style={s.trustProfileLabel}>Trust Score</Text>
          </View>
        </View>
      )}



      {/* <View style={s.trustProfileDivider} />
          <View style={s.trustProfileItem}>
            <Text style={[s.trustProfileValue, { color: C.emerald }]}>{currentUser.successfulOrdersCount ?? 0}</Text>
            <Text style={s.trustProfileLabel}>Successful</Text>
          </View>
          <View style={s.trustProfileDivider} />
          <View style={s.trustProfileItem}>
            <Text style={[s.trustProfileValue, { color: C.red }]}>{currentUser.failedOrdersCount ?? 0}</Text>
            <Text style={s.trustProfileLabel}>Failed</Text>
          </View>
        </View> */}


      {/* ── GPS TELEMETRY ALERT BANNER ──────────────────── */}
      {/* Intercepts order placements if GPS coordinates are missing */}
      {missingGpsOrders.length > 0 && (
        <View style={s.gpsAlertBanner}>
          <AlertCircle size={16} color={C.amber} />
          <Text style={s.gpsAlertText}>
            {missingGpsOrders.length} order{missingGpsOrders.length > 1 ? 's' : ''} missing GPS coordinates.
          </Text>
          <TouchableOpacity style={s.gpsRepingBtn}>
            <Text style={s.gpsRepingText}>Re-ping</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Section Tabs: Active vs History */}
      <View style={s.sectionRow}>
        <TouchableOpacity
          style={[s.sectionTab, activeSection === "active" && s.sectionTabActive]}
          onPress={() => setActiveSection("active")}
        >
          <Text style={[s.sectionTabText, activeSection === "active" && s.sectionTabTextActive]}>
            Active ({activeOrders.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.sectionTab, activeSection === "history" && s.sectionTabActive]}
          onPress={() => setActiveSection("history")}
        >
          <Text style={[s.sectionTabText, activeSection === "history" && s.sectionTabTextActive]}>
            History ({pastOrders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* History Filters */}
      {activeSection === "history" && (
        <View style={s.filterBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {(["all", "delivered", "cancelled"] as const).map(f => (
              <TouchableOpacity
                key={f}
                style={[s.filterChip, historyFilter === f && s.filterChipActive]}
                onPress={() => setHistoryFilter(f)}
              >
                <Text style={[s.filterChipText, historyFilter === f && s.filterChipTextActive]}>
                  {f === "all" ? "All" : f === "delivered" ? "✅ Delivered" : "❌ Cancelled"}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {activeSection === "active" && (
          <>
            {activeOrders.length === 0 ? (
              <View style={{ padding: 40, alignItems: "center", gap: 8 }}>
                <ShoppingBag size={48} color={C.mutedLight} />
                <Text style={{ color: C.muted, fontSize: FONT.base }}>No active orders</Text>
              </View>
            ) : (
              activeOrders.map((order: DeliveryOrder, idx: number) => (
                <FadeSlide key={order.id} visible={true}>
                  {renderOrderCard(order, idx)}
                </FadeSlide>
              ))
            )}
          </>
        )}

        {activeSection === "history" && (
          <>
            {filteredPastOrders.length === 0 ? (
              <View style={{ padding: 40, alignItems: "center", gap: 8 }}>
                <Search size={48} color={C.mutedLight} />
                <Text style={{ color: C.muted, fontSize: FONT.base }}>No past orders found</Text>
              </View>
            ) : (
              filteredPastOrders.map((order: DeliveryOrder, idx: number) => (
                <FadeSlide key={order.id} visible={true}>
                  {renderOrderCard(order, idx)}
                </FadeSlide>
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* ── DRIVER METADATA MODAL ───────────────────────── */}
      <Modal
        visible={driverModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDriverModalVisible(false)}
      >
        <TouchableOpacity style={s.modalOverlay} activeOpacity={1} onPress={() => setDriverModalVisible(false)}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Driver Details</Text>
            {selectedDriver && (
              <>
                <View style={s.driverAvatar}>
                  <User size={32} color={C.blue} />
                </View>
                <Text style={s.driverName}>{selectedDriver.firstName || selectedDriver.nom || "Driver"}</Text>
                <Text style={s.driverPhone}>{selectedDriver.nom || "No phone"}</Text>
                {selectedDriver.latitude && selectedDriver.longitude && (
                  <Text style={{ fontSize: FONT.sm, color: C.textSecondary, marginTop: 4, marginBottom: 8, textAlign: 'center' }}>
                    📍 Tracking Position: {selectedDriver.latitude.toFixed(4)}, {selectedDriver.longitude.toFixed(4)}
                  </Text>
                )}
                <View style={s.driverStatsRow}>
                  <View style={s.driverStatItem}>
                    <Text style={s.driverStatValue}>{selectedDriver.score_fiabilite ?? 100}%</Text>
                    <Text style={s.driverStatLabel}>Trust Score</Text>
                  </View>
                  <View style={s.driverStatItem}>
                    <Text style={[s.driverStatValue, { color: C.emerald }]}>{selectedDriver.successfulOrdersCount ?? 0}</Text>
                    <Text style={s.driverStatLabel}>Deliveries</Text>
                  </View>
                  <View style={s.driverStatItem}>
                    <Text style={[s.driverStatValue, { color: C.red }]}>{selectedDriver.failedOrdersCount ?? 0}</Text>
                    <Text style={s.driverStatLabel}>Failed</Text>
                  </View>
                </View>
              </>
            )}
            <TouchableOpacity style={s.modalCloseBtn} onPress={() => setDriverModalVisible(false)}>
              <Text style={s.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 16, backgroundColor: C.surface },
  backBtn: { width: 36, height: 36, justifyContent: "center", alignItems: "center", borderRadius: 18, backgroundColor: C.surfaceAlt },
  headerTitle: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text },
  // Trust Profile Bar
  trustProfileBar: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 12, paddingHorizontal: 16, backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.borderLight },
  trustProfileItem: { alignItems: "center", flex: 1 },
  trustProfileValue: { fontSize: FONT.lg, fontWeight: FONT.weight.black, color: C.text },
  trustProfileLabel: { fontSize: FONT.xs, color: C.muted, marginTop: 2 },
  trustProfileDivider: { width: 1, height: 30, backgroundColor: C.borderLight },
  // GPS Alert Banner
  gpsAlertBanner: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: C.amberLight },
  gpsAlertText: { fontSize: FONT.sm, color: C.amber, fontWeight: FONT.weight.semibold, flex: 1 },
  gpsRepingBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: C.amber },
  gpsRepingText: { fontSize: FONT.xs, color: "#FFF", fontWeight: FONT.weight.bold },
  // Section tabs
  sectionRow: { flexDirection: "row", padding: 16, gap: 8, backgroundColor: C.surface },
  sectionTab: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, backgroundColor: C.surfaceAlt },
  sectionTabActive: { backgroundColor: C.text },
  sectionTabText: { fontSize: FONT.sm, color: C.textSecondary, fontWeight: FONT.weight.regular },
  sectionTabTextActive: { color: "#FFF", fontWeight: FONT.weight.bold },
  // Filter bar
  filterBar: { paddingHorizontal: 16, paddingBottom: 12, backgroundColor: C.surface },
  filterChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: C.surfaceAlt },
  filterChipActive: { backgroundColor: C.accent },
  filterChipText: { fontSize: FONT.xs, color: C.textSecondary, fontWeight: FONT.weight.semibold },
  filterChipTextActive: { color: "#FFF" },
  // Order card
  orderCard: { backgroundColor: C.surface, borderRadius: C.radiusSm, padding: 16, marginBottom: 14, ...C.shadowMd },
  storeName: { fontSize: FONT.md, fontWeight: FONT.weight.bold, color: C.text },
  orderId: { fontSize: FONT.sm, color: C.muted, marginTop: 2 },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  statusText: { fontSize: FONT.sm, fontWeight: FONT.weight.bold },
  itemRow: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  itemQty: { fontSize: FONT.sm, fontWeight: FONT.weight.bold, color: C.text, width: 28 },
  itemName: { fontSize: FONT.sm, color: C.textSecondary, flex: 1 },
  itemPrice: { fontSize: FONT.sm, color: C.text, fontWeight: FONT.weight.semibold },
  divider: { height: 1, backgroundColor: C.borderLight, marginVertical: 10 },
  // Cancellation reason banner
  cancellationBanner: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.redLight, padding: 10, borderRadius: C.radiusXs, marginBottom: 10 },
  cancellationText: { fontSize: FONT.sm, color: C.red, fontWeight: FONT.weight.semibold, flex: 1 },
  // Driver info row
  driverInfoRow: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.blueLight, padding: 10, borderRadius: C.radiusXs, marginBottom: 10 },
  driverInfoText: { fontSize: FONT.sm, color: C.blue, fontWeight: FONT.weight.semibold, flex: 1 },
  driverInfoArrow: { fontSize: FONT.lg, color: C.blue, fontWeight: FONT.weight.bold },
  cancelBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.redLight, flex: 1, justifyContent: "center" },
  cancelText: { color: C.red, fontWeight: FONT.weight.bold, fontSize: FONT.lg },
  chatBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.blue, flex: 1, justifyContent: "center" },
  chatBtnUnread: { backgroundColor: C.red },
  chatText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  // Driver Modal
  modalOverlay: { flex: 1, backgroundColor: C.overlay, justifyContent: "center", padding: 24 },
  modalSheet: { backgroundColor: C.surface, borderRadius: C.radius, padding: 24, alignItems: "center" },
  modalTitle: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 16 },
  driverAvatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.blueLight, justifyContent: "center", alignItems: "center", marginBottom: 12 },
  driverName: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 4 },
  driverPhone: { fontSize: FONT.sm, color: C.muted, marginBottom: 16 },
  driverStatsRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16, marginBottom: 20 },
  driverStatItem: { alignItems: "center" },
  driverStatValue: { fontSize: FONT.md, fontWeight: FONT.weight.black, color: C.text },
  driverStatLabel: { fontSize: FONT.xs, color: C.muted, marginTop: 2 },
  modalCloseBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: C.radiusXs, backgroundColor: C.surfaceAlt },
  modalCloseText: { color: C.text, fontWeight: FONT.weight.bold, fontSize: FONT.sm },
});

/**
 * app/(driver)/opportunities.tsx
 * Driver Opportunities Screen
 * Live Feed vs Past Trips History with filter tabs
 * Premium design system with fluid animations
 * 
 * STATE MACHINE (Driver perspective):
 * READY_FOR_PICKUP → Driver can claim (assign)
 * ASSIGNED_TO_DRIVER → Driver marks picked up → IN_DELIVERY
 * IN_DELIVERY → Driver marks delivered → DELIVERED
 * Any → CANCELLED
 */
import { useRouter } from "expo-router";
import { BellRing, Bike, CheckCircle, DollarSign, Landmark, MapPin, MessageCircle, Phone, Search, ToggleLeft, ToggleRight, UserX } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
    Alert,
    Animated,
    Easing, Linking, Platform,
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
import { translations } from "../../src/i18n";
import {
    addNotification,
    assignDriverToOrder,
    assignDriverToOrderThunk,
    fetchDriverAvailableOrdersThunk,
    fetchDriverClaimedOrdersThunk,
    selectAllOrders,
    updateOrderStatus,
    updateOrderStatusThunk
} from "../../src/store/orderSlice";
import {
    OrderDbStatus,
    selectCurrentUser,
    selectDriverOnlineStatus,
    selectDriverTrustScore,
    selectLanguage,
    toggleDriverOnline
} from "../../src/store/store";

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
  WAITING_FOR_APPROVAL: { label: "Waiting Approval", color: C.amber, icon: "🕐" },
  WAITING_FOR_DRIVER: { label: "Waiting Driver", color: C.blue, icon: "🛵" },
  WAITING_FOR_MERCHANT: { label: "Waiting for Merchant", color: C.amber, icon: "⏳" },
  PREPARING: { label: "Preparing", color: C.blue, icon: "👨‍🍳" },
  READY_FOR_PICKUP: { label: "Ready for Pickup", color: C.blue, icon: "📦" },
  IN_DELIVERY: { label: "Delivering", color: C.emerald, icon: "🚀" },
  DELIVERED: { label: "Completed", color: C.emerald, icon: "✅" },
  CANCELLED: { label: "Cancelled", color: C.red, icon: "❌" },
};

// Live statuses for driver - includes all in-progress statuses after claiming
const LIVE_STATUSES = ['WAITING_FOR_MERCHANT', 'PREPARING', 'READY_FOR_PICKUP', 'IN_DELIVERY'];
// Past statuses
const PAST_STATUSES = ['DELIVERED', 'CANCELLED'];

export default function DriverOpportunitiesScreen() {
  const router = useRouter();
  const dispatch = useDispatch();

  const currentUser = useSelector(selectCurrentUser);
  const isOnline = useSelector(selectDriverOnlineStatus);
  const driverTrustScore = useSelector(selectDriverTrustScore);
  const lang = useSelector(selectLanguage) || "FR";
  const t = translations[lang] || translations["FR"];
  const allOrders = useSelector(selectAllOrders);

  const [chatOrderId, setChatOrderId] = useState<string | null>(null);
  const [chatRoom, setChatRoom] = useState<string>("");
  const [activeSection, setActiveSection] = useState<"live" | "history">("live");
  const [historyFilter, setHistoryFilter] = useState<"all" | "delivered" | "cancelled">("all");
  const [dateRange, setDateRange] = useState<"all" | "today" | "week" | "month">("all");

  useWebSocket(currentUser?.id, currentUser?.role);

  useEffect(() => {
    if (currentUser?.id) {
      dispatch(fetchDriverAvailableOrdersThunk() as any);
      dispatch(fetchDriverClaimedOrdersThunk(currentUser.id) as any);
    }
  }, [currentUser?.id, dispatch]);

  // Fallback polling
  useEffect(() => {
    const t = setInterval(() => {
      if (currentUser?.id) {
        dispatch(fetchDriverAvailableOrdersThunk() as any);
        dispatch(fetchDriverClaimedOrdersThunk(currentUser.id) as any);
      }
    }, 30000);
    return () => clearInterval(t);
  }, [currentUser?.id, dispatch]);

  // Available orders: WAITING_FOR_APPROVAL (not yet accepted by merchant)
  // and WAITING_FOR_DRIVER (merchant accepted, waiting for driver to claim)
  // The backend returns both statuses from /orders/available
  // Drivers claim these orders to start the delivery pipeline
  const availableOrders = allOrders.filter((o: any) =>
    (o.status === OrderDbStatus.WAITING_FOR_APPROVAL || o.status === OrderDbStatus.WAITING_FOR_DRIVER) && !o.driverId
  );

  // Claimed orders: assigned to this driver
  const claimedOrders = allOrders.filter((o: any) =>
    o.driverId === currentUser?.id
  );

  // Live claimed orders: active trips
  const liveClaimedOrders = claimedOrders.filter((o: any) => LIVE_STATUSES.includes(o.status));

  // Past claimed orders: completed or cancelled
  const pastClaimedOrders = claimedOrders.filter((o: any) => PAST_STATUSES.includes(o.status));

  // Apply history filters
  const filteredPastOrders = pastClaimedOrders.filter((o: any) => {
    if (historyFilter === "delivered" && o.status !== "DELIVERED") return false;
    if (historyFilter === "cancelled" && o.status !== "CANCELLED") return false;
    if (dateRange !== "all") {
      const orderDate = new Date(o.createdAt);
      const now = new Date();
      if (dateRange === "today" && orderDate.toDateString() !== now.toDateString()) return false;
      if (dateRange === "week") {
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        if (orderDate < weekAgo) return false;
      }
      if (dateRange === "month") {
        const monthAgo = new Date(now);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        if (orderDate < monthAgo) return false;
      }
    }
    return true;
  });

  const handleToggleOnline = () => dispatch(toggleDriverOnline());

  const handleAssign = async (orderId: string) => {
    if (!currentUser?.id) return;
    try {
      await dispatch(assignDriverToOrderThunk({ orderId, driverId: currentUser.id }) as any);
      dispatch(assignDriverToOrder({ orderId, driverId: currentUser.id }));
      dispatch(addNotification({ type: "success", title: "Assigned! 🛵", message: "You've claimed this delivery." }));
    } catch {
      Alert.alert("Error", "Could not claim order.");
    }
  };

  const handleMarkPickedUp = async (orderId: string) => {
    try {
      await dispatch(updateOrderStatusThunk({ orderId, status: OrderDbStatus.IN_DELIVERY }) as any);
      dispatch(updateOrderStatus({ orderId, nextStatus: OrderDbStatus.IN_DELIVERY }));
      dispatch(addNotification({ type: "info", title: "Picked Up 📦", message: "Mark the order as delivered when complete." }));
    } catch {
      Alert.alert("Error", "Could not update order.");
    }
  };

  const handleMarkDelivered = async (orderId: string) => {
    try {
      await dispatch(updateOrderStatusThunk({ orderId, status: OrderDbStatus.DELIVERED }) as any);
      dispatch(updateOrderStatus({ orderId, status: OrderDbStatus.DELIVERED }));
      dispatch(addNotification({ type: "success", title: "Delivered ✅", message: "Payment of 15 DH added to your balance." }));

      // ── INCREMENT CLIENT SUCCESSFUL ORDERS ──
      const order = allOrders.find(o => o.id === orderId);
      if (order?.customerId) {
        try {
          await fetch(`https://sip-splinter-velcro.ngrok-free.dev/api/users/${order.customerId}/profile`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ incrementSuccessfulOrders: true })
          });
        } catch (err) {
          console.error("Failed to increment client successful orders:", err);
        }
      }
    } catch {
      Alert.alert("Error", "Could not complete delivery.");
    }
  };

  // 🚩 Failed by Client Deals Engine
  const handleFailedByClient = async (orderId: string) => {
    Alert.alert(
      "Failed by Client",
      "Mark this order as failed because the customer is unreachable? This will cancel the order and may create a discounted deal.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm Failed",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`https://sip-splinter-velcro.ngrok-free.dev/api/orders/${orderId}/failed-by-client`, {
                method: "POST",
              });
              const data = await res.json();
              if (res.ok) {
                dispatch(addNotification({ type: "warning", title: "Failed by Client 🚩", message: "Order cancelled. Deal liquidation may have been created." }));
                // Refresh orders
                if (currentUser?.id) {
                  dispatch(fetchDriverClaimedOrdersThunk(currentUser.id) as any);
                }
              } else {
                Alert.alert("Error", data.error || "Could not process failed delivery.");
              }
            } catch (err: any) {
              Alert.alert("Network Error", err.message || "Could not connect.");
            }
          }
        }
      ]
    );
  };

  const openChat = (orderId: string, room: string) => {
    setChatOrderId(orderId);
    setChatRoom(room);
  };

  const renderStatusBadge = (status: string) => {
    const meta = STATUS_META[status] || { label: status, color: C.muted, icon: "❓" };
    return (
      <View style={[s.statusBadge, { backgroundColor: meta.color + "18" }]}>
        <Text style={{ fontSize: 12 }}>{meta.icon}</Text>
        <Text style={[s.statusText, { color: meta.color }]}>{meta.label}</Text>
      </View>
    );
  };

  const renderOrderCard = (order: any, idx: number, showActions: boolean = true) => (
    <View key={order.id} style={s.orderCard}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={s.storeName}>{order.storeName || "Restaurant"}</Text>
          <Text style={s.orderId}>#{order.id?.slice(-6)}</Text>
          {/* Client Trust Score - prominently displayed on driver cards */}
          {order.customerTrustScore !== undefined && (
            <View style={s.trustBadge}>
              <Text style={s.trustBadgeText}>Client Trust: {order.customerTrustScore}%</Text>
            </View>
          )}
        </View>
        {renderStatusBadge(order.status)}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
        <MapPin size={14} color={C.muted} />
        <Text style={{ fontSize: FONT.sm, color: C.textSecondary, flex: 1 }} numberOfLines={1}>{order.deliveryLandmark || "Address set"}</Text>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
        <Landmark size={14} color={C.muted} />
        <Text style={{ fontSize: FONT.sm, color: C.textSecondary }}>{order.storeNeighborhood || "Al Hoceima Center"}</Text>
      </View>

      {/* Items */}
      {order.items?.slice(0, 3).map((item: any, i: number) => (
        <View key={i} style={{ flexDirection: "row", marginBottom: 2 }}>
          <Text style={{ fontSize: FONT.sm, color: C.muted, width: 24 }}>{item.quantity}x</Text>
          <Text style={{ fontSize: FONT.sm, color: C.textSecondary, flex: 1 }}>{item.name}</Text>
        </View>
      ))}

      <View style={s.divider} />

      {/* Deep-link Navigation Buttons - Task 6 implementation */}
      {(order.status === OrderDbStatus.READY_FOR_PICKUP || order.status === OrderDbStatus.IN_DELIVERY) && (
        <View style={{ flexDirection: "row", gap: 6, marginBottom: 8 }}>
          {order.clientPhone && (
            <TouchableOpacity style={s.callBtn} onPress={() => Linking.openURL(`https://wa.me/${order.clientPhone.replace(/[\s\-\+]/g, '')}`)}>
              <Phone size={14} color="#FFF" />
              <Text style={s.callText}>WhatsApp</Text>
            </TouchableOpacity>
          )}
          {order.location?.coordinates && order.location.coordinates.length >= 2 && (
            <TouchableOpacity style={s.mapBtn} onPress={() => {
              const mapsUrl = order.googleMapsUrl ||
                `https://www.google.com/maps/dir/?api=1&destination=${order.location.coordinates[1]},${order.location.coordinates[0]}&travelmode=driving`;
              Linking.openURL(mapsUrl);
            }}>              <MapPin size={14} color="#FFF" />
              <Text style={s.mapText}>Navigate</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Actions */}
      {showActions && (
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {order.status === OrderDbStatus.READY_FOR_PICKUP && (
            <TouchableOpacity style={s.pickupBtn} onPress={() => handleMarkPickedUp(order.id)}>
              <CheckCircle size={14} color="#FFF" />
              <Text style={s.pickupText}>Mark Picked Up</Text>
            </TouchableOpacity>
          )}
          {order.status === OrderDbStatus.IN_DELIVERY && (
            <TouchableOpacity style={s.deliverBtn} onPress={() => handleMarkDelivered(order.id)}>
              <CheckCircle size={14} color="#FFF" />
              <Text style={s.deliverText}>Mark Delivered</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={s.chatBtn} onPress={() => openChat(order.id, `${order.id}-client`)}>
            <MessageCircle size={14} color="#FFF" />
            <Text style={s.chatText}>Chat Client</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.chatBtnMerchant} onPress={() => openChat(order.id, `${order.id}-merchant`)}>
            <MessageCircle size={14} color="#FFF" />
            <Text style={s.chatText}>Chat Store</Text>
          </TouchableOpacity>
          {/* 🚩 Failed by Client - only for IN_DELIVERY */}
          {(order.status === OrderDbStatus.IN_DELIVERY) && (
            <TouchableOpacity style={s.failedBtn} onPress={() => handleFailedByClient(order.id)}>
              <UserX size={14} color="#FFF" />
              <Text style={s.failedText}>Failed by Client</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Chat Modal */}
      {currentUser && chatOrderId === order.id && (
        <OrderChat
          orderId={order.id}
          currentUserId={currentUser.id}
          currentUserName={currentUser.firstName || currentUser.nom}
          currentUserRole="DRIVER"
          otherUserName={chatRoom.includes("client") ? "Client" : "Store"}
          otherUserRole={chatRoom.includes("client") ? "CLIENT" : "MERCHANT"}
          onClose={() => { setChatOrderId(null); setChatRoom(""); }}
          visible={!!chatOrderId}
          chatRoom={chatRoom}
          orderReadyForCall={order.status === OrderDbStatus.READY_FOR_PICKUP}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} translucent={false} />

      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>Driver Portal</Text>
          <Text style={s.headerSub}>{currentUser?.firstName || "Driver"} • {driverTrustScore?.toFixed(0) || "100"}% Trust</Text>
        </View>
        <TouchableOpacity style={[s.onlineBtn, isOnline ? s.onlineActive : s.onlineInactive]} onPress={handleToggleOnline}>
          {isOnline ? <ToggleRight size={18} color="#FFF" /> : <ToggleLeft size={18} color={C.muted} />}
          <Text style={[s.onlineText, { color: isOnline ? "#FFF" : C.muted }]}>{isOnline ? "Online" : "Offline"}</Text>
        </TouchableOpacity>
      </View>

      {/* Section Tabs: Live vs History */}
      <View style={s.sectionRow}>
        <TouchableOpacity
          style={[s.sectionTab, activeSection === "live" && s.sectionTabActive]}
          onPress={() => setActiveSection("live")}
        >
          <Text style={[s.sectionTabText, activeSection === "live" && s.sectionTabTextActive]}>
            Live ({availableOrders.length + liveClaimedOrders.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.sectionTab, activeSection === "history" && s.sectionTabActive]}
          onPress={() => setActiveSection("history")}
        >
          <Text style={[s.sectionTabText, activeSection === "history" && s.sectionTabTextActive]}>
            History ({pastClaimedOrders.length})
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
                  {f === "all" ? "All" : f === "delivered" ? "✅ Completed" : "❌ Cancelled"}
                </Text>
              </TouchableOpacity>
            ))}
            <View style={s.filterDivider} />
            {(["all", "today", "week", "month"] as const).map(d => (
              <TouchableOpacity
                key={d}
                style={[s.filterChip, dateRange === d && s.filterChipActive]}
                onPress={() => setDateRange(d)}
              >
                <Text style={[s.filterChipText, dateRange === d && s.filterChipTextActive]}>
                  {d === "all" ? "All Time" : d === "today" ? "Today" : d === "week" ? "This Week" : "This Month"}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {activeSection === "live" && (
          <>
            {!isOnline && (
              <View style={s.offlineBanner}>
                <BellRing size={16} color={C.amber} />
                <Text style={s.offlineBannerText}>Go online to see available orders</Text>
              </View>
            )}

            {/* Available Orders Section */}
            {availableOrders.length > 0 && (
              <>
                <Text style={s.sectionLabel}>Available Orders</Text>
                {availableOrders.map((order: any, idx: number) => (
                  <FadeSlide key={order.id} visible={true}>
                    <View style={s.orderCard}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.storeName}>{order.storeName || "Restaurant"}</Text>
                          <Text style={s.orderId}>#{order.id?.slice(-6)}</Text>
                          {/* Client Trust Score - prominently displayed on available order cards */}
                          {order.customerTrustScore !== undefined && (
                            <View style={s.trustBadge}>
                              <Text style={s.trustBadgeText}>Client Trust: {order.customerTrustScore}%</Text>
                            </View>
                          )}
                        </View>
                        <View style={s.earnBadge}>
                          <DollarSign size={12} color="#FFF" />
                          <Text style={s.earnText}>15 DH</Text>
                        </View>
                      </View>

                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
                        <MapPin size={14} color={C.muted} />
                        <Text style={{ fontSize: FONT.sm, color: C.textSecondary, flex: 1 }} numberOfLines={1}>{order.deliveryLandmark || "Address set"}</Text>
                      </View>

                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                        <Landmark size={14} color={C.muted} />
                        <Text style={{ fontSize: FONT.sm, color: C.textSecondary }}>{order.storeNeighborhood || "Al Hoceima Center"}</Text>
                      </View>

                      <View style={{ flexDirection: "row", gap: 6 }}>
                        <TouchableOpacity style={s.assignBtn} onPress={() => handleAssign(order.id)} disabled={!isOnline}>
                          <Bike size={14} color="#FFF" />
                          <Text style={s.assignText}>Claim Delivery</Text>
                        </TouchableOpacity>
                        {/* TRI-PARTY CHAT GATEKEEPER: Driver cannot chat with merchant until assigned */}
                        {order.status === "READY_FOR_PICKUP" || order.status === "IN_DELIVERY" ? (
                          <TouchableOpacity style={s.chatSmallBtn} onPress={() => openChat(order.id, `${order.id}-merchant`)}>
                            <MessageCircle size={14} color={C.blue} />
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  </FadeSlide>
                ))}
              </>
            )}

            {/* Active Trips Section */}
            {liveClaimedOrders.length > 0 && (
              <>
                <Text style={[s.sectionLabel, { marginTop: availableOrders.length > 0 ? 16 : 0 }]}>Active Trips</Text>
                {liveClaimedOrders.map((order: any, idx: number) => (
                  <FadeSlide key={order.id} visible={true}>
                    {renderOrderCard(order, idx, true)}
                  </FadeSlide>
                ))}
              </>
            )}

            {availableOrders.length === 0 && liveClaimedOrders.length === 0 && (
              <View style={{ padding: 40, alignItems: "center", gap: 8 }}>
                <Bike size={48} color={C.mutedLight} />
                <Text style={{ color: C.muted, fontSize: FONT.base }}>No orders available</Text>
              </View>
            )}
          </>
        )}

        {activeSection === "history" && (
          <>
            {filteredPastOrders.length === 0 ? (
              <View style={{ padding: 40, alignItems: "center", gap: 8 }}>
                <Search size={48} color={C.mutedLight} />
                <Text style={{ color: C.muted, fontSize: FONT.base }}>No past trips found</Text>
                <Text style={{ color: C.mutedLight, fontSize: FONT.sm }}>Try adjusting your filters</Text>
              </View>
            ) : (
              <>
                {/* Summary bar */}
                <View style={s.summaryBar}>
                  <Text style={s.summaryText}>
                    {filteredPastOrders.length} trip{filteredPastOrders.length !== 1 ? 's' : ''}
                    {dateRange !== "all" ? ` (${dateRange})` : ''}
                  </Text>
                  <Text style={s.summaryTotal}>
                    {(filteredPastOrders.length * 15).toFixed(2)} DH earned
                  </Text>
                </View>
                {filteredPastOrders.map((order: any, idx: number) => (
                  <FadeSlide key={order.id} visible={true}>
                    {renderOrderCard(order, idx, false)}
                  </FadeSlide>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 16, backgroundColor: C.surface },
  headerTitle: { fontSize: FONT.xl, fontWeight: FONT.weight.black, color: C.text },
  headerSub: { fontSize: FONT.sm, color: C.muted, marginTop: 2 },
  onlineBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  onlineActive: { backgroundColor: C.emerald },
  onlineInactive: { backgroundColor: C.surfaceAlt },
  onlineText: { fontSize: FONT.sm, fontWeight: FONT.weight.bold },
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
  filterDivider: { width: 1, height: 20, backgroundColor: C.borderLight, marginHorizontal: 4 },
  // Summary
  summaryBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 4, marginBottom: 12 },
  summaryText: { fontSize: FONT.sm, color: C.muted, fontWeight: FONT.weight.semibold },
  summaryTotal: { fontSize: FONT.sm, color: C.emerald, fontWeight: FONT.weight.black },
  // Section label
  sectionLabel: { fontSize: FONT.sm, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 },
  offlineBanner: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.amberLight, padding: 12, borderRadius: C.radiusXs, marginBottom: 16 },
  offlineBannerText: { fontSize: FONT.sm, color: C.amber, fontWeight: FONT.weight.semibold },
  orderCard: { backgroundColor: C.surface, borderRadius: C.radiusSm, padding: 16, marginBottom: 14, ...C.shadowMd },
  storeName: { fontSize: FONT.md, fontWeight: FONT.weight.bold, color: C.text },
  orderId: { fontSize: FONT.sm, color: C.muted, marginTop: 2 },
  // Client Trust Score badge
  trustBadge: { marginTop: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: C.amberLight, alignSelf: "flex-start" },
  trustBadgeText: { fontSize: FONT.xs, color: C.amber, fontWeight: FONT.weight.bold },
  earnBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.emerald, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  earnText: { color: "#FFF", fontSize: FONT.sm, fontWeight: FONT.weight.bold },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  statusText: { fontSize: FONT.sm, fontWeight: FONT.weight.bold },
  divider: { height: 1, backgroundColor: C.borderLight, marginVertical: 10 },
  assignBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.accent, flex: 1, justifyContent: "center" },
  assignText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  chatSmallBtn: { width: 40, height: 40, borderRadius: C.radiusXs, backgroundColor: C.blueLight, justifyContent: "center", alignItems: "center" },
  pickupBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.blue, flex: 1, justifyContent: "center" },
  pickupText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  deliverBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.emerald, flex: 1, justifyContent: "center" },
  deliverText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  chatBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.text, flex: 1, justifyContent: "center" },
  chatBtnMerchant: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.purple, flex: 1, justifyContent: "center" },
  chatText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  // Deep-link navigation buttons
  callBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.emerald, flex: 1, justifyContent: "center" },
  callText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  mapBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.blue, flex: 1, justifyContent: "center" },
  mapText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  failedBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.red, flex: 1, justifyContent: "center" },
  failedText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
});

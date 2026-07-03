import { useRouter, useLocalSearchParams } from "expo-router";
import { BellRing, Bike, CheckCircle, DollarSign, Landmark, MapPin, MessageCircle, Phone, Search, ToggleLeft, ToggleRight, UserX } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, Linking, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { OrderChat } from "../../components/order-chat";
import { C, FONT } from "../../constants/theme";
import { useWebSocket } from "../../hooks/use-websocket";
import { addNotification, assignDriverToOrder, assignDriverToOrderThunk, clearUnreadChat, fetchDriverAvailableOrdersThunk, fetchDriverClaimedOrdersThunk, selectAllOrders, updateOrderStatus, updateOrderStatusThunk } from "../../src/store/orderSlice";
import { OrderDbStatus, RootState, selectCurrentUser, selectDriverOnlineStatus, selectDriverTrustScore, toggleDriverOnline } from "../../src/store/store";

const SERVER_URL = "https://sip-splinter-velcro.ngrok-free.dev";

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

const STATUS_META: Record<string, { label: string; color: string; icon: string }> = {
  PENDING_REVIEW:       { label: "Pending Review",    color: "#F59E0B", icon: "⏳" },
  WAITING_FOR_APPROVAL: { label: "Waiting Approval",  color: "#F59E0B", icon: "🕐" },
  WAITING_FOR_DRIVER:   { label: "Waiting Driver",    color: "#3B82F6", icon: "🛵" },
  WAITING_FOR_MERCHANT: { label: "Waiting for Store", color: "#F59E0B", icon: "⏳" },
  PREPARING:            { label: "Preparing",         color: "#3B82F6", icon: "👨‍🍳" },
  READY_FOR_PICKUP:     { label: "Ready for Pickup",  color: "#3B82F6", icon: "📦" },
  IN_DELIVERY:          { label: "Delivering",        color: "#10B981", icon: "🚀" },
  DELIVERED:            { label: "Completed",         color: "#10B981", icon: "✅" },
  CANCELLED:            { label: "Cancelled",         color: "#EF4444", icon: "❌" },
};

const LIVE_STATUSES = ["WAITING_FOR_MERCHANT", "PREPARING", "READY_FOR_PICKUP", "IN_DELIVERY"];
const PAST_STATUSES = ["DELIVERED", "CANCELLED"];

export default function DriverOpportunitiesScreen() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { openChatOrderId, room: openChatRoom } = useLocalSearchParams<{ openChatOrderId?: string; room?: string }>();
  const currentUser = useSelector(selectCurrentUser);
  const isOnline = useSelector(selectDriverOnlineStatus);
  const driverTrustScore = useSelector(selectDriverTrustScore);
  const allOrders = useSelector(selectAllOrders);
  // Read all unread chat counts at component level (hooks must be at top level)
  const unreadChatAll = useSelector((state: RootState) => state.orderState?.unreadChat || {});
  const [chatOrderId, setChatOrderId] = useState<string | null>(null);
  const [chatRoom, setChatRoom] = useState<string>("");

  useEffect(() => {
    if (openChatOrderId) {
      setChatOrderId(openChatOrderId);
      if (openChatRoom) setChatRoom(openChatRoom);
    }
  }, [openChatOrderId, openChatRoom]);
  const [activeSection, setActiveSection] = useState<"live" | "history">("live");
  const [historyFilter, setHistoryFilter] = useState<"all" | "delivered" | "cancelled">("all");
  const [dateRange, setDateRange] = useState<"all" | "today" | "week" | "month">("all");

  useWebSocket(currentUser?.id, currentUser?.role);

  useEffect(() => {
    if (!currentUser?.id) return;
    dispatch(fetchDriverAvailableOrdersThunk() as any);
    dispatch(fetchDriverClaimedOrdersThunk(currentUser.id) as any);
  }, [currentUser?.id, dispatch]);

  useEffect(() => {
    const iv = setInterval(() => {
      if (!currentUser?.id) return;
      dispatch(fetchDriverAvailableOrdersThunk() as any);
      dispatch(fetchDriverClaimedOrdersThunk(currentUser.id) as any);
    }, 30_000);
    return () => clearInterval(iv);
  }, [currentUser?.id, dispatch]);

  const availableOrders = allOrders.filter((o: any) =>
    (o.status === OrderDbStatus.WAITING_FOR_APPROVAL || o.status === OrderDbStatus.WAITING_FOR_DRIVER) && !o.driverId
  );

  const claimedOrders = allOrders.filter((o: any) => {
    if (!o.driverId || !currentUser?.id) return false;
    return String(o.driverId) === String(currentUser.id);
  });

  const liveClaimedOrders = claimedOrders.filter((o: any) => LIVE_STATUSES.includes(o.status));
  const pastClaimedOrders = claimedOrders.filter((o: any) => PAST_STATUSES.includes(o.status));

  const filteredPastOrders = pastClaimedOrders.filter((o: any) => {
    if (historyFilter === "delivered" && o.status !== "DELIVERED") return false;
    if (historyFilter === "cancelled" && o.status !== "CANCELLED") return false;
    if (dateRange !== "all") {
      const d = new Date(o.createdAt); const now = new Date();
      if (dateRange === "today" && d.toDateString() !== now.toDateString()) return false;
      if (dateRange === "week")  { const a = new Date(now); a.setDate(a.getDate() - 7);   if (d < a) return false; }
      if (dateRange === "month") { const a = new Date(now); a.setMonth(a.getMonth() - 1); if (d < a) return false; }
    }
    return true;
  });

  const handleAssign = async (orderId: string) => {
    if (!currentUser?.id) return;
    try {
      await dispatch(assignDriverToOrderThunk({ orderId, driverId: currentUser.id }) as any);
      dispatch(assignDriverToOrder({ orderId, driverId: currentUser.id }));
      dispatch(addNotification({ type: "success", title: "Claimed! 🛵", message: "You claimed this delivery." }));
    } catch { Alert.alert("Error", "Could not claim order."); }
  };

  const handleMarkPickedUp = async (orderId: string) => {
    try {
      await dispatch(updateOrderStatusThunk({ orderId, status: OrderDbStatus.IN_DELIVERY }) as any);
      dispatch(updateOrderStatus({ orderId, nextStatus: OrderDbStatus.IN_DELIVERY }));
      dispatch(addNotification({ type: "info", title: "Picked Up 📦", message: "Mark delivered when done." }));
    } catch { Alert.alert("Error", "Could not update status."); }
  };

  const handleMarkDelivered = async (orderId: string) => {
    try {
      await dispatch(updateOrderStatusThunk({ orderId, status: OrderDbStatus.DELIVERED }) as any);
      dispatch(updateOrderStatus({ orderId, status: OrderDbStatus.DELIVERED }));
      dispatch(addNotification({ type: "success", title: "Delivered ✅", message: "+15 DH added." }));
    } catch { Alert.alert("Error", "Could not complete delivery."); }
  };

  const handleFailedByClient = (orderId: string) => {
    Alert.alert("Failed by Client", "Mark as failed because client is unreachable?", [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", style: "destructive", onPress: async () => {
        try {
          const res = await fetch(`${SERVER_URL}/api/orders/${orderId}/failed-by-client`, { method: "POST" });
          const data = await res.json();
          if (res.ok) {
            dispatch(addNotification({ type: "warning", title: "Failed 🚩", message: "Order cancelled." }));
            if (currentUser?.id) dispatch(fetchDriverClaimedOrdersThunk(currentUser.id) as any);
          } else { Alert.alert("Error", data.error || "Could not process."); }
        } catch (e: any) { Alert.alert("Network Error", e.message); }
      }},
    ]);
  };

  const openLink = (url: string) => Linking.openURL(url).catch(() => Alert.alert("Error", "Could not open link."));
  const openChat = (oid: string, room: string) => { setChatOrderId(oid); setChatRoom(room); };

  const renderBadge = (status: string) => {
    const m = STATUS_META[status] || { label: status, color: C.muted, icon: "❓" };
    return (
      <View style={[s.badge, { backgroundColor: m.color + "20" }]}>
        <Text style={{ fontSize: 11 }}>{m.icon}</Text>
        <Text style={[s.badgeText, { color: m.color }]}>{m.label}</Text>
      </View>
    );
  };

  const renderOrderCard = (order: any, showActions = true) => {
    const canChat = order.status === OrderDbStatus.READY_FOR_PICKUP || order.status === OrderDbStatus.IN_DELIVERY;
    const canChatStore = [
      OrderDbStatus.WAITING_FOR_MERCHANT, OrderDbStatus.PREPARING,
      OrderDbStatus.READY_FOR_PICKUP, OrderDbStatus.IN_DELIVERY
    ].includes(order.status as OrderDbStatus);
    const canChatClient = canChatStore;
    // Unread count from component-level selector
    const unreadCount = unreadChatAll[order.id] || 0;
    const unreadClient = canChatClient ? unreadCount : 0;
    const unreadStore  = canChatStore  ? unreadCount : 0;
    const showLinks = LIVE_STATUSES.includes(order.status);
    const clientPhone = (order.customerPhone || order.clientPhone) ? String(order.customerPhone || order.clientPhone).replace(/[\s\-\+]/g, "") : "";
    const storePhone  = order.merchantPhone ? String(order.merchantPhone).replace(/[\s\-]/g, "") : "";
    const clientLat = order.deliveryOverride?.latitude  || order.location?.coordinates?.[1];
    const clientLng = order.deliveryOverride?.longitude || order.location?.coordinates?.[0];
    const clientMapUrl = order.googleMapsUrl ||
      (clientLat && clientLng && (clientLat !== 0 || clientLng !== 0)
        ? `https://www.google.com/maps/dir/?api=1&destination=${clientLat},${clientLng}&travelmode=driving` : null);

    // Build rich WhatsApp default message for client
    const itemsList = (order.items || []).slice(0, 5)
      .map((it: any) => `  • ${it.quantity}x ${it.name} — ${it.price} DH`)
      .join('\n');
    const waDefaultMsg = encodeURIComponent(
      `مرحبا 👋\nأنا ${currentUser?.firstName || 'السائق'} سائق طلبك #${order.id?.slice(-6)} من ${order.storeName || order.merchantName || 'المطعم'}.\n\n📦 تفاصيل الطلب:\n${itemsList}\n\n💰 المجموع: ${order.total || order.subtotal} DH\n\n✅ تم قبول الطلب وأنا في طريقي إليك!`
    );

    return (
      <View key={order.id} style={s.card}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>{order.storeName || order.merchantName || "Restaurant"}</Text>
            <Text style={s.cardSub}>#{order.id?.slice(-6)}</Text>
            {order.customerTrustScore !== undefined && (
              <View style={s.trustPill}><Text style={s.trustText}>Trust: {order.customerTrustScore}%</Text></View>
            )}
          </View>
          {renderBadge(order.status)}
        </View>

        <View style={s.row}><MapPin size={13} color={C.muted} /><Text style={s.rowText} numberOfLines={1}>{order.deliveryLandmark || "Delivery address set"}</Text></View>
        {!!order.merchantAddress && <View style={s.row}><Landmark size={13} color={C.muted} /><Text style={s.rowText} numberOfLines={1}>{order.merchantAddress}</Text></View>}

        {order.items?.slice(0, 3).map((item: any, i: number) => (
          <View key={i} style={{ flexDirection: "row", marginBottom: 2, marginTop: i === 0 ? 6 : 0 }}>
            <Text style={{ fontSize: FONT.xs, color: C.muted, width: 22 }}>{item.quantity}x</Text>
            <Text style={{ fontSize: FONT.xs, color: C.textSecondary, flex: 1 }}>{item.name}</Text>
          </View>
        ))}

        <View style={s.divider} />

        {showLinks && (
          <View style={{ marginBottom: 10, gap: 6 }}>
            <Text style={s.sectionLabel}>🏪 STORE</Text>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              {!!order.merchantMapsUrl && <TouchableOpacity style={[s.linkBtn, { backgroundColor: "#1A73E8" }]} onPress={() => openLink(order.merchantMapsUrl)}><MapPin size={12} color="#FFF" /><Text style={s.linkBtnText}>Store Map</Text></TouchableOpacity>}
              {!!storePhone && <TouchableOpacity style={[s.linkBtn, { backgroundColor: C.blue }]} onPress={() => openLink(`tel:${storePhone}`)}><Phone size={12} color="#FFF" /><Text style={s.linkBtnText}>Call Store</Text></TouchableOpacity>}
            </View>
            <Text style={s.sectionLabel}>🧑 CLIENT</Text>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              {!!clientMapUrl && <TouchableOpacity style={[s.linkBtn, { backgroundColor: C.emerald }]} onPress={() => openLink(clientMapUrl)}><MapPin size={12} color="#FFF" /><Text style={s.linkBtnText}>Client Map</Text></TouchableOpacity>}
              {!!clientPhone && <TouchableOpacity style={[s.linkBtn, { backgroundColor: "#25D366" }]} onPress={() => openLink(`https://wa.me/${clientPhone}?text=${waDefaultMsg}`)}><Phone size={12} color="#FFF" /><Text style={s.linkBtnText}>WhatsApp</Text></TouchableOpacity>}
              {!!clientPhone && <TouchableOpacity style={[s.linkBtn, { backgroundColor: C.purple }]} onPress={() => openLink(`tel:${clientPhone}`)}><Phone size={12} color="#FFF" /><Text style={s.linkBtnText}>Call Client</Text></TouchableOpacity>}
            </View>
          </View>
        )}

        {showActions && (
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
            {(order.status === OrderDbStatus.READY_FOR_PICKUP || order.status === OrderDbStatus.IN_DELIVERY) && (
              <>
                {/* DELIVERED — success path */}
                <TouchableOpacity style={s.deliverBtn} onPress={() => handleMarkDelivered(order.id)}>
                  <CheckCircle size={14} color="#FFF" /><Text style={s.btnTxt}>DELIVERED</Text>
                </TouchableOpacity>
                {/* CANCELLED — failure path (triggers Super Deal + client penalty) */}
                <TouchableOpacity style={s.failedBtn} onPress={() => handleFailedByClient(order.id)}>
                  <UserX size={14} color="#FFF" /><Text style={s.btnTxt}>CANCELLED</Text>
                </TouchableOpacity>
              </>
            )}
            {/* Chat Client: from WAITING_FOR_MERCHANT onwards */}
            {canChatClient && (
              <TouchableOpacity
                style={[s.chatBtn, unreadClient > 0 && s.chatBtnUnread]}
                onPress={() => { dispatch(clearUnreadChat(order.id)); openChat(order.id, `${order.id}-client`); }}>
                <MessageCircle size={14} color="#FFF" />
                <Text style={s.btnTxt}>Chat Client{unreadClient > 0 ? ` 🔴${unreadClient}` : ''}</Text>
              </TouchableOpacity>
            )}
            {/* Chat Store: from WAITING_FOR_MERCHANT onwards */}
            {canChatStore && (
              <TouchableOpacity
                style={[s.chatBtnStore, unreadStore > 0 && s.chatBtnUnread]}
                onPress={() => { dispatch(clearUnreadChat(order.id)); openChat(order.id, `${order.id}-merchant`); }}>
                <MessageCircle size={14} color="#FFF" />
                <Text style={s.btnTxt}>Chat Store{unreadStore > 0 ? ` 🔴${unreadStore}` : ''}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {currentUser && chatOrderId === order.id && (
          <OrderChat orderId={order.id} currentUserId={currentUser.id} currentUserName={currentUser.firstName || currentUser.nom}
            currentUserRole="DRIVER" otherUserName={chatRoom.includes("client") ? "Client" : "Store"}
            otherUserRole={chatRoom.includes("client") ? "CLIENT" : "MERCHANT"}
            otherUserPhone={chatRoom.includes("client") ? order.clientPhone : order.merchantPhone}
            onClose={() => { setChatOrderId(null); setChatRoom(""); }} visible={!!chatOrderId}
            chatRoom={chatRoom} orderReadyForCall={canChatClient} />
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} translucent={false} />
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>Driver Portal</Text>
          <Text style={s.headerSub}>{currentUser?.firstName || "Driver"} • {driverTrustScore?.toFixed(0) || "100"}% Trust</Text>
        </View>
        <TouchableOpacity style={[s.onlineBtn, isOnline ? s.onlineOn : s.onlineOff]} onPress={() => dispatch(toggleDriverOnline())}>
          {isOnline ? <ToggleRight size={18} color="#FFF" /> : <ToggleLeft size={18} color={C.muted} />}
          <Text style={[s.onlineTxt, { color: isOnline ? "#FFF" : C.muted }]}>{isOnline ? "Online" : "Offline"}</Text>
        </TouchableOpacity>
      </View>

      <View style={s.tabRow}>
        {(["live", "history"] as const).map(tab => (
          <TouchableOpacity key={tab} style={[s.tab, activeSection === tab && s.tabActive]} onPress={() => setActiveSection(tab)}>
            <Text style={[s.tabTxt, activeSection === tab && s.tabTxtActive]}>
              {tab === "live" ? `Live (${availableOrders.length + liveClaimedOrders.length})` : `History (${pastClaimedOrders.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeSection === "history" && (
        <View style={s.filterBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {(["all", "delivered", "cancelled"] as const).map(f => (
              <TouchableOpacity key={f} style={[s.chip, historyFilter === f && s.chipActive]} onPress={() => setHistoryFilter(f)}>
                <Text style={[s.chipTxt, historyFilter === f && s.chipTxtActive]}>{f === "all" ? "All" : f === "delivered" ? "✅ Done" : "❌ Cancelled"}</Text>
              </TouchableOpacity>
            ))}
            <View style={s.chipDivider} />
            {(["all", "today", "week", "month"] as const).map(d => (
              <TouchableOpacity key={d} style={[s.chip, dateRange === d && s.chipActive]} onPress={() => setDateRange(d)}>
                <Text style={[s.chipTxt, dateRange === d && s.chipTxtActive]}>{d === "all" ? "All Time" : d === "today" ? "Today" : d === "week" ? "This Week" : "Month"}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {activeSection === "live" && (
          <>
            {!isOnline && <View style={s.offlineBanner}><BellRing size={16} color={C.amber} /><Text style={s.offlineTxt}>Go online to see available orders</Text></View>}
            {availableOrders.length > 0 && (
              <>
                <Text style={s.groupLabel}>Available Orders</Text>
                {availableOrders.map((order: any) => (
                  <FadeSlide key={order.id} visible>
                    <View style={s.card}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.cardTitle}>{order.storeName || order.merchantName || "Restaurant"}</Text>
                          <Text style={s.cardSub}>#{order.id?.slice(-6)}</Text>
                        </View>
                        <View style={s.earnBadge}><DollarSign size={12} color="#FFF" /><Text style={s.earnTxt}>15 DH</Text></View>
                      </View>
                      <View style={s.row}><MapPin size={13} color={C.muted} /><Text style={s.rowText} numberOfLines={1}>{order.deliveryLandmark || "Address set"}</Text></View>
                      <TouchableOpacity style={[s.pickupBtn, { marginTop: 10 }]} onPress={() => handleAssign(order.id)} disabled={!isOnline}>
                        <Bike size={14} color="#FFF" /><Text style={s.btnTxt}>Claim Delivery</Text>
                      </TouchableOpacity>
                    </View>
                  </FadeSlide>
                ))}
              </>
            )}
            {liveClaimedOrders.length > 0 && (
              <>
                <Text style={[s.groupLabel, { marginTop: availableOrders.length > 0 ? 16 : 0 }]}>Active Trips</Text>
                {liveClaimedOrders.map((order: any) => <FadeSlide key={order.id} visible>{renderOrderCard(order, true)}</FadeSlide>)}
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
          filteredPastOrders.length === 0
            ? <View style={{ padding: 40, alignItems: "center", gap: 8 }}><Search size={48} color={C.mutedLight} /><Text style={{ color: C.muted, fontSize: FONT.base }}>No past trips found</Text></View>
            : <>
                <View style={s.summaryBar}><Text style={s.summaryTxt}>{filteredPastOrders.length} trip(s)</Text><Text style={s.summaryTotal}>{(filteredPastOrders.length * 15).toFixed(2)} DH</Text></View>
                {filteredPastOrders.map((order: any) => <FadeSlide key={order.id} visible>{renderOrderCard(order, false)}</FadeSlide>)}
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
  onlineOn: { backgroundColor: C.emerald },
  onlineOff: { backgroundColor: C.surfaceAlt },
  onlineTxt: { fontSize: FONT.sm, fontWeight: FONT.weight.bold },
  tabRow: { flexDirection: "row", padding: 16, gap: 8, backgroundColor: C.surface },
  tab: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, backgroundColor: C.surfaceAlt },
  tabActive: { backgroundColor: C.text },
  tabTxt: { fontSize: FONT.sm, color: C.textSecondary, fontWeight: FONT.weight.regular },
  tabTxtActive: { color: "#FFF", fontWeight: FONT.weight.bold },
  filterBar: { paddingHorizontal: 16, paddingBottom: 12, backgroundColor: C.surface },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: C.surfaceAlt },
  chipActive: { backgroundColor: C.accent },
  chipTxt: { fontSize: FONT.xs, color: C.textSecondary, fontWeight: FONT.weight.semibold },
  chipTxtActive: { color: "#FFF" },
  chipDivider: { width: 1, height: 20, backgroundColor: C.borderLight, marginHorizontal: 4 },
  summaryBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 4, marginBottom: 12 },
  summaryTxt: { fontSize: FONT.sm, color: C.muted, fontWeight: FONT.weight.semibold },
  summaryTotal: { fontSize: FONT.sm, color: C.emerald, fontWeight: FONT.weight.black },
  groupLabel: { fontSize: FONT.sm, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 },
  sectionLabel: { fontSize: FONT.xs, fontWeight: FONT.weight.bold, color: C.muted, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 4 },
  offlineBanner: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.amberLight, padding: 12, borderRadius: C.radiusXs, marginBottom: 16 },
  offlineTxt: { fontSize: FONT.sm, color: C.amber, fontWeight: FONT.weight.semibold },
  card: { backgroundColor: C.surface, borderRadius: C.radiusSm, padding: 16, marginBottom: 14, ...C.shadowMd },
  cardTitle: { fontSize: FONT.md, fontWeight: FONT.weight.bold, color: C.text },
  cardSub: { fontSize: FONT.sm, color: C.muted, marginTop: 2 },
  trustPill: { marginTop: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: C.amberLight, alignSelf: "flex-start" },
  trustText: { fontSize: FONT.xs, color: C.amber, fontWeight: FONT.weight.bold },
  earnBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.emerald, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  earnTxt: { color: "#FFF", fontSize: FONT.sm, fontWeight: FONT.weight.bold },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  badgeText: { fontSize: FONT.xs, fontWeight: FONT.weight.bold },
  row: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 5 },
  rowText: { fontSize: FONT.sm, color: C.textSecondary, flex: 1 },
  divider: { height: 1, backgroundColor: C.borderLight, marginVertical: 10 },
  linkBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: C.radiusXs },
  linkBtnText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.xs },
  pickupBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.blue, flex: 1, justifyContent: "center" },
  deliverBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.emerald, flex: 1, justifyContent: "center" },
  chatBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.text, flex: 1, justifyContent: "center" },
  chatBtnStore: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.purple, flex: 1, justifyContent: "center" },
  chatBtnUnread: { backgroundColor: C.red },
  failedBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.red, flex: 1, justifyContent: "center" },
  btnTxt: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
});

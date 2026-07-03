/**
 * app/(merchant)/orders.tsx
 * Merchant Orders Screen
 * Live Feed vs Past Orders History with filter tabs
 * Premium design system with fluid animations
 * 
 * Features:
 * - 60-second reactive countdown timer based on order.createdAt
 * - Accept/Refuse buttons locked until counter hits 0
 * - Minimized top padding before "Store Orders" header
 * - "Push to Super Deals" button on cancelled/failed cards
 * - cancellationReason displayed on cancelled orders
 * 
 * STATE MACHINE (Merchant perspective):
 * PENDING_REVIEW → WAITING_FOR_APPROVAL (merchant reviews)
 * WAITING_FOR_APPROVAL → WAITING_FOR_DRIVER (merchant accepts, no driver yet)
 * WAITING_FOR_APPROVAL → WAITING_FOR_MERCHANT (driver accepted first)
 * WAITING_FOR_MERCHANT → PREPARING (merchant accepts after driver)
 * WAITING_FOR_DRIVER → PREPARING (driver accepts after merchant)
 * PREPARING → READY_FOR_PICKUP (merchant marks ready)
 * READY_FOR_PICKUP → IN_DELIVERY (driver picks up)
 * IN_DELIVERY → DELIVERED (driver delivers)
 * Any → CANCELLED
 */
import { useRouter, useLocalSearchParams } from "expo-router";
import { AlertCircle, ArrowLeft, CheckCircle, Clock, MapPin, MessageCircle, Search, ShoppingBag, XCircle } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Easing,
    Modal,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { OrderChat } from '../../components/order-chat';
import { C, FONT } from "../../constants/theme";
import { useWebSocket } from '../../hooks/use-websocket';
import { selectMerchantStore } from '../../src/store/merchantSlice';
import { addNotification, cancelOrderThunk, fetchMerchantOrdersThunk, selectAllOrders, updateOrderStatus, updateOrderStatusThunk, clearUnreadChat } from "../../src/store/orderSlice";
import { DeliveryOrder, OrderDbStatus, RootState } from "../../src/store/store";

const API_URL = "https://sip-splinter-velcro.ngrok-free.dev/api";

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
  PENDING_REVIEW: { label: "New Order", color: C.amber, icon: "🆕" },
  WAITING_FOR_APPROVAL: { label: "Awaiting Review", color: C.amber, icon: "⏳" },
  WAITING_FOR_DRIVER: { label: "Looking for Driver", color: C.purple, icon: "🛵" },
  WAITING_FOR_MERCHANT: { label: "Awaiting You", color: C.purple, icon: "👨‍🍳" },
  PREPARING: { label: "Preparing", color: C.purple, icon: "👨‍🍳" },
  READY_FOR_PICKUP: { label: "Ready for Pickup", color: C.blue, icon: "📦" },
  IN_DELIVERY: { label: "In Delivery", color: C.emerald, icon: "🚀" },
  DELIVERED: { label: "Delivered", color: C.emerald, icon: "✅" },
  CANCELLED: { label: "Cancelled", color: C.red, icon: "❌" },
};

// Live statuses that appear in the active feed
const LIVE_STATUSES = ['PENDING_REVIEW', 'WAITING_FOR_APPROVAL', 'WAITING_FOR_DRIVER', 'WAITING_FOR_MERCHANT', 'PREPARING', 'READY_FOR_PICKUP', 'IN_DELIVERY'];
// Past statuses for history
const PAST_STATUSES = ['DELIVERED', 'CANCELLED'];

export default function MerchantOrdersScreen() {
  const dispatch = useDispatch();
  const router = useRouter();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const authStatus = useSelector((state: RootState) => state.auth.status);
  const merchantStore = useSelector(selectMerchantStore);
  const rawOrders = useSelector(selectAllOrders);
  const orderStatus = useSelector((state: RootState) => state.orderState?.status);
  const unreadChatAll = useSelector((state: RootState) => state.orderState?.unreadChat || {});
  const [currentTime, setCurrentTime] = useState(Date.now());
  const { openChatOrderId } = useLocalSearchParams<{ openChatOrderId?: string }>();
  const [chatOrderId, setChatOrderId] = useState<string | null>(null);
  const [refusingOrderId, setRefusingOrderId] = useState<string | null>(null);
  const [refuseReason, setRefuseReason] = useState("");
  const [viewingCancellationReason, setViewingCancellationReason] = useState<string | null>(null);
  
  const [clientModalVisible, setClientModalVisible] = useState(false);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [driverModalVisible, setDriverModalVisible] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<any>(null);

  useEffect(() => {
    if (openChatOrderId) {
      setChatOrderId(openChatOrderId);
    }
  }, [openChatOrderId]);

  // Filter state
  const [activeSection, setActiveSection] = useState<"live" | "history">("live");
  const [historyFilter, setHistoryFilter] = useState<"all" | "delivered" | "cancelled">("all");
  const [dateRange, setDateRange] = useState<"all" | "today" | "week" | "month">("all");

  const targetStoreId = merchantStore?.id || merchantStore?._id;
  const targetUserId = currentUser?.id;

  useWebSocket(currentUser?.id, currentUser?.role);

  useEffect(() => {
    // ── FIX: Pass the USER ID (currentUser.id) instead of STORE ID ──
    // The backend route GET /merchant/:userId does:
    //   Merchant.findOne({ user_id: req.params.userId })
    //   Order.find({ merchant_id: store._id })
    // So it expects the owner's user ID, not the store's MongoDB _id.
    if (targetUserId) dispatch(fetchMerchantOrdersThunk(targetUserId) as any);
  }, [targetUserId, dispatch]);

  // useEffect(() => {
  //   if (currentUser && targetStoreId) {
  //     dispatch(fetchMerchantOrdersThunk(targetStoreId) as any);
  //   }
  // }, [currentUser?.id]);

  // useEffect(() => {
  //   if (targetStoreId) {
  //     console.log("🔄 Chargement initial des commandes pour le store :", targetStoreId);
  //     dispatch(fetchMerchantOrdersThunk(targetStoreId) as any);
  //   }
  // }, [targetStoreId, currentUser, dispatch]);

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  const storeOrders = rawOrders.filter((o: DeliveryOrder) =>
    o.storeId === targetStoreId ||
    o.storeId === String(targetStoreId) ||
    o.storeName === merchantStore?.name
  );

  // Live orders: only active statuses — PENDING_REVIEW always first
  const liveOrders = storeOrders
    .filter((o: DeliveryOrder) => LIVE_STATUSES.includes(o.status))
    .sort((a: DeliveryOrder, b: DeliveryOrder) => {
      // PENDING_REVIEW always floats to the very top (newest client orders first)
      if (a.status === 'PENDING_REVIEW' && b.status !== 'PENDING_REVIEW') return -1;
      if (b.status === 'PENDING_REVIEW' && a.status !== 'PENDING_REVIEW') return 1;
      // Among PENDING_REVIEW or same category: newest first
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // Past orders: delivered or cancelled
  const pastOrders = storeOrders.filter((o: DeliveryOrder) => PAST_STATUSES.includes(o.status));

  // Apply history filters
  const filteredPastOrders = pastOrders.filter((o: DeliveryOrder) => {
    if (historyFilter === "delivered" && o.status !== "DELIVERED") return false;
    if (historyFilter === "cancelled" && o.status !== "CANCELLED") return false;
    if (dateRange !== "all") {
      const orderDate = new Date(o.createdAt);
      const now = new Date();
      if (dateRange === "today") {
        if (orderDate.toDateString() !== now.toDateString()) return false;
      } else if (dateRange === "week") {
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        if (orderDate < weekAgo) return false;
      } else if (dateRange === "month") {
        const monthAgo = new Date(now);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        if (orderDate < monthAgo) return false;
      }
    }
    return true;
  });

  // ── 60-SECOND ORDER GRACE PERIOD ──────────────────────
  // Based on order.createdAt timestamp
  // Accept/Refuse buttons locked until 60 seconds have elapsed
  const [graceTimers, setGraceTimers] = useState<Record<string, number>>({});
  const [graceTick, setGraceTick] = useState(0);

  useEffect(() => {
    if (Object.keys(graceTimers).length === 0) return;
    const interval = setInterval(() => {
      const now = Date.now();
      const updated: Record<string, number> = {};
      Object.entries(graceTimers).forEach(([orderId, expiresAt]) => {
        const remaining = Math.max(0, expiresAt - now);
        if (remaining > 0) {
          updated[orderId] = expiresAt;
        }
      });
      setGraceTimers(updated);
      setGraceTick(prev => prev + 1);
      if (Object.keys(updated).length === 0) {
        clearInterval(interval);
      }
    }, 200);
    return () => clearInterval(interval);
  }, [graceTimers]);

  // When live orders change, initialize grace timers for new PENDING_REVIEW orders
  useEffect(() => {
    const now = Date.now();
    const updated = { ...graceTimers };
    let changed = false;
    liveOrders.forEach((o: DeliveryOrder) => {
      if (o.status === OrderDbStatus.PENDING_REVIEW && !updated[o.id]) {
        const createdAt = o.createdAt ? new Date(o.createdAt).getTime() : now;
        const expiresAt = createdAt + 60000; // 60 seconds from creation
        if (expiresAt > now) {
          updated[o.id] = expiresAt;
          changed = true;
        }
      }
    });
    if (changed) setGraceTimers(updated);
  }, [liveOrders.length]);

  const getGraceRemaining = (orderId: string): number => {
    const expiresAt = graceTimers[orderId];
    if (!expiresAt) return 0;
    return Math.max(0, expiresAt - Date.now());
  };

  const isInGracePeriod = (orderId: string): boolean => {
    return getGraceRemaining(orderId) > 0;
  };

  const handleAccept = async (orderId: string) => {
    try {
      // Merchant accepts after 60s grace: PENDING_REVIEW → WAITING_FOR_DRIVER
      // The 60s timer auto-transitions PENDING_REVIEW → WAITING_FOR_APPROVAL on backend
      // Merchant's "Accept" means: approve the order and look for a driver
      await dispatch(updateOrderStatus({ orderId, nextStatus: OrderDbStatus.WAITING_FOR_DRIVER }) as any);
      Alert.alert("Accepted ✅", "Order is now looking for a driver.");
    } catch { Alert.alert("Error", "Could not accept order."); }
  };

  const handleApprove = async (orderId: string) => {
    try {
      // Merchant approves: WAITING_FOR_APPROVAL → WAITING_FOR_DRIVER
      // If driver already accepted, backend will auto-skip to PREPARING
      await dispatch(updateOrderStatus({ orderId, nextStatus: OrderDbStatus.WAITING_FOR_DRIVER }) as any);
      Alert.alert("Approved ✅", "Order is now looking for a driver.");
    } catch { Alert.alert("Error", "Could not approve order."); }
  };

  const handleReady = async (orderId: string) => {
    try {
      await dispatch(updateOrderStatus({ orderId, nextStatus: OrderDbStatus.READY_FOR_PICKUP }) as any);
      setChatOrderId(orderId);
      Alert.alert("Ready for Pickup", "Order marked ready. Chat with the driver is now open.");
    } catch { Alert.alert("Error", "Could not update order."); }
  };

  const handleRefuse = async () => {
    if (!refusingOrderId || !refuseReason.trim()) { Alert.alert("Reason Required", "Please provide a reason."); return; }
    try {
      await dispatch(cancelOrderThunk({ orderId: refusingOrderId, commentaire_refus: refuseReason }) as any);
      Alert.alert("Refused ❌", "Order has been cancelled.");
      setRefusingOrderId(null);
      setRefuseReason("");
    } catch { Alert.alert("Error", "Could not refuse order."); }
  };

  // ── PUSH TO SUPER DEALS ──────────────────────────────
  const handlePushToSuperDeals = async (order: DeliveryOrder) => {
    if (!merchantStore?.id) {
      Alert.alert("Error", "Store ID not found.");
      return;
    }
    Alert.alert(
      "Push to Super Deals",
      `Create discounted deals from ${order.items?.length || 0} failed order items?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Push Deals",
          onPress: async () => {
            try {
              for (const item of order.items || []) {
                const res = await fetch(`${API_URL}/merchants/${merchantStore.id}/relist-deal`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: item.name,
                    price: item.price,
                    description: `Failed order deal - ${order.customerName || 'Customer'}`,
                    nameAr: "",
                  }),
                });
                if (!res.ok) {
                  const errData = await res.json();
                  console.error("Failed to push deal:", errData);
                }
              }
              dispatch(addNotification({
                type: "success",
                title: "Deals Created! 🏪",
                message: `${order.items?.length || 0} item(s) pushed to Super Deals with 60% discount.`
              }));
            } catch (err: any) {
              Alert.alert("Error", err.message || "Could not push deals.");
            }
          }
        }
      ]
    );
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
          <TouchableOpacity onPress={() => {
            setSelectedClient({
              name: order.customerName,
              phone: order.customerPhone,
              trustScore: order.customerTrustScore,
            });
            setClientModalVisible(true);
          }}>
            <Text style={[s.customerName, { color: C.blue, textDecorationLine: 'underline' }]}>{order.customerName || "Customer"}</Text>
          </TouchableOpacity>
          <Text style={s.orderId}>#{order.id?.slice(-6) || "000000"} • {order.customerPhone || ""}</Text>
          {/* Client Reliability Indicator - prominently displayed on kitchen order ticket */}
          {order.customerTrustScore !== undefined && (
            <View style={s.trustBadge}>
              <Text style={s.trustBadgeText}>Client Trust: {order.customerTrustScore}%</Text>
            </View>
          )}
        </View>
        {renderStatusBadge(order.status)}
      </View>

      {/* Driver Cross-Reference link if assigned */}
      {order.driver && (
        <TouchableOpacity
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, padding: 8, backgroundColor: C.blueLight, borderRadius: C.radiusXs }}
          onPress={() => {
            setSelectedDriver({
              ...order.driver,
              latitude: order.latitude,
              longitude: order.longitude
            });
            setDriverModalVisible(true);
          }}
        >
          <Text style={{ fontSize: FONT.sm, color: C.blue, fontWeight: FONT.weight.bold }}>
            🛵 Driver Profile: {order.driver.firstName || "Driver"} (Tap to Track)
          </Text>
        </TouchableOpacity>
      )}

      {/* Items */}
      {order.items?.slice(0, 5).map((item: any, i: number) => (
        <View key={i} style={s.itemRow}>
          <Text style={s.itemQty}>{item.quantity}x</Text>
          <Text style={s.itemName}>{item.name}</Text>
          <Text style={s.itemPrice}>{item.price} DH</Text>
        </View>
      ))}
      {order.items?.length > 5 && (
        <Text style={{ fontSize: FONT.sm, color: C.muted, marginTop: 4 }}>+{order.items.length - 5} more items</Text>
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
      {order.status === "CANCELLED" && order.cancellationReason && (
        <TouchableOpacity style={s.cancellationBanner} onPress={() => setViewingCancellationReason(order.cancellationReason || null)} activeOpacity={0.7}>
          <AlertCircle size={14} color={C.red} />
          <Text style={s.cancellationText} numberOfLines={2}>{order.cancellationReason}</Text>
          <Text style={{ fontSize: FONT.xs, color: C.red, fontWeight: FONT.weight.bold }}>View</Text>
        </TouchableOpacity>
      )}

      {/* Actions - only for live orders */}
      {activeSection === "live" && (
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {/* PENDING_REVIEW: Initial review with 60s grace period */}
          {order.status === OrderDbStatus.PENDING_REVIEW && (
            <>
              {isInGracePeriod(order.id) ? (
                <>
                  {/* 60-SECOND GRACE PERIOD: Buttons disabled with countdown */}
                  <View style={s.graceBadge}>
                    <Clock size={12} color="#FFF" />
                    <Text style={s.graceText}>
                      Review Lock: {String(Math.floor(getGraceRemaining(order.id) / 1000)).padStart(2, '0')}s
                    </Text>
                  </View>
                  <TouchableOpacity style={[s.acceptBtn, s.btnDisabled]} disabled>
                    <CheckCircle size={14} color={C.mutedLight} />
                    <Text style={[s.acceptText, { color: C.mutedLight }]}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[s.refuseBtn, s.btnDisabled]} disabled>
                    <XCircle size={14} color={C.mutedLight} />
                    <Text style={[s.refuseText, { color: C.mutedLight }]}>Refuse</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity style={s.acceptBtn} onPress={() => handleAccept(order.id)}>
                    <CheckCircle size={14} color="#FFF" />
                    <Text style={s.acceptText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={s.refuseBtn} onPress={() => setRefusingOrderId(order.id)}>
                    <XCircle size={14} color={C.red} />
                    <Text style={s.refuseText}>Refuse</Text>
                  </TouchableOpacity>
                </>
              )}
            </>
          )}
          {/* WAITING_FOR_APPROVAL: Merchant needs to approve (move to WAITING_FOR_DRIVER) */}
          {order.status === OrderDbStatus.WAITING_FOR_APPROVAL && (
            <>
              <TouchableOpacity style={s.approveBtn} onPress={() => handleApprove(order.id)}>
                <CheckCircle size={14} color="#FFF" />
                <Text style={s.approveText}>Approve Order</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.refuseBtn} onPress={() => setRefusingOrderId(order.id)}>
                <XCircle size={14} color={C.red} />
                <Text style={s.refuseText}>Refuse</Text>
              </TouchableOpacity>
            </>
          )}
          {/* WAITING_FOR_MERCHANT: Driver accepted first, merchant needs to approve */}
          {order.status === OrderDbStatus.WAITING_FOR_MERCHANT && (
            <>
              <TouchableOpacity style={s.approveBtn} onPress={() => handleApprove(order.id)}>
                <CheckCircle size={14} color="#FFF" />
                <Text style={s.approveText}>Approve & Start Preparing</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.refuseBtn} onPress={() => setRefusingOrderId(order.id)}>
                <XCircle size={14} color={C.red} />
                <Text style={s.refuseText}>Refuse</Text>
              </TouchableOpacity>
            </>
          )}
          {/* PREPARING: Merchant is preparing, can mark ready */}
          {order.status === OrderDbStatus.PREPARING && (
            <TouchableOpacity style={s.readyBtn} onPress={() => handleReady(order.id)}>
              <CheckCircle size={14} color="#FFF" />
              <Text style={s.readyText}>Ready for Pickup</Text>
            </TouchableOpacity>
          )}
          {/* TRI-PARTY CHAT: Merchant↔Driver from PREPARING onwards */}
          {(order.status === "PREPARING" || order.status === "READY_FOR_PICKUP" || order.status === "IN_DELIVERY") && (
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
      )}

      {/* ── PUSH TO SUPER DEALS (History section only) ─── */}
      {activeSection === "history" && order.status === "CANCELLED" && order.items && order.items.length > 0 && (
        <TouchableOpacity style={s.superDealBtn} onPress={() => handlePushToSuperDeals(order)}>
          <AlertCircle size={14} color="#FFF" />
          <Text style={s.superDealText}>Push to Super Deals</Text>
        </TouchableOpacity>
      )}

      {/* Chat */}
      {currentUser && (
        <OrderChat
          orderId={order.id}
          currentUserId={currentUser.id}
          currentUserName={currentUser.firstName || currentUser.nom}
          currentUserRole="MERCHANT"
          otherUserName="Driver"
          otherUserRole="DRIVER"
          otherUserId={order.driverId || order.driver?.id}
          onClose={() => setChatOrderId(null)}
          visible={chatOrderId === order.id}
          chatRoom={`${order.id}-merchant`}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} translucent={false} />
      {/* Minimized top padding before "Store Orders" header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ArrowLeft size={18} color={C.text} />
        </TouchableOpacity>
        <View>
          <Text style={s.headerTitle}>Store Orders</Text>
          <Text style={s.headerSub}>{merchantStore?.name || "Your Store"}</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      {/* Section Tabs: Live vs History */}
      <View style={s.sectionRow}>
        <TouchableOpacity
          style={[s.sectionTab, activeSection === "live" && s.sectionTabActive]}
          onPress={() => setActiveSection("live")}
        >
          <Text style={[s.sectionTabText, activeSection === "live" && s.sectionTabTextActive]}>
            Live Feed ({liveOrders.length})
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
            {orderStatus === "loading" && liveOrders.length === 0 ? (
              <View style={{ padding: 40, alignItems: "center" }}>
                <ActivityIndicator size="large" color={C.accent} />
              </View>
            ) : liveOrders.length === 0 ? (
              <View style={{ padding: 40, alignItems: "center", gap: 8 }}>
                <ShoppingBag size={48} color={C.mutedLight} />
                <Text style={{ color: C.muted, fontSize: FONT.base }}>No active orders</Text>
                <Text style={{ color: C.mutedLight, fontSize: FONT.sm }}>New orders will appear here</Text>
              </View>
            ) : (
              liveOrders.map((order: DeliveryOrder, idx: number) => (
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
                <Text style={{ color: C.mutedLight, fontSize: FONT.sm }}>Try adjusting your filters</Text>
              </View>
            ) : (
              <>
                <View style={s.summaryBar}>
                  <Text style={s.summaryText}>
                    {filteredPastOrders.length} order{filteredPastOrders.length !== 1 ? 's' : ''}
                    {dateRange !== "all" ? ` (${dateRange})` : ''}
                  </Text>
                  <Text style={s.summaryTotal}>
                    {filteredPastOrders.reduce((sum, o) => sum + (o.total || 0), 0).toFixed(2)} DH
                  </Text>
                </View>
                {filteredPastOrders.map((order: DeliveryOrder, idx: number) => (
                  <FadeSlide key={order.id} visible={true}>
                    {renderOrderCard(order, idx)}
                  </FadeSlide>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Refuse Modal */}
      {refusingOrderId && (
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Refuse Order</Text>
            <Text style={{ fontSize: FONT.sm, color: C.muted, marginBottom: 12 }}>Provide a reason for cancellation:</Text>
            <TextInput
              style={s.modalInput}
              placeholder="e.g. Out of stock, closed..."
              value={refuseReason}
              onChangeText={setRefuseReason}
              multiline
            />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              <TouchableOpacity style={s.modalCancelBtn} onPress={() => { setRefusingOrderId(null); setRefuseReason(""); }}>
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.modalConfirmBtn} onPress={handleRefuse}>
                <Text style={s.modalConfirmText}>Confirm Refuse</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* ── CANCELLATION REASON MODAL (Centered) ────────── */}
      {viewingCancellationReason && (
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <Text style={s.modalTitle}>Refusal Reason</Text>
              <TouchableOpacity onPress={() => setViewingCancellationReason(null)} style={{ padding: 4 }}>
                <Text style={{ fontSize: FONT.lg, color: C.muted }}>{"X"}</Text>
              </TouchableOpacity>
            </View>
            <View style={{ backgroundColor: C.redLight, padding: 16, borderRadius: C.radiusXs }}>
              <Text style={{ fontSize: FONT.base, color: C.red, lineHeight: 22 }}>{viewingCancellationReason}</Text>
            </View>
            <TouchableOpacity
              style={[s.modalConfirmBtn, { backgroundColor: C.text, marginTop: 16 }]}
              onPress={() => setViewingCancellationReason(null)}
            >
              <Text style={s.modalConfirmText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  // Minimized top padding before "Store Orders" header
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: C.surface },
  backBtn: { width: 36, height: 36, justifyContent: "center", alignItems: "center", borderRadius: 18, backgroundColor: C.surfaceAlt },
  headerTitle: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text },
  headerSub: { fontSize: FONT.sm, color: C.muted },
  // Section tabs
  sectionRow: { flexDirection: "row", padding: 12, gap: 8, backgroundColor: C.surface },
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
  summaryTotal: { fontSize: FONT.sm, color: C.accent, fontWeight: FONT.weight.black },
  // Order card
  orderCard: { backgroundColor: C.surface, borderRadius: C.radiusSm, padding: 16, marginBottom: 14, ...C.shadowMd },
  customerName: { fontSize: FONT.md, fontWeight: FONT.weight.bold, color: C.text },
  orderId: { fontSize: FONT.sm, color: C.muted, marginTop: 2 },
  // Client Reliability Indicator badge
  trustBadge: { marginTop: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: C.amberLight, alignSelf: "flex-start" },
  trustBadgeText: { fontSize: FONT.xs, color: C.amber, fontWeight: FONT.weight.bold },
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
  acceptBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.emerald, flex: 1, justifyContent: "center" },
  acceptText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  approveBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.blue, flex: 1, justifyContent: "center" },
  approveText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  refuseBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.redLight, flex: 1, justifyContent: "center" },
  refuseText: { color: C.red, fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  readyBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.blue, flex: 1, justifyContent: "center" },
  readyText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  chatBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.text, flex: 1, justifyContent: "center" },
  chatBtnUnread: { backgroundColor: C.red },
  chatText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  // 60-Second Grace Period
  graceBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: C.amber, width: "100%", justifyContent: "center", marginBottom: 6 },
  graceText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.xs },
  btnDisabled: { backgroundColor: C.surfaceAlt, opacity: 0.6 },
  // Super Deals button
  superDealBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: C.radiusXs, backgroundColor: C.purple, justifyContent: "center", marginTop: 8 },
  superDealText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  // Modal
  modalOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.overlay, justifyContent: "center", padding: 24 },
  modalSheet: { backgroundColor: C.surface, borderRadius: C.radius, padding: 24 },
  modalTitle: { fontSize: FONT.lg, fontWeight: FONT.weight.bold, color: C.text, marginBottom: 8 },
  modalInput: { height: 80, backgroundColor: C.surfaceAlt, borderRadius: C.radiusXs, padding: 12, fontSize: FONT.sm, color: C.text, textAlignVertical: "top" },
  modalCancelBtn: { flex: 1, height: 44, borderRadius: C.radiusXs, justifyContent: "center", alignItems: "center", backgroundColor: C.surfaceAlt },
  modalCancelText: { color: C.text, fontWeight: FONT.weight.bold, fontSize: FONT.sm },
  modalConfirmBtn: { flex: 1, height: 44, borderRadius: C.radiusXs, justifyContent: "center", alignItems: "center", backgroundColor: C.red },
  modalConfirmText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
});

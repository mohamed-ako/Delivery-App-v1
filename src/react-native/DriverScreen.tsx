import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Alert,
} from 'react-native';
import { Bike, MapPin, Phone, DollarSign, CheckSquare, Sparkles } from 'lucide-react-native';
import { OrderStatus, DeliveryOrder } from './types';

interface DriverScreenProps {
  orders: DeliveryOrder[];
  onAcceptDelivery: (orderId: string, driverId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
}

export default function DriverScreen({ orders, onAcceptDelivery, onUpdateOrderStatus }: DriverScreenProps) {
  const driverId = 'driver_rachid'; // Simulated driver name: Rachid

  // Orders available for any livreur to pick up
  const availableOrders = orders.filter((o) => o.status === OrderStatus.READY);

  // Orders actively assigned to this livreur
  const activeDeliveries = orders.filter(
    (o) => o.driverId === driverId && o.status === OrderStatus.PICKED_UP
  );

  // Orders successfully completed by this livreur
  const completedDeliveries = orders.filter(
    (o) => o.driverId === driverId && o.status === OrderStatus.DELIVERED
  );

  const handleCallCustomer = (phoneNum: string, name: string) => {
    Alert.alert(
      'Calling Client',
      `Simulating GSM call to ${name} (${phoneNum}) for landmark triangulation.`
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.row}>
          <Bike size={28} color="#047857" style={{ transform: [{ scaleX: -1 }] }} />
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Rachid L-Livreur</Text>
            <Text style={styles.subtitle}>بوابة موزع الطلبات السريعة</Text>
          </View>
        </View>
        <View style={styles.statusBadge}>
          <Text style={styles.statusBadgeText}>Moto Online</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Active Deliveries (En cours) */}
        <Text style={styles.sectionHeader}>Your Active Delivery (طلب قيد التوصيل)</Text>
        {activeDeliveries.length === 0 ? (
          <View style={styles.infoCardOrange}>
            <Text style={styles.infoCardText}>No active deliveries presently.</Text>
            <Text style={styles.infoCardSubtext}>Scroll down to pick up one of the ready orders!</Text>
          </View>
        ) : (
          activeDeliveries.map((order) => (
            <View key={order.id} style={styles.activeDeliveryCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.activeHeaderTitle}>ACTIVE TRIP #{order.id.slice(-6)}</Text>
                <Text style={styles.activeHeaderPrice}>{order.total} DH (COD)</Text>
              </View>

              <View style={styles.routeBox}>
                <View style={styles.routeStep}>
                  <MapPin size={18} color="#EA580C" style={styles.routeIcon} />
                  <View style={styles.routeDetails}>
                    <Text style={styles.locationTitle}>Store Pickup Landmark ({order.storeNeighborhood})</Text>
                    <Text style={styles.locationDesc}>
                      {order.storeName} located in {order.storeNeighborhood}. Say Hello to Moul L-Hanut.
                    </Text>
                  </View>
                </View>

                <View style={styles.routeLine} />

                <View style={styles.routeStep}>
                  <MapPin size={18} color="#047857" style={styles.routeIcon} />
                  <View style={styles.routeDetails}>
                    <Text style={styles.locationTitle}>Customer Landmark (Client Address)</Text>
                    <Text style={styles.locationDesc}>{order.deliveryLandmark}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.customerBox}>
                <Text style={styles.customerBoxName}>Client: {order.customerName}</Text>
                <TouchableOpacity
                  style={styles.phoneBtn}
                  onPress={() => handleCallCustomer(order.customerPhone, order.customerName)}
                >
                  <Phone size={14} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.phoneBtnText}>Call Livreur Contact ({order.customerPhone})</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.moroccanCashNote}>
                <DollarSign size={18} color="#B45309" style={{ marginRight: 6 }} />
                <Text style={styles.cashNoteText}>
                  Collect exact <Text style={styles.cashBold}>{order.total} DH</Text> cash upon physical handover. NO card payments accepted.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.completeBtn}
                onPress={() => onUpdateOrderStatus(order.id, OrderStatus.DELIVERED)}
              >
                <CheckSquare size={18} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.completeBtnText}>Confirm Delivery & Cash Collected</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        {/* Ready orders for pick up (الطلبات المتوفرة) */}
        <Text style={styles.sectionHeader}>Available for Pickup ({availableOrders.length})</Text>
        {availableOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyCardText}>No new orders have been marked as READY yet.</Text>
            <Text style={styles.emptyCardSubtext}>
              Once a merchant prepares and labels an order as READY on the Store screen, it will appear here for drivers instantly!
            </Text>
          </View>
        ) : (
          availableOrders.map((order) => (
            <View key={order.id} style={styles.availableOrderCard}>
              <View style={styles.availableHeader}>
                <View>
                  <Text style={styles.availableTitle}>{order.storeName}</Text>
                  <Text style={styles.availableMeta}>{order.storeNeighborhood} • {order.items.length} items</Text>
                </View>
                <Text style={styles.availablePayout}>{order.total} DH COD</Text>
              </View>

              <View style={styles.landmarkMiniBox}>
                <Text style={styles.miniLabel}>To landmarks:</Text>
                <Text style={styles.miniVal}>{order.deliveryLandmark}</Text>
              </View>

              <TouchableOpacity
                style={styles.acceptBigBtn}
                onPress={() => onAcceptDelivery(order.id, driverId)}
              >
                <Bike size={18} color="#ffffff" style={{ marginRight: 8, transform: [{ scaleX: -1 }] }} />
                <Text style={styles.acceptBigBtnText}>Accept Pick-Up & Deliver (قبول التوصيل)</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        {/* Driver stats */}
        {completedDeliveries.length > 0 && (
          <View style={styles.statsSection}>
            <View style={styles.statHeaderRow}>
              <Sparkles size={16} color="#047857" />
              <Text style={styles.statsSectionTitle}>Your Runs Today (إنجازاتك اليوم)</Text>
            </View>
            <Text style={styles.statsText}>
              You have completed {completedDeliveries.length} delivery runs today.
            </Text>
            <Text style={styles.statsPayout}>
              Total cash collected to hand back to store or admin: {completedDeliveries.reduce((acc, o) => acc + o.total, 0)} DH.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleContainer: {
    marginLeft: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748b',
  },
  statusBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 11,
    color: '#15803d',
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '600',
    color: '#475569',
    marginTop: 18,
    marginBottom: 10,
  },
  infoCardOrange: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fef3c7',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
  },
  infoCardText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#b45309',
  },
  infoCardSubtext: {
    fontSize: 12,
    color: '#d97706',
    textAlign: 'center',
    marginTop: 4,
  },
  activeDeliveryCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 10,
    marginBottom: 12,
  },
  activeHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
  },
  activeHeaderPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#047857',
  },
  routeBox: {
    marginVertical: 4,
  },
  routeStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  routeIcon: {
    marginTop: 2,
    marginRight: 10,
  },
  routeDetails: {
    flex: 1,
  },
  locationTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  locationDesc: {
    fontSize: 13,
    color: '#1e293b',
    marginTop: 1,
  },
  routeLine: {
    width: 2,
    height: 24,
    backgroundColor: '#cbd5e1',
    marginLeft: 8,
    marginVertical: 2,
  },
  customerBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    marginVertical: 12,
    flexDirection: 'row',
    justifyContent: 'between',
    alignItems: 'center',
  },
  customerBoxName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },
  phoneBtn: {
    backgroundColor: '#047857',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  phoneBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  moroccanCashNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 6,
    padding: 10,
    marginBottom: 14,
  },
  cashNoteText: {
    fontSize: 12,
    color: '#78350f',
    flex: 1,
  },
  cashBold: {
    fontWeight: '700',
    color: '#15803d',
  },
  completeBtn: {
    backgroundColor: '#047857',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
  },
  completeBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  emptyCardText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
    textAlign: 'center',
  },
  emptyCardSubtext: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  availableOrderCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  availableHeader: {
    flexDirection: 'row',
    justifyContent: 'between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 8,
    marginBottom: 8,
  },
  availableTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  availableMeta: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  availablePayout: {
    fontSize: 14,
    fontWeight: '750',
    color: '#047857',
  },
  landmarkMiniBox: {
    marginBottom: 12,
  },
  miniLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748b',
  },
  miniVal: {
    fontSize: 12,
    color: '#334155',
  },
  acceptBigBtn: {
    backgroundColor: '#0284c7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 6,
  },
  acceptBigBtnText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 13,
  },
  statsSection: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 10,
    padding: 14,
    marginTop: 24,
    marginBottom: 16,
  },
  statHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  statsSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#064e3b',
    marginLeft: 6,
  },
  statsText: {
    fontSize: 12,
    color: '#047857',
  },
  statsPayout: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065f46',
    marginTop: 2,
  },
});

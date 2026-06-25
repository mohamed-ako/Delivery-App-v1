import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { ChefHat, ShoppingBag, Eye, CheckCircle2, ChevronRight, Bell } from 'lucide-react-native';
import { OrderStatus, DeliveryOrder } from './types';

interface StoreScreenProps {
  orders: DeliveryOrder[];
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
}

export default function StoreScreen({ orders, onUpdateOrderStatus }: StoreScreenProps) {
  // Store is assumed to be store_1 (Chez L-Haj) for this simulation
  const storeOrders = orders.filter((o) => o.storeId === 'store_1' || o.storeId === 'store_2' || o.storeId === 'store_3');

  const getOrderStatusColor = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.PENDING:
        return '#EF4444'; // Red
      case OrderStatus.ACCEPTED:
        return '#3B82F6'; // Blue
      case OrderStatus.PREPARING:
        return '#F59E0B'; // Amber
      case OrderStatus.READY:
        return '#047857'; // Emerald
      case OrderStatus.PICKED_UP:
        return '#8B5CF6'; // Purple
      case OrderStatus.DELIVERED:
        return '#10B981'; // Mint Green
      default:
        return '#6B7280';
    }
  };

  const getNextStatusText = (status: OrderStatus): string => {
    switch (status) {
      case OrderStatus.PENDING:
        return 'Accept Order (قبول الطلب)';
      case OrderStatus.ACCEPTED:
        return 'Start Preparation (بدء التحضير)';
      case OrderStatus.PREPARING:
        return 'Mark as Ready (الطلب جاهز)';
      default:
        return '';
    }
  };

  const getNextStatusValue = (status: OrderStatus): OrderStatus | null => {
    switch (status) {
      case OrderStatus.PENDING:
        return OrderStatus.ACCEPTED;
      case OrderStatus.ACCEPTED:
        return OrderStatus.PREPARING;
      case OrderStatus.PREPARING:
        return OrderStatus.READY;
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.row}>
          <ChefHat size={28} color="#EA580C" />
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Chez L-Haj Dashboard</Text>
            <Text style={styles.subtitle}>بوابة التاجر لشريك التوصيل</Text>
          </View>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Active Store</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{storeOrders.filter(o => o.status === OrderStatus.PENDING).length}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>
              {storeOrders.filter(o => [OrderStatus.ACCEPTED, OrderStatus.PREPARING].includes(o.status)).length}
            </Text>
            <Text style={styles.statLabel}>Preparing</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{storeOrders.filter(o => o.status === OrderStatus.READY).length}</Text>
            <Text style={styles.statLabel}>Ready</Text>
          </View>
        </View>

        <Text style={styles.sectionHeader}>Incoming & Active Orders (الطلبات الحالية)</Text>

        {storeOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <ShoppingBag size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>No orders received for your store yet.</Text>
            <Text style={styles.emptySubtext}>Switch to Client screen to build and place a new order!</Text>
          </View>
        ) : (
          storeOrders.map((order) => {
            const nextStatusValue = getNextStatusValue(order.status);
            const nextStatusText = getNextStatusText(order.status);

            return (
              <View key={order.id} style={styles.orderCard}>
                <View style={styles.orderCardHeader}>
                  <View>
                    <Text style={styles.orderId}>Order #{order.id.slice(-6)}</Text>
                    <Text style={styles.orderTime}>{order.createdAt} • {order.customerName}</Text>
                  </View>
                  <View style={[styles.statusTag, { backgroundColor: getOrderStatusColor(order.status) + '20' }]}>
                    <Text style={[styles.statusTagText, { color: getOrderStatusColor(order.status) }]}>
                      {order.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.landmarkBox}>
                  <Text style={styles.landmarkLabel}>Delivery Landmark:</Text>
                  <Text style={styles.landmarkText}>{order.deliveryLandmark}</Text>
                </View>

                <View style={styles.itemList}>
                  <Text style={styles.itemHeader}>Order Items ({order.items.length}):</Text>
                  {order.items.map((it, idx) => (
                    <Text key={idx} style={styles.itemRow}>
                      • {it.quantity}x {it.name}
                    </Text>
                  ))}
                </View>

                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>Collect On Delivery:</Text>
                  <Text style={styles.priceValue}>{order.total} DH</Text>
                </View>

                {nextStatusValue && (
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => onUpdateOrderStatus(order.id, nextStatusValue)}
                  >
                    <CheckCircle2 size={18} color="#ffffff" style={{ marginRight: 8 }} />
                    <Text style={styles.actionButtonText}>{nextStatusText}</Text>
                  </TouchableOpacity>
                )}

                {order.status === OrderStatus.READY && (
                  <View style={styles.readyWaitingBadge}>
                    <Bell size={16} color="#047857" style={{ marginRight: 6 }} />
                    <Text style={styles.readyWaitingText}>Waiting for Livreur (Driver) to pick up</Text>
                  </View>
                )}
              </View>
            );
          })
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
    borderBottomColor: '#cbd5e120',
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
  badge: {
    backgroundColor: '#ffedd5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    color: '#ea580c',
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
  },
  statGrid: {
    flexDirection: 'row',
    justifyContent: 'between',
    marginBottom: 20,
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1e293b',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    textAlign: 'center',
    marginTop: 12,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#475569',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
  },
  orderCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 8,
  },
  orderId: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  orderTime: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  landmarkBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: '#cbd5e140',
  },
  landmarkLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 2,
  },
  landmarkText: {
    fontSize: 12,
    color: '#334155',
  },
  itemList: {
    marginBottom: 10,
  },
  itemHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 4,
  },
  itemRow: {
    fontSize: 13,
    color: '#334155',
    marginBottom: 2,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  priceLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
  },
  priceValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#047857',
  },
  actionButton: {
    backgroundColor: '#ea580c',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 6,
    marginTop: 12,
  },
  actionButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 13,
  },
  readyWaitingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ecfdf5',
    paddingVertical: 8,
    borderRadius: 6,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  readyWaitingText: {
    fontSize: 12,
    color: '#047857',
    fontWeight: '500',
  },
});

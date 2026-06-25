import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, SafeAreaView, StatusBar } from 'react-native';
import { UserRole, OrderStatus, DeliveryOrder } from './types';
import CustomerScreen from './CustomerScreen';
import StoreScreen from './StoreScreen';
import DriverScreen from './DriverScreen';

export default function AppEntry() {
  const [activeRole, setActiveRole] = useState<UserRole>(UserRole.CUSTOMER);
  
  // Shared localized orders database state to simulate fully real-time backend updates
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);

  // Get active order for customer (assume single active order for customer demo)
  const customerActiveOrder = orders.find(
    (o) => o.customerId === 'cust_youssef' && o.status !== OrderStatus.DELIVERED && o.status !== OrderStatus.CANCELLED
  ) || null;

  const handleOrderCreated = (order: DeliveryOrder) => {
    setOrders((prev) => [order, ...prev]);
  };

  const handleCancelOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: OrderStatus.CANCELLED, updatedAt: new Date().toLocaleTimeString() } : o))
    );
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status, updatedAt: new Date().toLocaleTimeString() } : o))
    );
  };

  const handleAcceptDelivery = (orderId: string, driverId: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              driverId,
              status: OrderStatus.PICKED_UP,
              updatedAt: new Date().toLocaleTimeString(),
            }
          : o
      )
    );
  };

  // Render standard screens based on active user role simulation
  const renderActiveScreen = () => {
    switch (activeRole) {
      case UserRole.CUSTOMER:
        return (
          <CustomerScreen
            onOrderCreated={handleOrderCreated}
            activeOrder={customerActiveOrder}
            onCancelOrder={handleCancelOrder}
          />
        );
      case UserRole.STORE:
        return (
          <StoreScreen
            orders={orders}
            onUpdateOrderStatus={handleUpdateOrderStatus}
          />
        );
      case UserRole.DRIVER:
        return (
          <DriverScreen
            orders={orders}
            onAcceptDelivery={handleAcceptDelivery}
            onUpdateOrderStatus={handleUpdateOrderStatus}
          />
        );
      default:
        return (
          <View style={styles.fallback}>
            <Text>Admin view reserved for Moroccan operators.</Text>
          </View>
        );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Simulation Screen Content */}
      <View style={styles.screenWrapper}>{renderActiveScreen()}</View>

      {/* Custom Bottom Tab Bar representing standard Native UI tab view */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeRole === UserRole.CUSTOMER && styles.activeTabItem]}
          onPress={() => setActiveRole(UserRole.CUSTOMER)}
        >
          <Text style={[styles.tabLabel, activeRole === UserRole.CUSTOMER && styles.activeTabLabel]}>
            🙋‍♂️ Client
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeRole === UserRole.STORE && styles.activeTabItem]}
          onPress={() => setActiveRole(UserRole.STORE)}
        >
          <Text style={[styles.tabLabel, activeRole === UserRole.STORE && styles.activeTabLabel]}>
            🏪 Merchant
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeRole === UserRole.DRIVER && styles.activeTabItem]}
          onPress={() => setActiveRole(UserRole.DRIVER)}
        >
          <Text style={[styles.tabLabel, activeRole === UserRole.DRIVER && styles.activeTabLabel]}>
            🚴 Livreur
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  screenWrapper: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    height: 56,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  activeTabItem: {
    borderTopWidth: 2,
    borderTopColor: '#ea580c',
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748b',
  },
  activeTabLabel: {
    color: '#ea580c',
    fontWeight: 'bold',
  },
  fallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

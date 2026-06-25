import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  FlatList,
  TextInput,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { ShoppingBag, ChevronRight, MapPin, Phone, CreditCard, Clock, RotateCcw, CheckCircle2 } from 'lucide-react-native';
import { OrderStatus, Store, MenuItem, DeliveryOrder } from './types';

// Traditional Moroccan mock shops
const MOROCCAN_STORES: Store[] = [
  {
    id: 'store_1',
    name: 'Tajine & Co (Chez L-Haj)',
    nameAr: 'طاجين وبسطيلة عند الحاج',
    category: 'Moroccan Gastronomy',
    city: 'Casablanca',
    neighborhood: 'Maârif',
    imagePlaceholderColor: '#EA580C', // Orange
    menu: [
      { id: 'm1', name: 'Tajine Beef & Prunes', nameAr: 'طاجين لحم بالبرقوق', description: 'Slow-cooked Moroccan beef with caramelized prunes & almonds', price: 65 },
      { id: 'm2', name: 'Couscous Royal (Seven Veg)', nameAr: 'كسكس ملكي بسبع خضاري', description: 'Traditional Friday couscous with vegetables, beef, & sweet tfaya', price: 75 },
      { id: 'm3', name: 'Chicken Pastilla', nameAr: 'بسطيلة الدجاج', description: 'Crispy brick sheets filled with spiced spiced chicken, almonds, & cinnamon', price: 80 },
    ],
  },
  {
    id: 'store_2',
    name: 'Pâtisserie Ghazala',
    nameAr: 'حلويات الغزالة التقليدية',
    category: 'Moroccan Sweets & Bakery',
    city: 'Marrakech',
    neighborhood: 'Medina',
    imagePlaceholderColor: '#B45309', // Amber
    menu: [
      { id: 'm4', name: 'Almond Gazelle Horns (6pc)', nameAr: 'كعب الغزال اللوز', description: 'Authentic Kaab el Ghazal filled with pure almond paste and orange blossom spray', price: 45 },
      { id: 'm5', name: 'Fresh Mint Tea (Berrad)', nameAr: 'براد أتاي مغربي منعنع', description: 'Traditional hot tea with fresh spearmint leaves & organic sugar', price: 15 },
      { id: 'm6', name: 'Sfenj & Mahrsh (Platter)', nameAr: 'سفنج وحرشة بلدية', description: 'Moroccan fresh donuts and semolina flatbreads served with raw honey & melted butter', price: 25 },
    ],
  },
  {
    id: 'store_3',
    name: 'Hanout Moulay Driss',
    nameAr: 'محل مولاي ادريس للمواد الغذائية',
    category: 'Local Grocer & Provisions',
    city: 'Fes',
    neighborhood: 'Bab Boujloud',
    imagePlaceholderColor: '#047857', // Emerald
    menu: [
      { id: 'm7', name: 'Amlou jar (Pure Almonds)', nameAr: 'قرعة أملو لوز بلدي', description: 'Moroccan liquid paste, almonds, argan oil, and pure honey', price: 95 },
      { id: 'm8', name: 'Olive Oil Bni Mellal (1L)', nameAr: 'زيت زيتون بني ملال', description: 'Extra virgin olive oil cold-pressed directly from the grove', price: 85 },
      { id: 'm9', name: 'Traditional Jben Cheese', nameAr: 'جبن بلدي ديال الماعز', description: 'Fresh local goat milk cheese wrapped in palm fronds', price: 20 },
    ],
  },
];

interface CustomerScreenProps {
  onOrderCreated: (order: DeliveryOrder) => void;
  activeOrder: DeliveryOrder | null;
  onCancelOrder?: (orderId: string) => void;
}

export default function CustomerScreen({ onOrderCreated, activeOrder, onCancelOrder }: CustomerScreenProps) {
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [cart, setCart] = useState<{ [key: string]: { item: MenuItem; qty: number } }>({});
  const [landmarkAddress, setLandmarkAddress] = useState('');
  const [phone, setPhone] = useState('0661234567'); // Demo Moroccan phone prefix
  const [customerName, setCustomerName] = useState('Youssef El Mansouri');

  const addToCart = (item: MenuItem) => {
    setCart((prevCart) => {
      const existing = prevCart[item.id];
      return {
        ...prevCart,
        [item.id]: { item, qty: (existing ? existing.qty : 0) + 1 },
      };
    });
  };

  const removeFromCart = (itemId: string) => {
    setCart((prevCart) => {
      const newCart = { ...prevCart };
      if (!newCart[itemId]) return prevCart;
      if (newCart[itemId].qty <= 1) {
        delete newCart[itemId];
      } else {
        newCart[itemId] = { ...newCart[itemId], qty: newCart[itemId].qty - 1 };
      }
      return newCart;
    });
  };

  const getSubtotal = () => {
    return Object.values(cart).reduce((sum, item) => sum + item.item.price * item.qty, 0);
  };

  const getCartCount = () => {
    return Object.values(cart).reduce((sum, item) => sum + item.qty, 0);
  };

  const handlePlaceOrder = () => {
    if (!landmarkAddress.trim()) {
      Alert.alert('Address Required', 'Please provide a clear Moroccan landmark address so the livreur can find your door.');
      return;
    }
    if (!phone.match(/^0[567]\d{8}$/)) {
      Alert.alert('Phone Number Invalid', 'Please enter a valid Moroccan phone number starting with 06, 07, or 05 followed by 8 digits.');
      return;
    }
    if (!selectedStore) return;

    const subtotal = getSubtotal();
    const deliveryFee = 15; // standard delivery fee in DH
    const total = subtotal + deliveryFee;

    const items = Object.values(cart).map((c) => ({
      itemId: c.item.id,
      name: c.item.name,
      quantity: c.qty,
      price: c.item.price,
    }));

    const newOrder: DeliveryOrder = {
      id: `ord_${Date.now()}`,
      customerId: 'cust_youssef',
      customerName,
      customerPhone: phone,
      storeId: selectedStore.id,
      storeName: selectedStore.name,
      storeNeighborhood: selectedStore.neighborhood,
      deliveryLandmark: landmarkAddress,
      items,
      subtotal,
      deliveryFee,
      total,
      status: OrderStatus.PENDING,
      createdAt: new Date().toLocaleTimeString(),
      updatedAt: new Date().toLocaleTimeString(),
    };

    onOrderCreated(newOrder);
    setCart({});
    setSelectedStore(null);
    setLandmarkAddress('');
  };

  const renderStoreItem = ({ item }: { item: Store }) => (
    <TouchableOpacity
      style={styles.storeCard}
      onPress={() => setSelectedStore(item)}
    >
      <View style={[styles.storeColorBadge, { backgroundColor: item.imagePlaceholderColor }]}>
        <Text style={styles.storeColorBadgeText}>{item.nameAr.charAt(0)}</Text>
      </View>
      <View style={styles.storeDetails}>
        <Text style={styles.storeName}>{item.name}</Text>
        <Text style={styles.storeNameAr}>{item.nameAr}</Text>
        <Text style={styles.storeMeta}>{item.category} • {item.neighborhood}, {item.city}</Text>
      </View>
      <ChevronRight size={20} color="#9ca3af" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      {activeOrder ? (
        <ScrollView style={styles.activeOrderContainer} contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Track Order</Text>
            <Text style={styles.subtitle}>تتبع طلبك بالكامل</Text>
          </View>

          <View style={styles.statusBanner}>
            <Clock size={28} color="#D97706" />
            <View style={styles.statusBannerTextContainer}>
              <Text style={styles.statusLabel}>Order Status:</Text>
              <Text style={styles.statusValue}>{activeOrder.status}</Text>
            </View>
          </View>

          <View style={styles.activeCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardHeaderTitle}>Delivery Details</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Merchant:</Text>
              <Text style={styles.metaText}>{activeOrder.storeName}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Delivery Landmark:</Text>
              <Text style={styles.metaText}>{activeOrder.deliveryLandmark}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Phone contact:</Text>
              <Text style={styles.metaText}>{activeOrder.customerPhone}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Payment Status:</Text>
              <Text style={[styles.metaText, { color: '#047857', fontWeight: 'bold' }]}>
                CASH ON DELIVERY (Espèces)
              </Text>
            </View>
          </View>

          <View style={styles.activeCard}>
            <Text style={styles.itemsTitle}>Items ordered:</Text>
            {activeOrder.items.map((item, index) => (
              <View key={index} style={styles.activeItemRow}>
                <Text style={styles.itemText}>{item.quantity}x {item.name}</Text>
                <Text style={styles.itemPrice}>{item.price * item.quantity} DH</Text>
              </View>
            ))}
            <View style={styles.divider} />
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total collectable by Driver:</Text>
              <Text style={styles.totalValue}>{activeOrder.total} DH</Text>
            </View>
          </View>

          {activeOrder.status === OrderStatus.PENDING && onCancelOrder && (
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => onCancelOrder(activeOrder.id)}
            >
              <RotateCcw size={18} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.cancelText}>Cancel Order</Text>
            </TouchableOpacity>
          )}

          <View style={styles.moroccanNotice}>
            <Text style={styles.noticeHeading}>Moroccan Delivery Note</Text>
            <Text style={styles.noticeBody}>
              Moroccan delivery is inherently based on direct landmark communication. The Livreur (Driver) will call your mobile phone once they reach the landmark to receive exact instructions (baba floor or custom door). Please keep your phone near!
            </Text>
          </View>
        </ScrollView>
      ) : selectedStore ? (
        <View style={styles.flexContainer}>
          <View style={styles.storeDetailHeader}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setSelectedStore(null)}>
              <Text style={styles.backBtnText}>← Shops</Text>
            </TouchableOpacity>
            <Text style={styles.detailTitle}>{selectedStore.name}</Text>
            <Text style={styles.detailSubtitle}>{selectedStore.nameAr}</Text>
          </View>

          <ScrollView style={styles.listContainer} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.sectionTitle}>Chahiya Tayiba / Menu</Text>
            {selectedStore.menu.map((item) => {
              const inCartQty = cart[item.id]?.qty || 0;
              return (
                <View key={item.id} style={styles.menuItemCard}>
                  <View style={styles.menuItemTextSection}>
                    <Text style={styles.menuItemName}>{item.name}</Text>
                    <Text style={styles.menuItemNameAr}>{item.nameAr}</Text>
                    <Text style={styles.menuItemDesc}>{item.description}</Text>
                    <Text style={styles.menuItemPrice}>{item.price} DH (MAD)</Text>
                  </View>
                  <View style={styles.cartControl}>
                    {inCartQty > 0 ? (
                      <View style={styles.cartControlActive}>
                        <TouchableOpacity style={styles.qtyBtn} onPress={() => removeFromCart(item.id)}>
                          <Text style={styles.qtyText}>-</Text>
                        </TouchableOpacity>
                        <Text style={styles.qtyValue}>{inCartQty}</Text>
                        <TouchableOpacity style={styles.qtyBtn} onPress={() => addToCart(item)}>
                          <Text style={styles.qtyText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity style={styles.addBtn} onPress={() => addToCart(item)}>
                        <Text style={styles.addText}>Add</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}

            {getCartCount() > 0 && (
              <View style={styles.checkoutSection}>
                <Text style={styles.sectionTitle}>Delivery Landmark & Contact</Text>
                
                <Text style={styles.formLabel}>Full Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={customerName}
                  onChangeText={setCustomerName}
                  placeholder="Youssef El Mansouri"
                />

                <Text style={styles.formLabel}>Moroccan Landmark Address (Strict Context)</Text>
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  value={landmarkAddress}
                  onChangeText={setLandmarkAddress}
                  placeholder="e.g. Maarif, Rue Abou Hayan, Next to Cafe de France, across the pharmacy with the orange neon sign."
                  multiline
                  numberOfLines={3}
                />

                <Text style={styles.formLabel}>WhatsApp or Calling Phone</Text>
                <TextInput
                  style={styles.textInput}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="0661234567"
                  keyboardType="phone-pad"
                />

                <View style={styles.paymentMethodRow}>
                  <CreditCard size={18} color="#D97706" />
                  <Text style={styles.paymentMethodText}>Paiement: Cash on Delivery (COD) Only</Text>
                </View>

                <View style={styles.divider} />
                <View style={styles.totalCostRow}>
                  <Text style={styles.summaryLabel}>Subtotal:</Text>
                  <Text style={styles.summaryValue}>{getSubtotal()} DH</Text>
                </View>
                <View style={styles.totalCostRow}>
                  <Text style={styles.summaryLabel}>Delivery Fee (Livreur):</Text>
                  <Text style={styles.summaryValue}>15 DH</Text>
                </View>
                <View style={[styles.totalCostRow, { marginTop: 4 }]}>
                  <Text style={styles.overallTotalLabel}>Total to Pay in Cash:</Text>
                  <Text style={styles.overallTotalValue}>{getSubtotal() + 15} DH</Text>
                </View>

                <TouchableOpacity style={styles.orderBtn} onPress={handlePlaceOrder}>
                  <ShoppingBag size={20} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={styles.orderBtnText}>Confirm Order (Cash Only)</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.flexContainer}>
          <View style={styles.header}>
            <Text style={styles.title}>Moroccan Delivery App</Text>
            <Text style={styles.subtitle}>E-Hanut & Traditional Delicacies</Text>
          </View>
          <FlatList
            data={MOROCCAN_STORES}
            renderItem={renderStoreItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listPadding}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  flexContainer: {
    flex: 1,
  },
  listContainer: {
    flex: 1,
  },
  listPadding: {
    padding: 16,
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  storeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  storeColorBadge: {
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  storeColorBadgeText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 20,
  },
  storeDetails: {
    flex: 1,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  storeNameAr: {
    fontSize: 13,
    color: '#EA580C',
    marginVertical: 1,
    textAlign: 'left',
  },
  storeMeta: {
    fontSize: 12,
    color: '#6b7280',
  },
  storeDetailHeader: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  backBtn: {
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  backBtnText: {
    color: '#EA580C',
    fontWeight: '600',
    fontSize: 14,
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  detailSubtitle: {
    fontSize: 14,
    color: '#ea580c',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    marginBottom: 12,
  },
  menuItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  menuItemTextSection: {
    flex: 1,
    paddingRight: 8,
  },
  menuItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  menuItemNameAr: {
    fontSize: 13,
    color: '#ea580c',
  },
  menuItemDesc: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  menuItemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#047857',
    marginTop: 6,
  },
  cartControl: {
    minWidth: 80,
    alignItems: 'flex-end',
  },
  addBtn: {
    backgroundColor: '#EA580C',
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 18,
  },
  addText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 13,
  },
  cartControlActive: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  qtyBtn: {
    paddingWidth: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  qtyText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#374151',
  },
  qtyValue: {
    fontSize: 14,
    fontWeight: '600',
    width: 20,
    textAlign: 'center',
  },
  checkoutSection: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    marginBottom: 24,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
    marginTop: 12,
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    color: '#1e293b',
    backgroundColor: '#f8fafc',
  },
  textArea: {
    height: 64,
    textAlignVertical: 'top',
  },
  paymentMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: '#fef3c7',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  paymentMethodText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#92400e',
    marginLeft: 6,
  },
  divider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 14,
  },
  totalCostRow: {
    flexDirection: 'row',
    justifyContent: 'between',
    alignItems: 'center',
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 13,
    color: '#64748b',
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  overallTotalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e293b',
  },
  overallTotalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#047857',
  },
  orderBtn: {
    backgroundColor: '#047857',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  orderBtnText: {
    color: '#ffffff',
    fontWeight: '650',
    fontSize: 15,
  },
  activeOrderContainer: {
    flex: 1,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 12,
    padding: 16,
    margin: 16,
  },
  statusBannerTextContainer: {
    marginLeft: 12,
  },
  statusLabel: {
    fontSize: 13,
    color: '#92400e',
  },
  statusValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#b45309',
  },
  activeCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  cardHeader: {
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    paddingBottom: 8,
    marginBottom: 8,
  },
  cardHeaderTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
  },
  metaRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  metaLabel: {
    fontWeight: '500',
    color: '#6b7280',
    width: 130,
    fontSize: 13,
  },
  metaText: {
    color: '#111827',
    flex: 1,
    fontSize: 13,
  },
  itemsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  activeItemRow: {
    flexDirection: 'row',
    justifyContent: 'between',
    paddingVertical: 4,
  },
  itemText: {
    fontSize: 13,
    color: '#4b5563',
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '500',
    color: '#1f2937',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'between',
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#047857',
  },
  cancelBtn: {
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
  },
  cancelText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
  moroccanNotice: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 32,
  },
  noticeHeading: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E40AF',
    marginBottom: 4,
  },
  noticeBody: {
    fontSize: 12,
    color: '#2563EB',
    lineHeight: 16,
  },
});

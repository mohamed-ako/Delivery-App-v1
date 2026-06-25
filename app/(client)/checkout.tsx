import React, { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

export default function CheckoutScreen() {
    // Override Defaults Hooks initialization
    const [phone, setPhone] = useState("0661985472");
    const [address, setAddress] = useState("Ait Kamra, Block C No. 4");
    const [gpsCoordinates, setGpsCoordinates] = useState({ lat: 35.2443, lng: -3.9312 });

    const triggerGpsFetch = () => {
        // Standard Expo location binding emulation lookup
        setGpsCoordinates({ lat: 35.24451, lng: -3.93189 });
        setAddress("Verified via GPS Pinpoint Precision");
        Alert.alert("GPS Synced", "Accurate coordinates linked to checkout node.");
    };

    return (
        <View style={styles.cardFrame}>
            <Text style={styles.title}>Confirm Your Delivery Parameters</Text>
            <Text style={styles.subtitle}>Modify your contact details for this specific delivery order below:</Text>

            <View style={styles.rowItem}>
                <Text style={styles.label}>CELLULAR CONTACT FOR LIVREUR</Text>
                <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            </View>

            <View style={styles.rowItem}>
                <Text style={styles.label}>MEDINA PATHWAY REMARK / LANDMARK</Text>
                <TextInput style={styles.input} value={address} onChangeText={setAddress} />
            </View>

            <TouchableOpacity style={styles.gpsBtn} onPress={triggerGpsFetch}>
                <Text style={styles.gpsBtnText}>Set Position via Live Device GPS</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.checkoutSubmitBtn}>
                <Text style={styles.checkoutSubmitBtnText}>Place Isolated Order (Cash on Delivery)</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    cardFrame: { flex: 1, backgroundColor: '#FFFFFF', padding: 24 },
    title: { fontSize: 18, fontWeight: '900', color: '#111E2E', marginBottom: 4 },
    subtitle: { fontSize: 12, color: '#A0AEC0', marginBottom: 24, lineHeight: 16 },
    rowItem: { marginBottom: 16 },
    label: { fontSize: 11, fontWeight: '700', color: '#718096', marginBottom: 6 },
    input: { height: 48, backgroundColor: '#F7FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 14, fontWeight: '700' },
    gpsBtn: { backgroundColor: '#F97316', height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 8, marginBottom: 24 },
    gpsBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
    checkoutSubmitBtn: { backgroundColor: '#111E2E', height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    checkoutSubmitBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' }
});
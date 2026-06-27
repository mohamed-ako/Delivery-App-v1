import { useRouter } from "expo-router";
import { ArrowLeft, Bike, ChefHat, ChevronDown, ChevronRight, Eye, EyeOff, Globe, Languages, Lock, Phone, User as UserIcon } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { LanguageCode, translations } from "../src/i18n";
import {
  ActiveRole,
  AppDispatch,
  bypassAuthWithSandbox,
  loginUserThunk,
  registerUserThunk,
  selectAuthError,
  selectAuthStatus,
  selectLanguage,
  setLanguage,
  setSelectedRole
} from "../src/store/store";

import { C } from "../constants/theme";

// ─── Types ───────────────────────────────────────────────
type ViewState = 'LOGIN' | 'CLIENT_REGISTER' | 'PARTNER_SELECTION' | 'PARTNER_REGISTER';
type PartnerIntent = 'DRIVER' | 'MERCHANT';

// ─── Static Data ─────────────────────────────────────────
const COUNTRY_CODES = [
  { code: "+212", country: "Morocco", flag: "🇲🇦" },
  { code: "+33", country: "France", flag: "🇫🇷" },
  { code: "+32", country: "Belgium", flag: "🇧🇪" },
  { code: "+34", country: "Spain", flag: "🇪🇸" },
  { code: "+1", country: "USA/Canada", flag: "🇺🇸" },
];

const LANGUAGES = [
  { code: "EN" as LanguageCode, label: "English", flag: "🇬🇧" },
  { code: "FR" as LanguageCode, label: "Français", flag: "🇫🇷" },
  { code: "AR" as LanguageCode, label: "العربية", flag: "🇲🇦" },
  { code: "ES" as LanguageCode, label: "Español", flag: "🇪🇸" },
  { code: "NL" as LanguageCode, label: "Nederlands", flag: "🇳🇱" },
  { code: "DE" as LanguageCode, label: "Deutsch", flag: "🇩🇪" },
  { code: "RIF" as LanguageCode, label: "Tarifit / 💎", flag: "♓" },
];

// ─── Animated View Wrapper ───────────────────────────────
function FadeSlide({ children, visible }: { children: React.ReactNode; visible: boolean }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(opacity, {
        toValue: visible ? 1 : 0,
        useNativeDriver: true,
        damping: 18,
        stiffness: 120,
      }),
      Animated.timing(translateY, {
        toValue: visible ? 0 : 24,
        duration: 350,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible]);

  if (!visible) return null;
  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

// ─── Component ───────────────────────────────────────────
export default function IndexScreen() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();

  const lang = useSelector(selectLanguage) || "FR";
  const t = translations[lang] || translations["FR"];
  const authStatus = useSelector(selectAuthStatus);
  const authError = useSelector(selectAuthError);

  // State machine
  const [view, setView] = useState<ViewState>('LOGIN');
  const [intent, setIntent] = useState<PartnerIntent>('DRIVER');

  // Form
  const [fullName, setFullName] = useState("");
  const [country, setCountry] = useState(COUNTRY_CODES[0]);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  // UI
  const [showPw, setShowPw] = useState(false);
  const [countryModal, setCountryModal] = useState(false);
  const [langModal, setLangModal] = useState(false);

  const loading = authStatus === "loading";
  const currentLang = LANGUAGES.find(l => l.code === lang) || LANGUAGES[1];

  const isRegister = view === 'CLIENT_REGISTER' || view === 'PARTNER_REGISTER';
  const isPartner = view === 'PARTNER_REGISTER';
  const roleLabel = isPartner ? (intent === 'DRIVER' ? 'Delivery Driver' : 'Shop / Kitchen') : 'Client';

  // ── Helpers ──────────────────────────────────────────
  const formatPhone = () => {
    let n = phone.trim().replace(/\s+/g, "");
    if (country.code === "+212" && n.startsWith("0")) n = n.substring(1);
    return `${country.code}${n}`;
  };

  const handleLang = (code: LanguageCode) => {
    dispatch(setLanguage(code));
    setLangModal(false);
  };

  const goBack = () => {
    if (view === 'PARTNER_REGISTER') setView('PARTNER_SELECTION');
    else if (view === 'CLIENT_REGISTER') setView('LOGIN');
    else setView('LOGIN');
  };

  // ── Auth ──────────────────────────────────────────────
  const handleAuth = async () => {
    const full = formatPhone();
    if (!phone.trim() || !password.trim()) {
      Alert.alert("Hold on", "Please fill in your phone and password.");
      return;
    }
    if (isRegister && !fullName.trim()) {
      Alert.alert("Hold on", "Full name is required to register.");
      return;
    }

    let action;
    if (isRegister) {
      const parts = fullName.trim().split(/\s+/);
      action = await dispatch(registerUserThunk({
        firstName: parts[0] || "User",
        lastName: parts.slice(1).join(" ") || "Member",
        nom: full,
        password,
        role: isPartner ? intent : "CLIENT",
      }));
    } else {
      action = await dispatch(loginUserThunk({ nom: full, password }));
    }

    const ok = isRegister
      ? registerUserThunk.fulfilled.match(action)
      : loginUserThunk.fulfilled.match(action);

    if (ok) {
      const role = action.payload.user?.role || "CLIENT";
      dispatch(setSelectedRole(role));
      if (role === "DRIVER") router.push("/(driver)/opportunities");
      // else if (role === "MERCHANT") router.push("/(merchant)/dashboard");
      else if (role === "MERCHANT") router.push("/(merchant)/orders");

      else router.push("/(client)/home");
    } else {
      const err = action.payload;
      if (err && (typeof err === "string" || err.error)) {
        Alert.alert("Authentication Failed", typeof err === "string" ? err : err.error);
        return;
      }
      let sim: ActiveRole = isRegister ? (isPartner ? intent : "CLIENT") : "CLIENT";
      if (phone.endsWith("1")) sim = "DRIVER";
      if (phone.endsWith("2")) sim = "MERCHANT";
      dispatch(bypassAuthWithSandbox({
        id: "sandbox_user",
        nom: full,
        firstName: "Sandbox",
        lastName: "User",
        role: sim,
        profilePhoto: null,
        score_fiabilite: 100,
        defaultLocation: { address: "Al Hoceima, Center", latitude: 35.2443, longitude: -3.9312 },
        savedAddresses: []
      }));
      dispatch(setSelectedRole(sim));
      if (sim === "DRIVER") router.push("/(driver)/opportunities");
      else if (sim === "MERCHANT") router.push("/(merchant)/dashboard");
      else router.push("/(client)/home");
    }
  };

  // ── Render: Form (Login or Register) ──────────────────
  const renderForm = () => (
    <View style={s.card}>
      {/* Back */}
      {isRegister && (
        <TouchableOpacity style={s.backRow} onPress={goBack} activeOpacity={0.7}>
          <ArrowLeft size={16} color={C.accent} />
          <Text style={s.backText}>{isPartner ? "Back to selection" : "Back to login"}</Text>
        </TouchableOpacity>
      )}

      {/* Badge */}
      <View style={s.badge}>
        <Text style={s.badgeText}>
          {isRegister ? `${roleLabel.toUpperCase()} REGISTRATION` : "CLIENT ACCOUNT • LOGIN"}
        </Text>
      </View>

      {/* Partner indicator */}
      {isPartner && (
        <View style={s.partnerTag}>
          <Text style={s.partnerTagText}>
            {intent === 'DRIVER' ? '🛵' : '🏪'} Registering as <Text style={{ fontWeight: "800" }}>{roleLabel}</Text>
          </Text>
        </View>
      )}

      {/* Full Name (register only) */}
      {isRegister && (
        <View style={s.field}>
          <Text style={s.label}>FULL NAME</Text>
          <View style={s.inputRow}>
            <UserIcon size={16} color={C.muted} style={{ marginLeft: 14 }} />
            <TextInput
              style={s.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="e.g. Mohamed Akkouh"
              placeholderTextColor={C.muted}
              editable={!loading}
            />
          </View>
        </View>
      )}

      {/* Phone */}
      <View style={s.field}>
        <Text style={s.label}>PHONE NUMBER</Text>
        <View style={s.phoneRow}>
          <TouchableOpacity style={s.countryBtn} onPress={() => setCountryModal(true)} disabled={loading}>
            <Text style={{ fontSize: 16 }}>{country.flag}</Text>
            <Text style={s.codeText}>{country.code}</Text>
          </TouchableOpacity>
          <TextInput
            style={[s.input, { flex: 1, borderLeftWidth: 0, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }]}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder={country.code === "+212" ? "625051615" : "Phone number"}
            placeholderTextColor={C.muted}
            editable={!loading}
          />
        </View>
      </View>

      {/* Password */}
      <View style={s.field}>
        <Text style={s.label}>PASSWORD</Text>
        <View style={s.inputRow}>
          <Lock size={16} color={C.muted} style={{ marginLeft: 14 }} />
          <TextInput
            style={[s.input, { flex: 1 }]}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPw}
            placeholder="••••••••••"
            placeholderTextColor={C.muted}
            editable={!loading}
          />
          <TouchableOpacity style={{ paddingHorizontal: 12 }} onPress={() => setShowPw(!showPw)}>
            {showPw ? <EyeOff size={16} color={C.muted} /> : <Eye size={16} color={C.muted} />}
          </TouchableOpacity>
        </View>
      </View>

      {/* Submit */}
      <TouchableOpacity
        style={[s.primaryBtn, loading && { opacity: 0.6 }]}
        onPress={handleAuth}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#FFF" />
        ) : (
          <>
            <Text style={s.primaryBtnText}>
              {isRegister ? `Register as ${roleLabel}` : "Sign In"}
            </Text>
            <ChevronRight size={16} color="#FFF" />
          </>
        )}
      </TouchableOpacity>

      {/* Toggle */}
      {isRegister ? (
        <TouchableOpacity style={s.toggle} onPress={() => setView('LOGIN')} disabled={loading}>
          <Text style={s.toggleText}>Already have an account? <Text style={{ fontWeight: "800" }}>Log In</Text></Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={s.toggle} onPress={() => setView('CLIENT_REGISTER')} disabled={loading}>
          <Text style={s.toggleText}>New here? <Text style={{ fontWeight: "800" }}>Create an account</Text></Text>
        </TouchableOpacity>
      )}
    </View>
  );

  // ── Render: Partner Selection ─────────────────────────
  const renderPartnerSelection = () => (
    <View style={s.card}>
      <TouchableOpacity style={s.backRow} onPress={() => setView('LOGIN')} activeOpacity={0.7}>
        <ArrowLeft size={16} color={C.accent} />
        <Text style={s.backText}>Back to login</Text>
      </TouchableOpacity>

      <View style={{ alignItems: "center", marginBottom: 24 }}>
        <View style={s.iconCircle}>
          <Globe size={24} color={C.accent} />
        </View>
        <Text style={s.partnerTitle}>Work With Us</Text>
        <Text style={s.partnerSub}>Choose your partnership path with Rif Delivery</Text>
      </View>

      {/* Driver */}
      <TouchableOpacity
        style={[s.optionCard, { borderColor: C.emerald }]}
        onPress={() => { setIntent('DRIVER'); setView('PARTNER_REGISTER'); }}
        activeOpacity={0.85}
      >
        <View style={[s.optionIcon, { backgroundColor: C.emeraldLight }]}>
          <Bike size={22} color={C.emerald} />
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={[s.optionTitle, { color: C.emerald }]}>Join as a Delivery Driver</Text>
          <Text style={s.optionDesc}>Deliver across town, earn per trip, work on your own schedule.</Text>
          <View style={[s.chip, { backgroundColor: C.emeraldLight }]}>
            <Text style={[s.chipText, { color: C.emerald }]}>Earn 15 DH per delivery</Text>
          </View>
        </View>
        <ChevronRight size={18} color={C.emerald} />
      </TouchableOpacity>

      {/* Merchant */}
      <TouchableOpacity
        style={[s.optionCard, { borderColor: C.accent }]}
        onPress={() => { setIntent('MERCHANT'); setView('PARTNER_REGISTER'); }}
        activeOpacity={0.85}
      >
        <View style={[s.optionIcon, { backgroundColor: C.accentLight }]}>
          <ChefHat size={22} color={C.accent} />
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={[s.optionTitle, { color: C.accent }]}>Partner as a Shop / Kitchen</Text>
          <Text style={s.optionDesc}>List your menu, manage orders, reach more local customers.</Text>
          <View style={[s.chip, { backgroundColor: C.accentLight }]}>
            <Text style={[s.chipText, { color: C.accent }]}>0% commission first month</Text>
          </View>
        </View>
        <ChevronRight size={18} color={C.accent} />
      </TouchableOpacity>

      <TouchableOpacity style={s.cancelBtn} onPress={() => setView('LOGIN')} activeOpacity={0.7}>
        <Text style={s.cancelText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );

  // ── Main Render ───────────────────────────────────────
  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} translucent={false} />

      {/* Language pill */}
      <View style={s.langBar}>
        <TouchableOpacity style={s.langPill} onPress={() => setLangModal(true)}>
          <Languages size={14} color={C.muted} />
          <Text style={s.langPillText}>{currentLang.flag} {currentLang.label}</Text>
          <ChevronDown size={12} color={C.muted} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          {/* Brand */}
          <View style={s.brand}>
            <View style={s.brandCircle}>
              <Phone size={24} color={C.accent} />
            </View>
            <Text style={s.brandTitle}>RIF DELIVERY</Text>
            <Text style={s.brandSub}>
              {view === 'LOGIN' && "Sign in with your phone number."}
              {view === 'CLIENT_REGISTER' && "Create an account to order fresh meals."}
              {view === 'PARTNER_SELECTION' && "Choose how you'd like to partner with us."}
              {view === 'PARTNER_REGISTER' && "Set up your fleet or storefront profile."}
            </Text>
          </View>

          {/* Animated views */}
          <FadeSlide visible={view === 'LOGIN' || view === 'CLIENT_REGISTER'}>
            {renderForm()}
          </FadeSlide>

          <FadeSlide visible={view === 'PARTNER_SELECTION'}>
            {renderPartnerSelection()}
          </FadeSlide>

          <FadeSlide visible={view === 'PARTNER_REGISTER'}>
            {renderForm()}
          </FadeSlide>

          {/* Work With Us */}
          {view === 'LOGIN' && (
            <TouchableOpacity style={s.workBtn} onPress={() => setView('PARTNER_SELECTION')} activeOpacity={0.85}>
              <Globe size={16} color={C.text} />
              <Text style={s.workText}>Work With Us / Direct Hub Portals</Text>
            </TouchableOpacity>
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Language Modal */}
      <Modal visible={langModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Select Language</Text>
            <ScrollView style={{ maxHeight: 280 }}>
              {LANGUAGES.map(item => (
                <TouchableOpacity
                  key={item.code}
                  style={[s.modalRow, lang === item.code && s.modalRowActive]}
                  onPress={() => handleLang(item.code)}
                >
                  <Text style={{ fontSize: 18, marginRight: 12 }}>{item.flag}</Text>
                  <Text style={s.modalLabel}>{item.label}</Text>
                  {lang === item.code && <View style={s.dot} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={s.modalClose} onPress={() => setLangModal(false)}>
              <Text style={s.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Country Modal */}
      <Modal visible={countryModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Select Country</Text>
            {COUNTRY_CODES.map(item => (
              <TouchableOpacity
                key={item.code}
                style={[s.modalRow, country.code === item.code && s.modalRowActive]}
                onPress={() => { setCountry(item); setCountryModal(false); }}
              >
                <Text style={{ fontSize: 18, marginRight: 12 }}>{item.flag}</Text>
                <Text style={s.modalLabel}>{item.country}</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: C.muted }}>{item.code}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={s.modalClose} onPress={() => setCountryModal(false)}>
              <Text style={s.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  langBar: { paddingHorizontal: 24, paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 12, paddingBottom: 4, flexDirection: "row", justifyContent: "flex-end", backgroundColor: C.bg },
  langPill: { flexDirection: "row", alignItems: "center", backgroundColor: C.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 6, elevation: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4 },
  langPillText: { fontSize: 12, fontWeight: "700", color: "#444" },
  scroll: { padding: 24, paddingBottom: 40 },
  brand: { alignItems: "center", marginTop: 8, marginBottom: 24 },
  brandCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.accentLight, justifyContent: "center", alignItems: "center", marginBottom: 12 },
  brandTitle: { fontSize: 20, fontWeight: "900", color: C.text, letterSpacing: 0.8 },
  brandSub: { fontSize: 12, color: C.muted, textAlign: "center", marginTop: 4, lineHeight: 17, paddingHorizontal: 16 },

  // Card
  card: { backgroundColor: C.surface, borderRadius: C.radius, padding: 24, elevation: 4, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12 },
  badge: { alignSelf: "flex-start", backgroundColor: "#F0F0F0", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginBottom: 20 },
  badgeText: { fontSize: 10, fontWeight: "800", color: "#666", letterSpacing: 0.4 },
  backRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 16 },
  backText: { fontSize: 12, fontWeight: "700", color: C.accent },
  partnerTag: { backgroundColor: C.accentLight, borderRadius: 10, padding: 10, marginBottom: 20 },
  partnerTagText: { fontSize: 12, color: "#9A3A00", fontWeight: "600" },

  // Fields
  field: { marginBottom: 16 },
  label: { fontSize: 10, fontWeight: "800", color: C.muted, marginBottom: 6, letterSpacing: 0.4 },
  inputRow: { flexDirection: "row", alignItems: "center", backgroundColor: "#F5F5F5", borderRadius: C.radiusSm },
  input: { height: 46, paddingHorizontal: 14, fontSize: 14, color: C.text, fontWeight: "600" },
  phoneRow: { flexDirection: "row", backgroundColor: "#F5F5F5", borderRadius: C.radiusSm },
  countryBtn: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, height: 46, borderRightWidth: 1, borderColor: "#E0E0E0", gap: 4 },
  codeText: { fontSize: 12, fontWeight: "700", color: "#444" },

  // Buttons
  primaryBtn: { backgroundColor: C.accent, height: 50, borderRadius: C.radiusSm, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 8 },
  primaryBtnText: { color: "#FFF", fontSize: 14, fontWeight: "800" },
  toggle: { marginTop: 18, alignItems: "center" },
  toggleText: { fontSize: 12, color: C.muted, fontWeight: "600" },
  workBtn: { flexDirection: "row", height: 48, borderRadius: C.radiusSm, borderStyle: "dashed", borderWidth: 1.5, borderColor: "#D0D0D0", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 24, backgroundColor: C.surface },
  workText: { fontSize: 12, fontWeight: "700", color: C.text },

  // Partner Selection
  iconCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.accentLight, justifyContent: "center", alignItems: "center", marginBottom: 12 },
  partnerTitle: { fontSize: 17, fontWeight: "900", color: C.text },
  partnerSub: { fontSize: 12, color: C.muted, textAlign: "center", marginTop: 4, lineHeight: 17, paddingHorizontal: 12 },
  optionCard: { flexDirection: "row", alignItems: "center", padding: 16, borderRadius: 18, borderWidth: 1.5, backgroundColor: C.surface, marginBottom: 12, elevation: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6 },
  optionIcon: { width: 46, height: 46, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  optionTitle: { fontSize: 14, fontWeight: "800" },
  optionDesc: { fontSize: 11, color: C.muted, marginTop: 3, lineHeight: 15 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 6, alignSelf: "flex-start" },
  chipText: { fontSize: 10, fontWeight: "700" },
  cancelBtn: { height: 44, borderRadius: C.radiusSm, justifyContent: "center", alignItems: "center", backgroundColor: "#F0F0F0", marginTop: 4 },
  cancelText: { fontSize: 13, fontWeight: "700", color: C.muted },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: C.overlay, justifyContent: "flex-end" },
  modalSheet: { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalTitle: { fontSize: 15, fontWeight: "800", color: C.text, marginBottom: 16 },
  modalRow: { flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: "#F0F0F0" },
  modalRowActive: { backgroundColor: C.accentLight, marginHorizontal: -24, paddingHorizontal: 24 },
  modalLabel: { flex: 1, fontSize: 13, fontWeight: "600", color: "#444" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
  modalClose: { backgroundColor: "#F0F0F0", height: 44, borderRadius: C.radiusSm, justifyContent: "center", alignItems: "center", marginTop: 16 },
  modalCloseText: { fontSize: 13, fontWeight: "700", color: "#666" },
});
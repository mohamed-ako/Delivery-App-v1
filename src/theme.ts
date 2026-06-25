/**
 * Global Color Theme Variables
 * src/theme.ts
 *
 * Centralized theme system matching Moroccan Deliveries and clean modern architecture.
 */

export const THEME = {
  colors: {
    primary: "#059669",      // Emerald Green
    primaryLight: "#10B981", // Light Emerald
    primaryDark: "#047857",  // Dark Emerald
    secondary: "#EA580C",    // Moroccan Orange
    secondaryLight: "#F97316",
    background: "#F9FAFB",   // Off-White
    surface: "#FFFFFF",      // Pure White
    textPrimary: "#111827",  // Dark Slate / Charcoal
    textSecondary: "#4B5563",// Medium Slate
    textLight: "#9CA3AF",    // Light Gray
    border: "#E5E7EB",       // Cool Gray Border
    error: "#DC2626",        // Red Accent
    alertBg: "#FEF2F2",
    successBg: "#ECFDF5",
    warningBg: "#FFFBEB",
    warning: "#F59E0B",
    info: "#3B82F6",
    infoBg: "#EFF6FF",
    gold: "#D97706"
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    huge: 32,
  },
  borderRadius: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
  typography: {
    fontSans: "Space Grotesk",
    fontDisplay: "Outfit",
    fontMono: "JetBrains Mono"
  },
  shadows: {
    light: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
    medium: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
    bold: "0px 4px 0px 0px rgba(0,0,0,1)", // Neo-brutalist / bold style card shadow
    heavy: "0px 8px 0px 0px rgba(0,0,0,1)",
    softBold: "0px 2px 0px 0px rgba(0,0,0,1)"
  }
} as const;

export default THEME;

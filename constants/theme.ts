/**
 * constants/theme.ts
 * Global Design System Tokens
 * Premium, sophisticated palette for Rif Delivery
 */

export const C = {
  // Backgrounds
  bg: "#FAFAFA",
  surface: "#FFFFFF",
  surfaceAlt: "#F5F5F5",

  // Text
  text: "#0C0C0C",
  textSecondary: "#444444",
  muted: "#8A8A8A",
  mutedLight: "#B0B0B0",

  // Accent (Primary - Coral/Amber)
  accent: "#E85D04",
  accentLight: "#FFF1E6",
  accentDark: "#C04A00",

  // Emerald (Success/Driver)
  emerald: "#059669",
  emeraldLight: "#ECFDF5",
  emeraldDark: "#047857",

  // Amber (Warning/Pending)
  amber: "#D97706",
  amberLight: "#FFFBEB",

  // Red (Error/Cancel)
  red: "#DC2626",
  redLight: "#FEE2E2",

  // Blue (Info/Chat)
  blue: "#2563EB",
  blueLight: "#EFF6FF",

  // Purple (Preparing)
  purple: "#7C3AED",
  purpleLight: "#F5F3FF",

  // Utility
  overlay: "rgba(12,12,12,0.35)",
  border: "#E8E8E8",
  borderLight: "#F0F0F0",

  // Radius
  radius: 24,
  radiusMd: 18,
  radiusSm: 14,
  radiusXs: 10,

  // Shadows
  shadowSm: {
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  } as const,
  shadowMd: {
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  } as const,
  shadowLg: {
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  } as const,
};

export const FONT = {
  xs: 10,
  sm: 12,
  base: 14,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 22,
  weight: {
    regular: "500" as const,
    semibold: "600" as const,
    bold: "700" as const,
    extrabold: "800" as const,
    black: "900" as const,
  },
};
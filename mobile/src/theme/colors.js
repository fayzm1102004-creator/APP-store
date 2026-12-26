/**
 * Centralized Design Tokens for Egy Shop Mobile UI (Light & Dark Mode).
 * 100% Synchronized with Web Design System (admin-web/src/index.css).
 *
 * Core Brand Colors:
 * - Primary (Deep Forest Green): #113932 (Dark Mode: #2E8B78)
 * - Background (Warm Ivory):     #F6F4EF (Dark Mode: #181A18)
 * - Accent (Matte Terracotta):   #D95D39 (Dark Mode: #E36F4B)
 * - Dark / Ink (Deep Charcoal):  #181A18 (Dark Mode Surface: #212523)
 * - Soft Surface (Calm Sage):    #DCE7E3 (Dark Mode Inputs: #2A302D)
 */

export const lightColors = {
  // Brand & Action Palette
  primary: '#113932',           // Deep Forest Green: icons, prices, active state
  primaryCta: '#113932',        // Deep Forest Green: primary CTA buttons
  primaryHover: '#0C2924',      // Darker Forest Green for active/pressed states
  primarySoft: '#DCE7E3',       // Calm Sage tint for search, image backgrounds, selected filters
  primaryBorder: '#B6CEC6',     // Soft sage border for active chips & banners

  // Secondary & Dark Contrast
  secondary: '#181A18',         // Deep Charcoal: Typography, contrast, dark headers
  secondaryHover: '#0F110F',    // Darker charcoal on press
  secondaryLight: '#212523',    // Elevated charcoal surface
  secondaryBorder: '#2E3532',   // Border on dark surfaces

  // High-Conversion CTA & Terracotta Accents
  accent: '#D95D39',            // Matte Terracotta: Buy Now, curated badges, banner CTAs
  accentHover: '#BF4B29',       // Darker terracotta on press
  accentSoft: '#FBEAE4',        // Pale terracotta tint for discount badges
  accentBorder: '#F3C9BA',      // Soft terracotta border
  accentText: '#A83E1E',        // WCAG AA compliant terracotta for text on light backgrounds (>= 5.6:1)
  accentContrast: '#FFFFFF',    // Crisp white text on terracotta buttons
  gold: '#D99B26',              // Muted Gold for rating stars & warnings
  goldHover: '#B8801A',
  goldSoft: '#FDF5E6',
  goldBorder: '#F2DDA8',
  goldText: '#8A5F0F',

  // Surfaces & Backgrounds
  screenBg: '#F6F4EF',          // Warm Ivory canvas background
  cardBg: '#FFFFFF',            // Pure White card surface
  elevatedBg: '#FFFFFF',        // Bottom nav, bottom sheets, floating action dock
  promoBg: '#113932',           // Deep Forest Green for promotional banners
  promoBorder: '#113932',       // Promo banner border
  softSurface: '#DCE7E3',       // Calm Sage for search bar, product image frames & filters
  subtleBorder: '#E4E1D8',      // Soft border for floating cards & active tabs
  brandBg: '#F6F4EF',           // Alias for screenBg
  brandCard: '#FFFFFF',         // Alias for cardBg

  // Neutral & Dividers
  neutral: '#DCE7E3',           // Calm Sage secondary surface / chips
  neutralDark: '#C4D6D0',       // Medium sage-gray for scrollbars/dividers
  neutralText: '#525855',       // Olive Gray for secondary text
  border: '#E4E1D8',            // Soft Beige-Gray 1px hairline border

  // Typography
  textPrimary: '#181A18',       // Deep Charcoal for titles, product names, prices
  textSecondary: '#525855',     // Olive Gray for descriptions, store names, ratings
  textMuted: '#858C88',         // Soft Gray for placeholders & struck-through old prices
  textDark: '#181A18',          // Alias for primary dark text
  text: '#181A18',              // Alias for primary text
  textName: '#181A18',          // Product card titles
  oldPrice: '#858C88',          // Struck-through previous price

  // Semantic Badges & Statuses
  discount: '#D95D39',          // Matte Terracotta: Discount text/badge
  discountSoft: '#FBEAE4',      // Pale Terracotta: Discount badge background
  star: '#D99B26',              // Muted Gold: Product rating stars
  newBadge: '#1F7A5A',          // Muted Forest Success Green: Verified / In-stock
  newBadgeSoft: '#E6F4EE',      // Soft green tint for badges
  success: '#1F7A5A',           // Verified store / In stock / Order placed
  successSoft: '#E6F4EE',       // Soft green pill background
  warning: '#D99B26',           // Muted Gold warning / rating
  warningSoft: '#FDF5E6',       // Warm gold pill background
  danger: '#C43E3E',            // Muted Brick Red: Out of stock / Alert / Error
  error: '#C43E3E',             // Alias for danger/error
  dangerSoft: '#FDECEC',        // Soft red pill background
  info: '#2B6C86',              // Calm Petrol Blue: Info / Express shipping
  infoSoft: '#E8F3F7',          // Soft petrol pill background

  // UI States & Helpers
  white: '#FFFFFF',
  black: '#181A18',
  onPrimary: '#FFFFFF',
  inputBg: '#FFFFFF',
  shadow: '#181A18',
  placeholderBg: '#DCE7E3',
  skeletonBg: '#DCE7E3',
  favoriteButtonBg: 'rgba(255, 255, 255, 0.95)',
  counterOverlayBg: 'rgba(24, 26, 24, 0.75)',
  disabledBg: '#E4E1D8',
  disabledText: '#858C88',

  // Semantic Icon & Category Tints (Light Mode)
  blue: '#2563EB',
  blueSoft: '#EFF6FF',
  rose: '#E11D48',
  roseSoft: '#FFF1F2',
  amber: '#D97706',
  amberSoft: '#FEF3C7',
  purple: '#7C3AED',
  purpleSoft: '#F3E8FF',
  orange: '#EA580C',
  orangeSoft: '#FFF7ED',
};

export const darkColors = {
  // Brand & Action Palette (Forest-Charcoal Dark Mode)
  primary: '#48A996',           // Primary for prominent prices, active icons & verification marks
  primaryCta: '#236B5C',        // Primary CTA button fill (clear contrast with #F6F4EF text)
  primaryHover: '#2B806E',      // Primary CTA hover/pressed state
  primarySoft: '#1B2D29',       // Active tab fill, "in stock" pills & icon circles
  primaryBorder: '#2E3A36',

  // Secondary & Dark Contrast
  secondary: '#113932',
  secondaryHover: '#0C2924',
  secondaryLight: '#1A1F1D',
  secondaryBorder: '#2A332F',

  // High-Conversion CTA & Night Terracotta Accents
  accent: '#E56B47',            // Night Terracotta: Buy Now, discount badges & highlight links
  accentHover: '#ED7E5D',
  accentSoft: '#321F1A',        // Soft dark terracotta fill for discount & smart search pills
  accentBorder: '#4A2E26',
  accentText: '#F28C6E',        // High-contrast warm terracotta text on dark surfaces
  accentContrast: '#F6F4EF',
  gold: '#EAB348',              // Rating stars & warnings
  goldHover: '#D99B26',
  goldSoft: 'rgba(234, 179, 72, 0.16)',
  goldBorder: 'rgba(234, 179, 72, 0.36)',
  goldText: '#F4C96B',

  // Surfaces & Backgrounds (Forest-Charcoal 3-tier elevation hierarchy)
  screenBg: '#111413',          // Canvas background for all screens & status bar
  cardBg: '#1A1F1D',            // Surface for all cards
  elevatedBg: '#202724',        // Floating Bottom Nav, Bottom Sheets & Floating Action Dock
  promoBg: '#113932',           // Brand Deep for promotional banners & live chat cards
  promoBorder: '#1F544A',       // Brand Deep banner border
  softSurface: '#232C29',       // Subtle fill replacing sage #DCE7E3 (product frames, chips, search)
  subtleBorder: '#2E3A36',      // Subtle border for floating product cards & active segmented tab
  brandBg: '#111413',
  brandCard: '#1A1F1D',

  // Neutral & Dividers (Dark Mode)
  neutral: '#232C29',
  neutralDark: '#2E3A36',
  neutralText: '#A6B0AC',
  border: '#2A332F',            // 1px hairline border for cards, buttons & dividers

  // Typography (Dark Mode)
  textPrimary: '#F6F4EF',       // Primary titles & values
  textSecondary: '#A6B0AC',     // Secondary details & merchant names
  textMuted: '#6E7874',         // Placeholders & struck-through old prices
  textDark: '#F6F4EF',
  text: '#F6F4EF',
  textName: '#F6F4EF',
  oldPrice: '#6E7874',

  // Semantic Badges & Statuses (Dark Mode)
  discount: '#E56B47',
  discountSoft: '#321F1A',
  star: '#EAB348',
  newBadge: '#48A996',
  newBadgeSoft: '#1B2D29',
  success: '#48A996',
  successSoft: '#1B2D29',
  warning: '#EAB348',
  warningSoft: 'rgba(234, 179, 72, 0.16)',
  danger: '#F06565',
  error: '#F06565',
  dangerSoft: 'rgba(240, 101, 101, 0.18)',
  info: '#56A8C7',
  infoSoft: 'rgba(86, 168, 199, 0.18)',

  // UI States & Helpers (Dark Mode)
  white: '#F6F4EF',
  black: '#111413',
  onPrimary: '#F6F4EF',
  inputBg: '#141918',           // Auth & form inputs dark surface
  shadow: '#000000',
  placeholderBg: '#232C29',
  skeletonBg: '#232C29',
  favoriteButtonBg: 'rgba(26, 31, 29, 0.92)',
  counterOverlayBg: 'rgba(17, 20, 19, 0.85)',
  disabledBg: '#232C29',
  disabledText: '#6E7874',

  // Semantic Icon & Category Tints (Dark Mode)
  blue: '#60A5FA',
  blueSoft: 'rgba(59, 130, 246, 0.18)',
  rose: '#FB7185',
  roseSoft: 'rgba(244, 63, 94, 0.18)',
  amber: '#FBBF24',
  amberSoft: 'rgba(245, 158, 11, 0.18)',
  purple: '#A78BFA',
  purpleSoft: 'rgba(139, 92, 246, 0.18)',
  orange: '#FB923C',
  orangeSoft: 'rgba(249, 115, 22, 0.18)',
};

import { StyleSheet } from 'react-native';

export function getThemeColors(scheme) {
  return scheme === 'dark' ? darkColors : lightColors;
}

// Mutable active palette object so both dynamic components and createThemedStyles
// always read the active Light or Dark Mode tokens.
export const colors = { ...lightColors };

let activeThemeName = 'light';
const paletteListeners = new Set();

export function getActiveThemeName() {
  return activeThemeName;
}

// Light-palette hex literals (pastel tints, Tailwind-style semantic colors) mapped to their
// Dark Mode equivalents. Used by screens that still carry literal hex values.
const RED_TINT = 'rgba(240, 101, 101, 0.18)';
const GREEN_TINT = 'rgba(52, 179, 138, 0.18)';
const BLUE_TINT = 'rgba(96, 165, 250, 0.18)';
const AMBER_TINT = 'rgba(229, 174, 62, 0.18)';
const PURPLE_TINT = 'rgba(167, 139, 250, 0.18)';
const DARK_HEX_MAP = {
  // tinted backgrounds
  '#FEE2E2': RED_TINT, '#FEF2F2': RED_TINT, '#FFF5F5': RED_TINT, '#FFE4E6': RED_TINT, '#FFF1F2': RED_TINT,
  '#ECFDF5': GREEN_TINT, '#F0FDF4': GREEN_TINT, '#DCFCE7': GREEN_TINT, '#D1FAE5': GREEN_TINT, '#E6F4EE': GREEN_TINT,
  '#EFF6FF': BLUE_TINT, '#DBEAFE': BLUE_TINT, '#E8F3F7': BLUE_TINT,
  '#FEF3C7': AMBER_TINT, '#FFFBF7': AMBER_TINT, '#FFEDD5': AMBER_TINT, '#FFF7ED': AMBER_TINT, '#FDF5E6': AMBER_TINT,
  '#FAF5FF': PURPLE_TINT, '#F3E8FF': PURPLE_TINT,
  '#DCE7E3': 'rgba(52, 160, 138, 0.18)',
  // neutral surfaces & borders
  '#F1F5F9': '#252C29', '#F8FAFC': '#252C29', '#F6F4EF': '#121514', '#E2E8F0': '#2E3834', '#E4E1D8': '#2E3834',
  '#CBD5E1': '#343E3A',
  // tinted borders
  '#BBF7D0': 'rgba(52, 179, 138, 0.38)', '#A7F3D0': 'rgba(52, 179, 138, 0.38)',
  '#FECACA': 'rgba(240, 101, 101, 0.38)', '#FCA5A5': 'rgba(240, 101, 101, 0.38)',
  '#FDE68A': 'rgba(229, 174, 62, 0.38)', '#F2DDA8': 'rgba(229, 174, 62, 0.38)',
  '#BFDBFE': 'rgba(96, 165, 250, 0.38)',
  '#FDF2F8': 'rgba(236, 72, 153, 0.18)', '#EEF2FF': 'rgba(99, 102, 241, 0.18)', '#F0FDFA': 'rgba(20, 184, 166, 0.18)',
  '#FBCFE8': 'rgba(236, 72, 153, 0.38)', '#FECDD3': 'rgba(244, 63, 94, 0.38)', '#FED7AA': 'rgba(249, 115, 22, 0.38)',
  '#99F6E4': 'rgba(20, 184, 166, 0.38)', '#C7D2FE': 'rgba(99, 102, 241, 0.38)',
  '#B6CEC6': 'rgba(52, 160, 138, 0.38)', '#F3C9BA': 'rgba(227, 111, 75, 0.38)',
  // semantic text / icon colors
  '#166534': '#34B38A', '#14532D': '#34B38A', '#065F46': '#34B38A', '#047857': '#34B38A',
  '#15803D': '#34B38A', '#16A34A': '#34B38A', '#059669': '#34B38A',
  '#991B1B': '#F06565', '#B91C1C': '#F06565', '#DC2626': '#F06565',
  '#92400E': '#FBBF24', '#9A3412': '#FBBF24', '#C2410C': '#FB923C', '#D97706': '#FBBF24', '#F59E0B': '#FBBF24',
  '#1E40AF': '#60A5FA', '#1D4ED8': '#60A5FA', '#2563EB': '#60A5FA', '#0284C7': '#56A8C7', '#0369A1': '#56A8C7',
  '#9333EA': '#A78BFA', '#7C3AED': '#A78BFA', '#E11D48': '#FB7185',
  '#475569': '#B0B9B5', '#64748B': '#B0B9B5', '#94A3B8': '#818B87',
};

export function themeHex(hex) {
  if (activeThemeName !== 'dark' || typeof hex !== 'string') return hex;
  return DARK_HEX_MAP[hex.toUpperCase()] || hex;
}

export function onThemePaletteChange(listener) {
  paletteListeners.add(listener);
  return () => paletteListeners.delete(listener);
}

export function applyThemePalette(scheme) {
  const next = scheme === 'dark' ? 'dark' : 'light';
  if (activeThemeName === next) return;
  activeThemeName = next;
  Object.assign(colors, next === 'dark' ? darkColors : lightColors);
  paletteListeners.forEach((fn) => {
    try {
      fn(next, colors);
    } catch {
      // Ignore listener errors
    }
  });
}

/**
 * Drop-in replacement for StyleSheet.create(...) that automatically rebuilds
 * and caches styles per Light/Dark Mode whenever the active theme switches.
 */
export function createThemedStyles(factory) {
  let cachedTheme = null;
  let cachedSheet = null;

  const ensureSheet = () => {
    if (cachedTheme !== activeThemeName || !cachedSheet) {
      cachedTheme = activeThemeName;
      cachedSheet = StyleSheet.create(factory(colors, activeThemeName === 'dark'));
    }
    return cachedSheet;
  };

  return new Proxy(
    {},
    {
      get(_target, prop) {
        return ensureSheet()[prop];
      },
      ownKeys() {
        return Reflect.ownKeys(ensureSheet());
      },
      getOwnPropertyDescriptor(_target, prop) {
        return Object.getOwnPropertyDescriptor(ensureSheet(), prop);
      },
    }
  );
}

export default colors;

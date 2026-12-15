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
  primary: '#113932',           // Deep Forest Green: Add to Cart, logo, banner, active icon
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
  cardBg: '#FFFFFF',            // Pure White card, header, and bottom tab surface
  promoBg: '#113932',           // Deep Forest Green for promotional banners
  softSurface: '#DCE7E3',       // Calm Sage for search bar, product image frames & filters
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
  shadow: '#181A18',
  placeholderBg: '#DCE7E3',
  skeletonBg: '#DCE7E3',
  favoriteButtonBg: 'rgba(255, 255, 255, 0.95)',
  counterOverlayBg: 'rgba(24, 26, 24, 0.75)',
  disabledBg: '#E4E1D8',
  disabledText: '#858C88',
};

export const darkColors = {
  // Brand & Action Palette (Dark Mode)
  primary: '#2E8B78',           // Calm Emerald: Brighter green for clear contrast on dark surfaces
  primaryHover: '#247262',      // Darker emerald on press
  primarySoft: '#113932',       // Deep Forest Green for featured promo cards & active pills
  primaryBorder: '#235A4E',     // Subtle green border on dark cards

  // Secondary & Dark Contrast
  secondary: '#113932',
  secondaryHover: '#0C2924',
  secondaryLight: '#212523',
  secondaryBorder: '#2E3532',

  // High-Conversion CTA & Terracotta Accents (Dark Mode)
  accent: '#E36F4B',            // Warm Terracotta: Buy Now & featured badges
  accentHover: '#EC8260',
  accentSoft: 'rgba(227, 111, 75, 0.16)',
  accentBorder: 'rgba(227, 111, 75, 0.35)',
  accentText: '#F08A6B',
  accentContrast: '#FFFFFF',
  gold: '#E5AE3E',
  goldHover: '#D99B26',
  goldSoft: 'rgba(217, 155, 38, 0.18)',
  goldBorder: 'rgba(217, 155, 38, 0.35)',
  goldText: '#F2C56D',

  // Surfaces & Backgrounds (Dark Mode)
  screenBg: '#181A18',          // Deep Charcoal canvas
  cardBg: '#212523',            // Elevated Charcoal for cards & bottom navigation bar
  promoBg: '#113932',           // Deep Forest Green for promo banners & featured cards
  softSurface: '#2A302D',       // Charcoal Gray for search bar, inputs & inactive chips
  brandBg: '#181A18',
  brandCard: '#212523',

  // Neutral & Dividers (Dark Mode)
  neutral: '#2A302D',
  neutralDark: '#363E3A',
  neutralText: '#A3ABA7',
  border: '#2E3532',            // Green-tinted charcoal border

  // Typography (Dark Mode)
  textPrimary: '#F6F4EF',       // Warm Ivory for titles & prices
  textSecondary: '#A3ABA7',     // Light Sage Gray for details & merchant names
  textMuted: '#858C88',         // Muted gray for placeholders & old prices
  textDark: '#F6F4EF',
  text: '#F6F4EF',
  textName: '#F6F4EF',
  oldPrice: '#858C88',

  // Semantic Badges & Statuses (Dark Mode)
  discount: '#E36F4B',
  discountSoft: 'rgba(227, 111, 75, 0.16)',
  star: '#E5AE3E',
  newBadge: '#2A9D74',
  newBadgeSoft: 'rgba(31, 122, 90, 0.2)',
  success: '#2A9D74',
  successSoft: 'rgba(31, 122, 90, 0.2)',
  warning: '#E5AE3E',
  warningSoft: 'rgba(217, 155, 38, 0.2)',
  danger: '#E05A5A',
  error: '#E05A5A',
  dangerSoft: 'rgba(196, 62, 62, 0.2)',
  info: '#4696B5',
  infoSoft: 'rgba(43, 108, 134, 0.2)',

  // UI States & Helpers (Dark Mode)
  white: '#FFFFFF',
  black: '#181A18',
  shadow: '#000000',
  placeholderBg: '#2A302D',
  skeletonBg: '#2A302D',
  favoriteButtonBg: 'rgba(33, 37, 35, 0.92)',
  counterOverlayBg: 'rgba(24, 26, 24, 0.85)',
  disabledBg: '#2A302D',
  disabledText: '#858C88',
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

import { onThemePaletteChange } from '../../theme/colors';

/**
 * Official Egy Shop Brand Palette for Mobile Authentication UI.
 * Synchronized with Egy Shop Light & Dark Mode design identity.
 */
export const LIGHT_AUTH_PALETTE = {
  crimson: '#113932',           // Primary Deep Forest Green (key name kept for compatibility)
  deepCrimson: '#0C2924',       // Darker Forest Green hover/pressed
  crimsonDarkLip: '#071A17',    // Deepest Forest Green 3D lip
  crimsonSoft: '#DCE7E3',       // Soft Sage tint
  crimsonBorder: '#B6CEC6',     // Soft Sage border
  gold: '#D95D39',              // Matte Terracotta Accent
  goldSoft: '#FBEAE4',          // Pale Terracotta tint
  goldBorder: '#F3C9BA',        // Soft Terracotta border
  goldText: '#A83E1E',          // WCAG AA compliant Terracotta text
  darkSlate: '#181A18',         // Deep Charcoal canvas / ink
  charcoalSurface: '#212523',   // Elevated Charcoal surface
  warmOffWhite: '#F6F4EF',      // Warm Ivory canvas
  softNeutral: '#DCE7E3',       // Calm Sage input / soft surface
  border: '#E4E1D8',            // Soft Beige-Gray border
  white: '#FFFFFF',
  textMuted: '#525855',         // Olive Gray secondary text
  success: '#1F7A5A',           // Muted Forest Success Green
  successSoft: '#E6F4EE',
  successBorder: '#B7DFCE',
  danger: '#C43E3E',            // Muted Brick Red
  dangerSoft: '#FDECEC',
  warning: '#D99B26',           // Muted Gold rating/warning
  info: '#2B6C86',              // Calm Petrol Blue
};

export const DARK_AUTH_PALETTE = {
  crimson: '#2E8B78',           // Calm Emerald Primary on Dark
  deepCrimson: '#247262',
  crimsonDarkLip: '#113932',
  crimsonSoft: '#113932',
  crimsonBorder: '#235A4E',
  gold: '#E36F4B',              // Warm Terracotta Accent on Dark
  goldSoft: 'rgba(227, 111, 75, 0.16)',
  goldBorder: 'rgba(227, 111, 75, 0.35)',
  goldText: '#F08A6B',
  darkSlate: '#181A18',
  charcoalSurface: '#212523',
  warmOffWhite: '#212523',      // Elevated Charcoal card surface in Dark Mode
  softNeutral: '#2A302D',       // Dark input background
  border: '#2E3532',
  white: '#F6F4EF',
  textMuted: '#A3ABA7',
  success: '#2A9D74',
  successSoft: 'rgba(31, 122, 90, 0.2)',
  successBorder: '#235A4E',
  danger: '#E05A5A',
  dangerSoft: 'rgba(196, 62, 62, 0.2)',
  warning: '#E5AE3E',
  info: '#4696B5',
};

export const AUTH_PALETTE = { ...LIGHT_AUTH_PALETTE };

onThemePaletteChange((scheme) => {
  Object.assign(AUTH_PALETTE, scheme === 'dark' ? DARK_AUTH_PALETTE : LIGHT_AUTH_PALETTE);
});

export default AUTH_PALETTE;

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
  darkSlate: '#181A18',         // Deep Charcoal hero / shadow ink
  charcoalSurface: '#212523',   // Elevated Charcoal surface
  warmOffWhite: '#F6F4EF',      // Warm Ivory canvas
  cardBg: '#FFFFFF',            // Auth card & elevated sheet surface
  inputBg: '#F6F4EF',           // Unfocused input background
  inputBgFocused: '#FFFFFF',    // Focused input background
  textPrimary: '#181A18',       // Primary text on auth cards/inputs
  heroBg: '#181A18',            // Hero header gradient start
  heroText: '#F6F4EF',          // Hero header title text
  softNeutral: '#DCE7E3',       // Calm Sage input / soft surface
  border: '#E4E1D8',            // Soft Beige-Gray border
  white: '#FFFFFF',             // Always crisp white (icons/text on primary buttons)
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
  crimson: '#34A08A',           // Vibrant Emerald Primary on Dark
  deepCrimson: '#2A8875',
  crimsonDarkLip: '#113932',
  crimsonSoft: 'rgba(52, 160, 138, 0.18)',
  crimsonBorder: 'rgba(52, 160, 138, 0.38)',
  gold: '#E36F4B',              // Warm Terracotta Accent on Dark
  goldSoft: 'rgba(227, 111, 75, 0.18)',
  goldBorder: 'rgba(227, 111, 75, 0.38)',
  goldText: '#F49678',
  darkSlate: '#121514',         // Deep Charcoal hero / shadow ink
  charcoalSurface: '#1C211F',   // Elevated Charcoal surface
  warmOffWhite: '#121514',      // Dark canvas background
  cardBg: '#1C211F',            // Elevated Charcoal card surface
  inputBg: '#252C29',           // Dark unfocused input background
  inputBgFocused: '#2D3632',    // Dark focused input background
  textPrimary: '#F4F2ED',       // Warm Ivory readable text on dark cards/inputs
  heroBg: '#0E1110',            // Deepest hero header gradient start
  heroText: '#F4F2ED',          // Hero header title text
  softNeutral: '#2E3834',       // Subtle dark border / neutral surface
  border: '#2E3834',
  white: '#FFFFFF',             // Always crisp white (icons/text on primary buttons)
  textMuted: '#B0B9B5',
  success: '#34B38A',
  successSoft: 'rgba(52, 179, 138, 0.18)',
  successBorder: 'rgba(52, 179, 138, 0.38)',
  danger: '#F06565',
  dangerSoft: 'rgba(240, 101, 101, 0.18)',
  warning: '#E5AE3E',
  info: '#56A8C7',
};

export const AUTH_PALETTE = { ...LIGHT_AUTH_PALETTE };

onThemePaletteChange((scheme) => {
  Object.assign(AUTH_PALETTE, scheme === 'dark' ? DARK_AUTH_PALETTE : LIGHT_AUTH_PALETTE);
});

export default AUTH_PALETTE;

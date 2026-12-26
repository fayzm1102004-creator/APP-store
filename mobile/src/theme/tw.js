import { create } from 'twrnc';
import { getActiveThemeName } from './colors';

/**
 * Centralized twrnc instance synchronized 1:1 with admin-web/src/index.css.
 *
 * Brand Palette:
 * - Primary Deep Egyptian Red: #113932 (replaces legacy orange-500/600)
 * - Secondary Dark Charcoal:   #181A18 (replaces legacy slate-900)
 * - Warm Surface Background:   #F6F4EF (replaces legacy slate-50)
 * - Calm Gold Accent:          #D95D39 (replaces legacy amber-500)
 * - Warm Neutral Borders:      #DCE7E3 / #E4E1D8 (replaces legacy slate-200/300)
 */
const twBase = create({
  theme: {
    extend: {
      colors: {
        // Dark-mode surface tokens (kept in sync with darkColors in theme/colors.js)
        dk: {
          bg: '#121514',
          card: '#1C211F',
          soft: '#252C29',
          border: '#2E3834',
          border2: '#343E3A',
          text: '#F4F2ED',
          text2: '#B0B9B5',
          muted: '#818B87',
        },
        primary: {
          DEFAULT: '#113932',
          hover: '#0C2924',
          soft: '#DCE7E3',
          border: '#B6CEC6',
        },
        secondary: {
          DEFAULT: '#181A18',
          hover: '#212523',
          light: '#2E3532',
          border: '#2E3532',
        },
        'brand-bg': '#F6F4EF',
        'brand-card': '#FFFFFF',
        accent: {
          DEFAULT: '#D95D39',
          hover: '#BF4B29',
          soft: '#FBEAE4',
          border: '#F3C9BA',
          text: '#A83E1E',
        },
        neutral: {
          DEFAULT: '#DCE7E3',
          dark: '#E4E1D8',
          text: '#525855',
        },
        orange: {
          50: '#DCE7E3',
          100: '#DCE7E3',
          200: '#B6CEC6',
          300: '#F099A7',
          400: '#E24863',
          500: '#113932',
          600: '#0C2924',
          700: '#8D0A1F',
          800: '#750A1B',
          900: '#620A17',
          950: '#3B030D',
        },
        amber: {
          50: '#FBEAE4',
          100: '#F6EAD0',
          200: '#F3C9BA',
          300: '#E5B44E',
          400: '#E5B44E',
          500: '#D95D39',
          600: '#BF4B29',
          700: '#A83E1E',
          800: '#714800',
          900: '#5C3A00',
        },
        slate: {
          50: '#F6F4EF',
          100: '#F3F0EC',
          200: '#DCE7E3',
          300: '#E4E1D8',
          400: '#8C929B',
          500: '#525855',
          600: '#454B54',
          700: '#2E3532',
          800: '#252A32',
          900: '#181A18',
          950: '#212523',
        },
      },
    },
  },
});

// ---------------------------------------------------------------------------
// Dark-mode aware class translation.
// Screens keep writing light-palette utility classes (bg-white, border-slate-200,
// text-slate-900, bg-red-50 ...). In Dark Mode these are translated at call time
// to the dark surface tokens so no screen shows a blinding white card.
// ---------------------------------------------------------------------------
const NEUTRALS = new Set(['slate', 'gray', 'zinc', 'stone']);
const HUES = new Set([
  'red', 'rose', 'green', 'emerald', 'teal', 'blue', 'sky', 'indigo', 'purple',
  'violet', 'yellow', 'amber', 'orange', 'pink', 'lime', 'cyan', 'fuchsia',
]);
const TOKEN_RE =
  /^((?:[a-z0-9-]+:)*)(bg|border|border-[tblrxy]|text|divide|placeholder)-([a-z]+)(?:-(\d{2,3}))?(\/\d+)?$/;

function translateToken(token) {
  const m = TOKEN_RE.exec(token);
  if (!m) return token;
  const [, variants, kind, color, shadeStr, opacity = ''] = m;
  const shade = shadeStr ? parseInt(shadeStr, 10) : null;
  const isBorderLike = kind.startsWith('border') || kind === 'divide';
  const keep = (cls) => `${variants}${cls}${opacity}`;

  if (color === 'white' && shade === null) {
    if (kind === 'bg') return keep('bg-dk-card');
    if (isBorderLike) return keep(`${kind}-dk-border`);
    return token; // text-white stays white (used on colored buttons)
  }

  if (NEUTRALS.has(color) && shade !== null) {
    if (kind === 'bg') {
      if (shade <= 50) return keep('bg-dk-bg');
      if (shade === 100) return keep('bg-dk-soft');
      if (shade === 200) return keep('bg-dk-border');
      if (shade <= 600) return keep('bg-dk-border2');
      return token;
    }
    if (isBorderLike) {
      if (shade <= 200) return keep(`${kind}-dk-border`);
      if (shade <= 400) return keep(`${kind}-dk-border2`);
      return token;
    }
    if (kind === 'text') {
      if (shade >= 700) return keep('text-dk-text');
      if (shade >= 500) return keep('text-dk-text2');
      if (shade >= 300) return keep('text-dk-muted');
      return token;
    }
    if (kind === 'placeholder') return keep('placeholder-dk-muted');
    return token;
  }

  if (HUES.has(color) && shade !== null) {
    // twrnc brand overrides: orange === brand green, amber === terracotta.
    const hue = color === 'orange' ? 'amber' : color;
    if (kind === 'bg' && shade <= 200) return `${variants}bg-${hue}-500/15`;
    if (isBorderLike && shade >= 100 && shade <= 300) return `${variants}${kind}-${hue}-500/30`;
    if (kind === 'text' && shade >= 500) return keep(`text-${hue}-300`);
  }
  return token;
}

function translateString(str) {
  if (!str) return str;
  return str.split(/\s+/).map(translateToken).join(' ');
}

function translateArg(arg) {
  if (typeof arg === 'string') return translateString(arg);
  if (Array.isArray(arg)) return arg.map(translateArg);
  if (arg && typeof arg === 'object') {
    const out = {};
    Object.keys(arg).forEach((k) => {
      out[translateString(k)] = arg[k];
    });
    return out;
  }
  return arg;
}

function tw(first, ...rest) {
  const isDark = getActiveThemeName() === 'dark';
  if (first && Array.isArray(first.raw ?? first) && first.raw) {
    // Tagged template: tw`bg-white p-2 ${cond ? 'x' : ''}`
    let str = first[0];
    for (let i = 0; i < rest.length; i += 1) {
      str += `${rest[i] ?? ''}${first[i + 1]}`;
    }
    return twBase.style(isDark ? translateString(str) : str);
  }
  if (!isDark) return twBase.style(first, ...rest);
  return twBase.style(translateArg(first), ...rest.map(translateArg));
}

// Preserve the rest of the twrnc API surface (style, color, prefixMatch, ...).
Object.keys(twBase).forEach((key) => {
  tw[key] = twBase[key];
});
tw.style = (...args) => tw(...args);
tw.color = (cls) => twBase.color(getActiveThemeName() === 'dark' ? translateString(cls) : cls);

export default tw;

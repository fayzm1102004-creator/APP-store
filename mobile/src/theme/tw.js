import { create } from 'twrnc';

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
const tw = create({
  theme: {
    extend: {
      colors: {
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

export default tw;

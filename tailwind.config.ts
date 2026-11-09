/* ═══════════════════════════════════════════════════════
   SIP-KP Tailwind Configuration
   Design tokens from DESIGN.md & PRD §4.2
   ═══════════════════════════════════════════════════════ */
import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Primary — Deep Navy
        primary: {
          DEFAULT: '#1E3A8A',
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
          900: '#1E3A8A',
          950: '#0F274A',
        },
        // Surface tokens
        surface: {
          DEFAULT: '#F8FAFC',
          dim: '#F1F5F9',
          bright: '#F8F9FF',
          container: {
            lowest: '#FFFFFF',
            low: '#EFF4FF',
            DEFAULT: '#E5EEFF',
            high: '#DCE9FF',
            highest: '#D3E4FE',
          },
        },
        // Semantic
        navy: {
          DEFAULT: '#0A192F',
          light: '#0F274A',
          dark: '#071222',
        },
        cobalt: {
          DEFAULT: '#1D4ED8',
          light: '#2563EB',
          dark: '#1E3A8A',
        },
        cyan: {
          DEFAULT: '#0284C7',
          light: '#0EA5E9',
          dark: '#0369A1',
        },
        // Status colors
        sukses: {
          DEFAULT: '#16A34A',
          bg: '#ECFDF5',
          text: '#047857',
        },
        peringatan: {
          DEFAULT: '#F59E0B',
          bg: '#FFFBEB',
          text: '#B45309',
        },
        galat: {
          DEFAULT: '#DC2626',
          bg: '#FEF2F2',
          text: '#B91C1C',
        },
        info: {
          DEFAULT: '#0284C7',
          bg: '#F0F9FF',
          text: '#0369A1',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      fontSize: {
        'headline-xl': ['40px', { lineHeight: '48px', fontWeight: '700', letterSpacing: '-0.02em' }],
        'headline-xl-mobile': ['30px', { lineHeight: '38px', fontWeight: '700', letterSpacing: '-0.015em' }],
        'headline-lg': ['32px', { lineHeight: '40px', fontWeight: '600', letterSpacing: '-0.015em' }],
        'headline-lg-mobile': ['24px', { lineHeight: '32px', fontWeight: '600', letterSpacing: '-0.01em' }],
        'headline-md': ['24px', { lineHeight: '32px', fontWeight: '600', letterSpacing: '-0.01em' }],
        'headline-sm': ['20px', { lineHeight: '28px', fontWeight: '600', letterSpacing: '-0.005em' }],
        'body-lg': ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'body-sm': ['12px', { lineHeight: '18px', fontWeight: '400', letterSpacing: '0.01em' }],
        'label-lg': ['14px', { lineHeight: '20px', fontWeight: '600', letterSpacing: '0.005em' }],
        'label-md': ['12px', { lineHeight: '16px', fontWeight: '600', letterSpacing: '0.02em' }],
        'label-sm': ['11px', { lineHeight: '14px', fontWeight: '500', letterSpacing: '0.03em' }],
      },
      borderRadius: {
        sm: '0.25rem',
        DEFAULT: '0.5rem',
        md: '0.75rem',
        lg: '1rem',
        xl: '1.5rem',
        full: '9999px',
      },
      spacing: {
        gutter: '1.5rem',
        'gutter-mobile': '1rem',
        margin: '2rem',
        'margin-mobile': '1rem',
      },
      boxShadow: {
        'level-1': '0 1px 3px 0 rgba(10, 25, 47, 0.05)',
        'level-2': '0 4px 12px -2px rgba(10, 25, 47, 0.08), 0 2px 6px -1px rgba(10, 25, 47, 0.04)',
        'level-3': '0 20px 25px -5px rgba(10, 25, 47, 0.14), 0 8px 10px -6px rgba(10, 25, 47, 0.06)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;


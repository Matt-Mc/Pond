/** @type {import('tailwindcss').Config} */
const pondColor = (name) => `rgb(var(--pond-${name})/<alpha-value>)`;
const pondNames = [
  'header', 'on-header', 'action', 'action-hover', 'on-accent', 'focus',
  'danger', 'danger-light', 'overlay', 'info', 'info-light', 'success', 'success-light',
  'warning', 'warning-light', 'page', 'surface', 'text', 'subtext', 'accent', 'accent-hover',
  'warm', 'sand', 'page-soft', 'surface-muted', 'text-soft', 'subtext-light',
  'accent-light', 'accent-subtle', 'warm-light', 'warm-subtle',
  'sand-light', 'sand-subtle', 'border', 'border-light',
];

module.exports = {
  darkMode: process.env.DARK_MODE || 'class',
  content: ['./*.{html,js,jsx,ts,tsx}', './src/**/*.{html,js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  important: 'html',
  theme: {
    extend: {
      colors: {
        pond: Object.fromEntries(pondNames.map((n) => [n, pondColor(n)])),
      },
      fontFamily: {
        heading: ['var(--font-manrope)', 'system-ui', 'sans-serif'],
        body: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        inter: ['var(--font-inter)'],
        manrope: ['var(--font-manrope)'],
      },
      fontSize: { '2xs': '10px', '3xl': '1.875rem', '4xl': '2.5rem', '5xl': '3rem' },
      boxShadow: {
        'soft-xs': '0 1px 3px rgb(var(--pond-shadow) / 0.04)',
        'soft-sm': '0 2px 6px rgb(var(--pond-shadow) / 0.06)',
        soft: '0 4px 12px rgb(var(--pond-shadow) / 0.08)',
        'soft-md': '0 6px 16px rgb(var(--pond-shadow) / 0.10)',
        'soft-lg': '0 10px 24px rgb(var(--pond-shadow) / 0.12)',
        'soft-xl': '0 16px 32px rgb(var(--pond-shadow) / 0.14)',
        'inner-soft': 'inset 0 1px 3px rgb(var(--pond-shadow) / 0.05)',
      },
      transitionDuration: { gentle: '350ms' },
      transitionTimingFunction: { calm: 'cubic-bezier(0.4, 0.0, 0.2, 1)', gentle: 'cubic-bezier(0.32, 0.72, 0, 1)' },
      animation: { 'pulse-gentle': 'pulse-gentle 3s cubic-bezier(0.4, 0, 0.6, 1) infinite' },
      keyframes: { 'pulse-gentle': { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.85' } } },
    },
  },
};

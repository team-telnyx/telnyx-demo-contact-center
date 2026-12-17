import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        // ── tx-* design tokens (dark-first) ─────────────────────────
        // Surfaces
        'tx-s0': '#0a0e0c',   // page background
        'tx-s1': '#0f1411',   // first elevation (branding panel, cards)
        'tx-s2': '#161d19',   // second elevation (form card on top of s1)
        'tx-s3': '#1e2622',   // input background
        'tx-s4': '#262f2b',   // deeper input/textarea
        // Brand / semantic
        'tx-green': '#00C08B',
        'tx-green-light': '#00E3AA',
        'tx-citron': '#D4FF4F',
        'tx-red': '#FF5470',
        // Text
        'tx-tp': '#e8f0eb',   // primary text
        'tx-ts': '#9ba8a0',   // secondary text
        'tx-tt': '#6b7872',   // tertiary text
        'tx-ti': '#ffffff',   // text on inverse/green backgrounds
        // Borders
        'tx-bdefault': '#1e2622',
        'tx-bsubtle': '#161d19',
        // ── Legacy palette (kept for backward compatibility) ────────
        'telnyx-green': '#00a37a',
        'telnyx-green-light': '#00e3aa',
        'telnyx-green-vibrant': '#00E896',
        'telnyx-black': '#000000',
      },
      borderRadius: {
        btn: '12px',
        card: '16px',
      },
      boxShadow: {
        'tx-sm': '0 1px 2px rgba(0,0,0,0.2)',
        'tx-md': '0 2px 8px rgba(0,0,0,0.3)',
        'tx-glow': '0 0 20px rgba(0,192,139,0.3)',
      },
    },
  },
  plugins: [],
};

export default config;

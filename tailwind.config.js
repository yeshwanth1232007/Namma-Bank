/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        nova: {
          navy: '#060D1A',
          midnight: '#0B1426',
          charcoal: '#111B2E',
          surface: '#162238',
          border: '#1F2F4A',
          emerald: '#10B981',
          teal: '#14B8A6',
          cyan: '#06B6D4',
        },
      },
      boxShadow: {
        glow: '0 0 30px -8px rgba(16, 185, 129, 0.25)',
        card: '0 4px 24px -4px rgba(2, 8, 23, 0.12)',
      },
    },
  },
  plugins: [],
};

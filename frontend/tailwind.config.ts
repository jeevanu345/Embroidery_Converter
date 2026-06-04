/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: '#0a0a0a',
        surface: '#111111',
        elevated: '#1a1a1a',
        'border-subtle': '#2a2a2a',
        accent: {
          DEFAULT: '#f59e0b',
          light: '#fbbf24',
          dark: '#d97706',
        },
        danger: '#ef4444',
        success: '#22c55e',
        warning: '#f59e0b',
        muted: '#6b7280',
      },
      fontFamily: {
        display: ['Syne', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        body: ['Geist', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

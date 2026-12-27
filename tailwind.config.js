/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          950: '#0b0e17',
          900: '#111625',
          850: '#161c2f',
          800: '#1d253d',
          700: '#273252',
        },
        brand: {
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
        },
        mint: {
          400: '#34d399',
          500: '#10b981',
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"Cascadia Code"', 'Consolas', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 28px rgba(99, 102, 241, 0.28)',
        'glow-green': '0 0 24px rgba(16, 185, 129, 0.3)',
      },
    },
  },
  plugins: [],
};

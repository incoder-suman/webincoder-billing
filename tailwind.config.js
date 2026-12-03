/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EEF9FC', 100: '#D6F0F8', 200: '#ADE1F1', 300: '#7BCDE6', 400: '#3FB3D6',
          500: '#0F97C0', 600: '#0C7FA2', 700: '#0A6683', 800: '#0A5068', 900: '#0B3F52',
        },
        ink: { DEFAULT: '#0F172A', soft: '#334155', muted: '#64748B', faint: '#94A3B8' },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'Segoe UI', 'sans-serif'],
        invoice: ['WIRoboto', 'Roboto', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.04), 0 1px 3px rgba(15,23,42,0.06)',
        lift: '0 10px 30px -12px rgba(15,23,42,0.18)',
        sheet: '0 20px 50px -20px rgba(15,23,42,0.25), 0 2px 6px rgba(15,23,42,0.06)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'pop-in': { from: { opacity: 0, transform: 'translateY(6px) scale(.98)' }, to: { opacity: 1, transform: 'none' } },
        'slide-in': { from: { opacity: 0, transform: 'translateX(16px)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: {
        'fade-in': 'fade-in .15s ease-out',
        'pop-in': 'pop-in .18s ease-out',
        'slide-in': 'slide-in .2s ease-out',
      },
    },
  },
  plugins: [],
};

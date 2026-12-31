/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta neón/cyberpunk de CARD MATCH
        surface: {
          DEFAULT: '#0D1B2A',
          light: '#1B2838',
          lighter: '#253545',
        },
        neon: {
          red: '#FF1744',
          blue: '#2979FF',
          green: '#00E676',
          yellow: '#FFEA00',
          purple: '#7C4DFF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        display: ['Orbitron', 'Inter', 'sans-serif'],
      },
      animation: {
        'glow-pulse': 'glow-pulse 2s ease-in-out infinite',
        'slide-up': 'slide-up 0.3s ease-out',
        'fade-in': 'fade-in 0.2s ease-out',
      },
      keyframes: {
        'glow-pulse': {
          '0%, 100%': { boxShadow: '0 0 5px rgba(124, 77, 255, 0.3)' },
          '50%': { boxShadow: '0 0 20px rgba(124, 77, 255, 0.6)' },
        },
        'slide-up': {
          from: { transform: 'translateY(10px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};

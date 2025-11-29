/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        pond: {
          page: '#FDFCF8', // Warm paper background
          surface: '#FFFFFF', // Clean white for cards
          text: '#2C3E50', // Deep charcoal for readability
          subtext: '#5D6D7E', // Softer grey for secondary text
          accent: '#3A6B58', // Deep Sage/Forest Green (Primary Action)
          'accent-hover': '#2C5243',
          warm: '#D48C70', // Terracotta (Secondary/Heart)
          sand: '#E8E6E1', // Borders/Dividers
        },
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
      fontFamily: {
        serif: ['Merriweather_400Regular', 'serif'],
        'serif-bold': ['Merriweather_700Bold', 'serif'],
        sans: ['Inter_400Regular', 'sans-serif'],
        'sans-semibold': ['Inter_600SemiBold', 'sans-serif'],
        'sans-bold': ['Inter_700Bold', 'sans-serif'],
      }
    },
  },
  plugins: [],
}


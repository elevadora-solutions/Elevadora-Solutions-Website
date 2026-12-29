/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#050505',
        panel: '#0B0B0B',
        signal: '#00E600',
      },
      fontFamily: {
        sans: ['Inter', 'Manrope', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

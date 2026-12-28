/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0b0d10',
        surface: '#12151b',
        panel: '#171b23',
        border: '#252b36',
        accent: '#e11d48',
        'accent-hover': '#f43f5e',
        win: '#22c55e',
        loss: '#ef4444',
      },
    },
  },
  plugins: [],
};

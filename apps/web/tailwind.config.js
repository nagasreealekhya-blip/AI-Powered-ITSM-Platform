/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#2563eb',
          dark: '#0f172a',
          gray: '#64748b',
        },
        slate: {
          900: '#0f172a',
        },
      },
    },
    plugins: [],
  }
}
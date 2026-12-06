/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        forest: {
          50: "#effaf3",
          100: "#d8f3e1",
          200: "#b4e6c7",
          300: "#82d3a5",
          400: "#4db87e",
          500: "#289c61",
          600: "#1a7d4c",
          700: "#15643e",
          800: "#125033",
          900: "#0f412b",
          950: "#072418",
        },
        saffron: {
          50: "#fff7ed",
          100: "#ffedd5",
          500: "#f97316",
          600: "#ea580c",
        },
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Devanagari", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

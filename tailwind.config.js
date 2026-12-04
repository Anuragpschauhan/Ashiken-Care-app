/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: "#2F6B5E", soft: "#EAF2EA", tint: "#F5FAF8" } },
    },
  },
  plugins: [],
};

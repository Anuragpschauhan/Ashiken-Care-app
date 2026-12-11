/** @type {import('tailwindcss').Config} */
// Brand values come from the Ashiken brand schematic (assets/ashiken schematic apr 222026 (1).pdf).
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Ashiken teal. DEFAULT is a slightly deeper shade of the logo teal so white
        // text on buttons and teal text on white stay readable (WCAG AA, 4.9:1).
        brand: { DEFAULT: "#0E7C89", logo: "#149CAC", soft: "#E3F3F5", tint: "#F2FAFB" },
        // Ashiken orange, from the logo. Decorative only; never use it for text on white.
        // "deep" is for large orange headings on white (3.4:1, fine for large bold text).
        accent: { DEFAULT: "#F8A424", soft: "#FEF3E2", deep: "#C97700", ink: "#9A5B00" },
        // Light-grey rounded panels, as used for the cards in the schematic.
        panel: { DEFAULT: "#F0F0F0", dark: "#E6E6E6" },
      },
      fontFamily: {
        // The schematic sets all text in Helvetica Neue (with Inter in places).
        sans: ['"Helvetica Neue"', "Helvetica", "Inter", "Roboto", "Arial", "system-ui", "sans-serif"],
        // Headings: Philosopher, a free font with the same flared, humanist feel as the
        // "Ashiken" lettering in the logo. Swap in the real brand font here if you get it.
        display: ["Philosopher", '"Helvetica Neue"', "Helvetica", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};

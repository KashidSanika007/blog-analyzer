/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ["Playfair Display", "serif"],
        mono: ["DM Mono", "monospace"],
        sans: ["DM Sans", "sans-serif"],
      },
      colors: {
        ink: "#1a1410",
        paper: "#f5f0e8",
        cream: "#ede8dc",
        amber: "#c8832a",
        rust: "#9c3d1e",
        sage: "#4a6741",
        mist: "#8a9ba8",
      },
    },
  },
  plugins: [],
};
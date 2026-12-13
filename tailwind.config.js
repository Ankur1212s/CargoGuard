/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        canvas: {
          DEFAULT: "#f7f7f4",
          soft: "#fafaf7",
        },
        surface: {
          card: "#ffffff",
          strong: "#e6e5e0",
        },
        hairline: {
          DEFAULT: "#e6e5e0",
          soft: "#efeee8",
          strong: "#cfcdc4",
        },
        ink: {
          DEFAULT: "#26251e",
          body: "#5a5852",
          muted: "#6b685e",
        },
        brand: {
          orange: "#f54e00",
          cta: "#d04200",
        },
      },
    },
  },
  plugins: [],
};

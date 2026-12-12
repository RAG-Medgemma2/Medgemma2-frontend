import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-ibm-plex-thai)",
          "var(--font-plus-jakarta)",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },
      colors: {
        clinical: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          200: "#99f6e4",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e",
          800: "#115e59",
          900: "#134e4a",
        },
        surface: {
          canvas: "#f7f8f7",
          panel: "#ffffff",
          subtle: "#f1f4f3",
        },
      },
    },
  },
  plugins: [typography],
};

export default config;

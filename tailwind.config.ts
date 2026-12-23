import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // warna brand per klien
      colors: {
        brand: { DEFAULT: "#0d9488", dark: "#0f766e", 50: "#f0fdfa", 100: "#ccfbf1" },
      },
    },
  },
  plugins: [],
};

export default config;

import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: '#0d1f0f',
        surface: '#142b16',
        border: '#1e3d21',
        accent: '#5a8a3c',
        accentLight: '#8fb876',
        profit: '#6db33f',
        loss: '#c0392b',
        textPrimary: '#f0f4f0',
        textMuted: '#7a9e7e',
        card: '#142b16',
        highlight: '#8fb876',
      },
    },
  },
  plugins: [],
};

export default config;

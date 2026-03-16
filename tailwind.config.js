/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Syne'", "sans-serif"],
        mono: ["'DM Mono'", "monospace"],
        body: ["'Outfit'", "sans-serif"],
      },
      colors: {
        bg: "#080b10",
        surface: "#0f1420",
        border: "#1e2535",
        accent: "#00e5ff",
        "accent-dim": "#00b8cc",
        muted: "#4a5568",
        text: "#e2e8f0",
        "text-dim": "#718096",
        danger: "#ff4d6d",
        success: "#00d68f",
        warn: "#ffd166",
      },
    },
  },
  plugins: [],
};


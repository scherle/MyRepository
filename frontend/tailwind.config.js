/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ["./src/**/*.{js,jsx,ts,tsx}", "./public/index.html"],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      fontFamily: {
        heading: ["Outfit", "sans-serif"],
        body: ["Manrope", "sans-serif"],
        mono: ["'Space Mono'", "monospace"],
      },
      colors: {
        bg: {
          DEFAULT: "#050505",
          secondary: "#0A0A0E",
        },
        brand: {
          primary: "#FF107A",
          primaryHover: "#FF338F",
          secondary: "#00F0FF",
          secondaryHover: "#33F3FF",
          accent: "#7928CA",
          success: "#39FF14",
          error: "#FF3B30",
        },
        border: "hsl(0 0% 100% / 0.1)",
        input: "hsl(0 0% 100% / 0.1)",
        ring: "#00F0FF",
        background: "#050505",
        foreground: "#FFFFFF",
        primary: {
          DEFAULT: "#FF107A",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#00F0FF",
          foreground: "#050505",
        },
        destructive: {
          DEFAULT: "#FF3B30",
          foreground: "#FFFFFF",
        },
        muted: {
          DEFAULT: "#0A0A0E",
          foreground: "#A1A1AA",
        },
        accent: {
          DEFAULT: "#7928CA",
          foreground: "#FFFFFF",
        },
        popover: {
          DEFAULT: "#0A0A0E",
          foreground: "#FFFFFF",
        },
        card: {
          DEFAULT: "#0A0A0E",
          foreground: "#FFFFFF",
        },
      },
      borderRadius: {
        lg: "1rem",
        md: "0.75rem",
        sm: "0.5rem",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in-up": {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        pulseGlow: {
          "0%, 100%": { boxShadow: "0 0 15px rgba(255,16,122,0.4)" },
          "50%": { boxShadow: "0 0 30px rgba(255,16,122,0.9)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in-up": "fade-in-up 0.5s ease-out both",
        "pulse-glow": "pulseGlow 2.5s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

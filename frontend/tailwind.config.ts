import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    container: {
      center: true,
      padding: "1.5rem"
    },
    extend: {
      colors: {
        border: "hsl(260 20% 16%)",
        input: "hsl(260 20% 16%)",
        ring: "hsl(270 95% 70%)",
        background: "hsl(260 30% 5%)",
        foreground: "hsl(270 20% 96%)",
        primary: {
          DEFAULT: "hsl(270 95% 70%)",
          foreground: "hsl(260 40% 6%)"
        },
        secondary: {
          DEFAULT: "hsl(260 18% 16%)",
          foreground: "hsl(270 20% 96%)"
        },
        muted: {
          DEFAULT: "hsl(260 18% 12%)",
          foreground: "hsl(260 15% 65%)"
        },
        accent: {
          DEFAULT: "hsl(35 95% 60%)",
          foreground: "hsl(260 40% 6%)"
        },
        destructive: {
          DEFAULT: "hsl(0 84% 60%)",
          foreground: "hsl(210 40% 98%)"
        },
        card: "hsla(260, 28%, 8%, 0.72)",
        cardForeground: "hsl(270 20% 96%)"
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(168, 85, 247, 0.08), 0 12px 50px rgba(10, 6, 20, 0.5)",
        inset: "inset 0 1px 0 rgba(255,255,255,0.05)",
        "glow-violet": "0 0 30px rgba(168, 85, 247, 0.15), 0 0 60px rgba(168, 85, 247, 0.05)",
        "glow-amber": "0 0 30px rgba(245, 158, 11, 0.12), 0 0 60px rgba(245, 158, 11, 0.04)",
        "neon": "0 0 5px rgba(168, 85, 247, 0.4), 0 0 20px rgba(168, 85, 247, 0.1)"
      },
      borderRadius: {
        xl: "1.25rem",
        "2xl": "1.5rem"
      },
      fontFamily: {
        sans: ["var(--font-space-grotesk)", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "monospace"]
      },
      backgroundImage: {
        shell: "radial-gradient(circle at top left, rgba(168, 85, 247, 0.16), transparent 32%), radial-gradient(circle at top right, rgba(245, 158, 11, 0.10), transparent 28%), linear-gradient(180deg, rgba(10, 6, 20, 0.92), rgba(6, 4, 14, 0.98))"
      },
      keyframes: {
        pulseGlow: {
          "0%, 100%": { opacity: "0.55", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.04)" }
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" }
        },
        aurora: {
          "0%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
          "100%": { backgroundPosition: "0% 50%" }
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" }
        },
        borderRotate: {
          "0%": { "--border-angle": "0deg" },
          "100%": { "--border-angle": "360deg" }
        },
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        }
      },
      animation: {
        pulseGlow: "pulseGlow 2.8s ease-in-out infinite",
        shimmer: "shimmer 3s ease-in-out infinite",
        aurora: "aurora 8s ease-in-out infinite",
        float: "float 4s ease-in-out infinite",
        "fade-in": "fadeIn 0.5s ease-out"
      }
    }
  },
  plugins: []
};

export default config;

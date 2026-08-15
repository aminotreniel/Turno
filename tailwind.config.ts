import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // rgb channels + <alpha-value> so opacity modifiers work (text-paper/70, etc.)
        paper: "rgb(var(--paper-rgb) / <alpha-value>)",
        surface: "rgb(var(--surface-rgb) / <alpha-value>)",
        ink: "rgb(var(--ink-rgb) / <alpha-value>)",
        muted: "rgb(var(--muted-rgb) / <alpha-value>)",
        line: "rgb(var(--line-rgb) / <alpha-value>)",
        moss: "rgb(var(--moss-rgb) / <alpha-value>)",
        "moss-hi": "rgb(var(--moss-hi-rgb) / <alpha-value>)",
        zest: "rgb(var(--zest-rgb) / <alpha-value>)",
        danger: "rgb(var(--danger-rgb) / <alpha-value>)",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        // editorial display scale
        mega: ["clamp(3.5rem, 14vw, 11rem)", { lineHeight: "0.82", letterSpacing: "-0.045em" }],
        display: ["clamp(2.5rem, 7vw, 5rem)", { lineHeight: "0.9", letterSpacing: "-0.035em" }],
        title: ["clamp(1.75rem, 3.5vw, 2.75rem)", { lineHeight: "1.02", letterSpacing: "-0.02em" }],
        eyebrow: ["0.6875rem", { lineHeight: "1", letterSpacing: "0.16em" }],
      },
      borderRadius: {
        xs: "3px",
        sm: "5px",
        DEFAULT: "8px",
        lg: "14px",
      },
      spacing: {
        gutter: "clamp(1.25rem, 5vw, 4rem)",
      },
      transitionTimingFunction: {
        turno: "cubic-bezier(0.2, 0.7, 0.2, 1)",
      },
    },
  },
  plugins: [],
};

export default config;

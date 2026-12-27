import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: "hsl(var(--card))",
        "card-foreground": "hsl(var(--card-foreground))",
        muted: "hsl(var(--muted))",
        "muted-foreground": "hsl(var(--muted-foreground))",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        primary: "hsl(var(--primary))",
        "primary-foreground": "hsl(var(--primary-foreground))",
        accent: "hsl(var(--accent))",
        ink: "hsl(var(--ink))",
        "ink-foreground": "hsl(var(--ink-foreground))",
      },
      borderRadius: { lg: "0.875rem", md: "0.625rem", sm: "0.4375rem" },
      fontFamily: {
        sans: ['"Avenir Next"', "Inter", "ui-sans-serif", "system-ui", "-apple-system", '"Segoe UI"', "sans-serif"],
        mono: ["ui-monospace", '"SF Mono"', '"Cascadia Code"', "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(10 12 20 / 0.05), 0 8px 24px -12px rgb(10 12 20 / 0.14)",
        lift: "0 2px 4px rgb(10 12 20 / 0.06), 0 20px 44px -16px rgb(10 12 20 / 0.28)",
        signal: "0 0 0 1px hsl(var(--primary) / 0.35), 0 10px 34px -10px hsl(var(--primary) / 0.55)",
      },
    },
  },
  plugins: [],
};
export default config;

import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// As cores do Tailwind apontam para as variáveis do Modus. Assim as telas
// antigas (shadcn), que ficam dentro da casca nova até serem trocadas, usam a
// mesma paleta, inclusive no tema escuro. O color-mix mantém funcionando a
// transparência do Tailwind (ex.: bg-primary/90).
const modus = (token: string) =>
  `color-mix(in srgb, var(--modus-wc-color-${token}) calc(<alpha-value> * 100%), transparent)`;

export default {
  darkMode: ["selector", '[data-theme="modus-modern-dark"]'],
  content: ["./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: modus("base-page"),
        foreground: modus("base-content"),
        card: { DEFAULT: modus("base-page"), foreground: modus("base-content") },
        popover: { DEFAULT: modus("base-page"), foreground: modus("base-content") },
        primary: { DEFAULT: modus("primary"), foreground: modus("primary-content") },
        secondary: { DEFAULT: modus("base-100"), foreground: modus("base-content") },
        muted: { DEFAULT: modus("base-100"), foreground: modus("base-content-low-contrast") },
        accent: { DEFAULT: modus("base-100"), foreground: modus("base-content") },
        destructive: { DEFAULT: modus("error"), foreground: modus("error-content") },
        border: modus("base-200"),
        // a base-300 some no tema escuro; esta acompanha o texto nos dois temas
        input: "color-mix(in srgb, var(--modus-wc-color-base-content) 35%, transparent)",
        ring: modus("primary"),
      },
      fontFamily: {
        titulos: ["var(--fonte-titulos)", "sans-serif"],
      },
      borderRadius: {
        lg: "0.5rem",
        md: "calc(0.5rem - 2px)",
        sm: "calc(0.5rem - 4px)",
      },
    },
  },
  plugins: [animate],
} satisfies Config;

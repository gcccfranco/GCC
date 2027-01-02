import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";
import plugin from "tailwindcss/plugin";

const config: Config = {
  darkMode: ["class"],
  // Les variantes `hover:` ne s'appliquent que sur un appareil réellement
  // capable de survol (souris) — évite le « hover collant » sur tactile
  // (téléphone/tablette) où l'état de survol restait figé après un tap.
  future: { hoverOnlyWhenSupported: true },
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      // `min-h-screen` et `h-screen` : la hauteur vraiment visible, pas `100vh`. Dans l'app installée sur iPhone et iPad,
      // `100vh` compte la bande de l'heure (874 px pour 812 visibles) : toute page courte défilait de 62 px, et une page
      // ouverte depuis le bas d'une autre y restait calée, titre sous l'heure (docs/spec-corrections-app-installee.md, D1).
      minHeight: { screen: "100svh" },
      height: { screen: "100svh" },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        brand: "hsl(var(--brand))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        "fond-groupe": "hsl(var(--fond-groupe))",
        "secondary-fond": "hsl(var(--secondary-fond))",
        pose: "hsl(var(--pose))",
        // Panneaux toujours sombres de GCC Louange, quel que soit le thème.
        nuit: {
          DEFAULT: "hsl(var(--nuit) / <alpha-value>)",
          groupe: "hsl(var(--nuit-groupe) / <alpha-value>)",
          texte: "hsl(var(--nuit-texte) / <alpha-value>)",
          doux: "hsl(var(--nuit-doux) / <alpha-value>)",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        chord: "#2563EB",
        section: "#EA580C",
        jianpu: "#B91C1C",
      },
      // Police du système (décision Q8 du 15/09/2026) : SF sur iPhone et Mac,
      // Roboto sur Android, Segoe sur Windows ; PingFang / Noto pour le 中文.
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "system-ui",
          "Segoe UI",
          "Roboto",
          "PingFang SC",
          "Noto Sans CJK SC",
          "sans-serif",
        ],
        mono: ["JetBrains Mono", "Courier New", "monospace"],
      },
      // Échelle de texte de l'interface (hors chants) : six crans, interligne
      // et interlettrage liés à la taille (audit F1). Échelle B (T4a, 2026-11) :
      // plancher de 12 px (`xs`), plus aucune taille arbitraire `text-[Npx]` hors
      // exceptions (champs à 16 px, mode louange, 简谱, PDF, pastilles de ton).
      // Les chants gardent --lyric-size.
      fontSize: {
        xs: ["12px", { lineHeight: "16px", letterSpacing: "0.005em" }],
        sm: ["13px", { lineHeight: "18px" }],
        base: ["15px", { lineHeight: "21px" }],
        lg: ["17px", { lineHeight: "23px", letterSpacing: "-0.01em" }],
        xl: ["22px", { lineHeight: "27px", letterSpacing: "-0.015em" }],
        "2xl": ["30px", { lineHeight: "34px", letterSpacing: "-0.02em" }],
      },
      borderRadius: {
        groupe: "var(--radius-groupe)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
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
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [
    tailwindcssAnimate,
    // Scène (DP-G1) : cotes larges (colonne de lettre de 64 px, nom visible) dès la tablette (768 px) ; les cotes compactes du
    // téléphone (40 px, lettre de 26 px, nom dans la bulle) en dessous, et dans les deux colonnes du mode louange
    // (`data-deux-colonnes`) quand la bande (`data-scene-cadre`, container-type inline-size) fait moins de 600 px (~500 px à
    // 1 024 px). Seuil : en cotes larges la gouttière prend 134 px, un vers long (~450 px) ne tient plus sous ~590 px ;
    // 1 440 px en deux colonnes (~680) reste large. La page du chant (513 px à 1 280 px avec sa barre latérale) n'a pas de
    // colonnes : elle garde les cotes larges. Téléphone couché en deux colonnes qui se suivent (`data-colonnes-suite`) : toujours
    // compactes, la largeur de pose d'une page réduite pouvant dépasser 600 px quand celle de sa mesure ne le fait pas.
    plugin(({ addVariant }) => {
      addVariant("scene-large", [
        "@media (min-width: 768px) { [data-scene-cadre]:not([data-deux-colonnes] *, [data-colonnes-suite] *) & }",
        "@media (min-width: 768px) { @container (min-width: 600px) { [data-scene-cadre]:not([data-colonnes-suite] *) & } }",
      ]);
    }),
  ],
};

export default config;

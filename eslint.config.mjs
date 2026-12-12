import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    // `.claude/**` : skills vendorisés (code tiers, dont des `.cjs` pour
    // lesquels eslint-config-next n'enregistre pas ses plugins) ;
    // `graphify-out/**` : graphe généré ; `.next*/**` : dossiers de build.
    ignores: [".next/**", ".next-coupe/**", ".next-retrait/**", ".next-prod-on/**", ".next-prod-off/**", ".next-nav2/**", "node_modules/**", "public/sw.js", ".claude/**", "graphify-out/**"],
  },
  {
    // Même périmètre que celui où eslint-config-next enregistre ses plugins :
    // ailleurs (ex. un `.cjs`), une règle `react-hooks/*` ferait planter ESLint.
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    // Zéro avertissement depuis le 12/12/2026 (docs/spec-avertissements-react.md) : `npm run lint` échoue au premier
    // (`--max-warnings 0`), et les règles « React Compiler » de react-hooks v7 sont en erreur (réglage
    // d'eslint-config-next). Une exception se pose sur sa ligne, avec sa raison :
    // `// eslint-disable-next-line <règle> -- <raison>`.
    rules: {
      // `const { chordProSource: _, ...entry }` est l'idiome d'exclusion standard
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { varsIgnorePattern: "^_", argsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
];

export default eslintConfig;

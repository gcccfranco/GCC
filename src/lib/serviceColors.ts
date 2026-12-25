// Couleurs des services — alignées sur les pages planning
// (culte, campus, EDD, table, groupes) pour une identité visuelle cohérente.

// Couleurs des pages/onglets de planning — source unique, réutilisée par les
// pages planning et la barre d'onglets (évite les redéclarations `COLOR` en
// dur qui divergeaient). Valeurs gelées (contrainte refonte 2026).
export const PLANNING_COLORS = {
  culte: "#2d5a65",
  table: "#c87941",
  edd: "#3b6d11",
  campus: "#2471a3",
  intergroupe: "#a87b0f",
  interfranco: "#9d3c63",
  paix: "#6b4a8e",
  fidelite: "#a03030",
  bonte: "#8b4a2e",
  // Programmes de scène (lot 3 bis, 14/09/2026) : ajout validé par Timothée,
  // les neuf valeurs ci-dessus restent gelées.
  scene: "#3f51a3",
} as const;

export const CATEGORY_COLORS: Record<string, string> = {
  "Culte Francophone": "#2d5a65",
  "Intergroupe": "#a87b0f",
  "Interfranco": "#9d3c63",
  "Campus": "#2471a3",
  "Groupe Paix": "#6b4a8e",
  "Groupe Fidélité": "#a03030",
  "Groupe Bonté": "#8b4a2e",
  "中班": "#3b6d11",
  "大班": "#3b6d11",
  "高班": "#3b6d11",
  // Setlists de fête (docs/spec-chants-fetes.md, CF26) : ajout validé par Timothée (décision 47),
  // choisi sur la planche commune des couleurs ; les dix valeurs ci-dessus restent gelées.
  "Noël": "#17633f",
  "Pâques": "#7c3aed",
  // Groupes Amour et Joie (docs/spec-organigrammes-groupes.md, OG36, décision 47) : ajout validé par
  // Timothée, choisi sur la planche commune des couleurs ; les dix valeurs gelées ne changent pas.
  "Groupe Amour": "#a21caf",
  "Groupe Joie": "#0f766e",
};

/** Couleur d'une catégorie de setlist. */
export function categoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? "#64748b";
}

/** Libellé court d'une catégorie de setlist/service pour l'affichage (pastilles,
 *  sélecteurs, notifications). Seul « Culte Francophone » est raccourci ; les
 *  autres catégories (Interfranco, groupes, classes EDD…) s'affichent telles
 *  quelles. Source unique — évite les abréviations divergentes ("Intergroupe fr."
 *  était ambigu face à la catégorie « Intergroupe »). */
export function categoryLabel(category: string): string {
  return category === "Culte Francophone" ? "Culte Franco" : category;
}

/** Couleur d'un service tel qu'affiché dans Mes Services ("Culte Franco", "EDD 中班"…). */
export function serviceColor(service: string): string {
  if (service.startsWith("EDD")) return "#3b6d11";
  if (service.startsWith("Campus")) return "#2471a3";
  if (service === "Culte Franco") return "#2d5a65";
  // Petit déj (lot 1b) : même orange que la Prépa. Table, même famille ;
  // aucune couleur nouvelle n'est introduite (palette gelée).
  if (service === "Prépa. Table" || service === "Petit déj") return "#c87941";
  return CATEGORY_COLORS[service] ?? "#64748b";
}

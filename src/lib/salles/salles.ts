// Les salles de l'église (docs/spec-salles.md, § Modèle, AR6, AR7, AR9) : huit entrées, dans l'ordre de l'écran (AS14 : la Grande salle est la Scène ; AS14 remplace AR6).
// Noms : `nom` en français, `nomZh` en 中文 (Timothée, 12/12/2026, après le lot AY : remplace « en français dans les deux
// langues » d'AR9) ; l'affichage passe par `nomSalle`. Les identifiants et ce qui est stocké (`lieu`) ne changent pas.
// T7 (AS13, RS8) : `COULEUR_SALLE`, la couleur attitrée de chaque salle, prise par référence à `serviceColors`.

import { categoryColor, CATEGORY_COLORS, PLANNING_COLORS } from "@/lib/serviceColors";

// "scene" ne se lit que dans les anciens documents (AS14) : `salleLue` la rend "grande", on n'en écrit plus.
export type SalleId = "grande" | "scene" | "fidelite" | "paix" | "amour" | "bonte" | "zhongban" | "imprimante" | "reunion";

/** Groupe d'affichage de la Liste (SA2) ; libellés `salles.groupes.*`. */
export type GroupeSalle = "grande" | "groupe" | "bureaux";

export interface Salle {
  id: SalleId;
  nom: string;
  /** Le nom en 中文, à l'affichage seulement. */
  nomZh: string;
  /** Autre nom, selon qui l'occupe (« 小班 » pour la Salle Fidélité). */
  autreNom?: string;
  groupe: GroupeSalle;
}

export const SALLES: readonly Salle[] = [
  { id: "grande", nom: "Grande salle", nomZh: "大厅", groupe: "grande" },
  { id: "fidelite", nom: "Salle Fidélité", nomZh: "信实教室", autreNom: "小班", groupe: "groupe" },
  { id: "paix", nom: "Salle Paix", nomZh: "和平教室", autreNom: "高班", groupe: "groupe" },
  { id: "amour", nom: "Salle Amour", nomZh: "仁爱教室", autreNom: "大班", groupe: "groupe" },
  { id: "bonte", nom: "Salle Bonté", nomZh: "恩慈教室", groupe: "groupe" },
  { id: "zhongban", nom: "Salle 中班", nomZh: "中班教室", groupe: "groupe" },
  { id: "imprimante", nom: "Salle imprimante", nomZh: "打印室", groupe: "bureaux" },
  { id: "reunion", nom: "Salle de réunion", nomZh: "会议室", groupe: "bureaux" },
];

/** Couleur attitrée de chaque salle (AS13, RS8) ; "scene" (lecture seule, AS14) a celle de la Grande salle. */
export const COULEUR_SALLE: Record<SalleId, string> = {
  grande: PLANNING_COLORS.culte,
  scene: PLANNING_COLORS.culte,
  fidelite: PLANNING_COLORS.fidelite,
  paix: PLANNING_COLORS.paix,
  amour: CATEGORY_COLORS["Groupe Amour"],
  bonte: PLANNING_COLORS.bonte,
  zhongban: PLANNING_COLORS.edd,
  imprimante: categoryColor(""),
  reunion: categoryColor(""),
};

/** Une salle lue (RS9) : l'ancienne Scène est la Grande salle (AS14) ; toute autre salle est elle-même. */
export function salleLue(id: SalleId): SalleId {
  return id === "scene" ? "grande" : id;
}

/** Une valeur lue (Firestore) est-elle une des huit salles, ou l'ancienne « scene » (lecture seule) ? */
export function estSalleId(x: unknown): x is SalleId {
  return typeof x === "string" && (x === "scene" || SALLES.some((s) => s.id === x));
}

/** La langue d'affichage d'un nom de salle. */
export type LangueSalle = "fr" | "zh";

/** « fr » ou « zh » d'après la langue d'i18next (« zh-CN » → « zh »). */
export const langueSalle = (langue: string | undefined): LangueSalle => (langue?.startsWith("zh") ? "zh" : "fr");

/** Le nom d'une salle dans la langue de l'écran (`nomZh` en 中文) ; une ancienne « scene » est la Grande salle. */
export function nomSalle(id: SalleId, langue: LangueSalle = "fr"): string {
  const s = SALLES.find((x) => x.id === salleLue(id));
  if (!s) return id;
  return langue === "zh" ? s.nomZh : s.nom;
}

/** « Salle Fidélité · 小班 » (« 信实教室 · 小班 ») : le nom et l'autre nom, comme dans le champ « Salle de l'église ». */
export function nomAvecAutre(id: SalleId, langue: LangueSalle = "fr"): string {
  const s = SALLES.find((x) => x.id === salleLue(id))!;
  const nom = nomSalle(s.id, langue);
  return s.autreNom ? `${nom} · ${s.autreNom}` : nom;
}

/** Le lieu à afficher d'un évènement ou d'une réunion (SA12, T4b) : sa salle si elle en porte une, sinon le lieu écrit. */
export function lieuAffiche(e: { lieu: string; salle?: unknown }, langue: LangueSalle = "fr"): string {
  return estSalleId(e.salle) ? nomAvecAutre(e.salle, langue) : e.lieu;
}

// Lot AY (docs/spec-navigation-2.md, § 5.2) : les heures et les salles du dimanche, d'après l'emploi du temps des
// salles (`src/lib/salles/emploi.ts`, `DIMANCHE` et `TEMPS_DE_GROUPE`). Campus n'est pas un dimanche.

import { SALLES, type SalleId } from "@/lib/salles/salles"

export type CleHoraire = "table" | "culte" | "groupes" | "edd"

/** `salle` : une salle de l'église, ou une clé de libellé `nav2.lieux.*` (Cuisine, salles des classes, salles de
 *  groupe). */
export const HORAIRES: Record<CleHoraire, { debut: string; fin: string; salle: SalleId | `lieu:${string}` }> = {
  table: { debut: "10:00", fin: "10:30", salle: "lieu:cuisine" },
  culte: { debut: "10:30", fin: "12:00", salle: "grande" },
  groupes: { debut: "13:00", fin: "14:30", salle: "lieu:groupes" },
  edd: { debut: "15:30", fin: "17:00", salle: "lieu:classes" },
}

/** Le nom d'une salle (français dans les deux langues, AR9) ou la clé de son libellé. */
export function libelleSalle(salle: SalleId | `lieu:${string}`, t: (cle: string) => string): string {
  if (salle.startsWith("lieu:")) return t(`nav2.lieux.${salle.slice(5)}`)
  return SALLES.find((s) => s.id === salle)?.nom ?? salle
}

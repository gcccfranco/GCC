// « À remplir » de la Navigation 2.0 (lot AY, spec-navigation-2.md § 2.4 règle 7, N2, E1 ; Q5, décision déléguée du
// 11/12) : les plannings que la personne peut modifier qui ont une case vide dans les quatre prochains dimanches.
// Au-delà, le Back-Office les montre déjà. Module pur : la lecture est `useARemplir`.
import { casesVides } from "@/lib/planning/casesVides"
import { grilleDe } from "@/lib/planning/grilles"
import { prochainsDimanches } from "@/lib/tableauDeBord/donnees"

export type PlanningARemplir = { cle: string; libelle: string; dimanches: number }

/** Chaque planning lu qui a au moins un dimanche à remplir parmi les quatre prochains, avec ce nombre de dimanches. */
export function planningsARemplir(rows: Record<string, string[][]>, cles: string[], today: string): PlanningARemplir[] {
  const dimanches = prochainsDimanches(today, 4)
  return cles.flatMap((cle) => {
    const def = grilleDe(cle)
    if (!def || !rows[cle]) return []
    const n = casesVides(def, rows[cle], dimanches).length
    return n > 0 ? [{ cle, libelle: def.label, dimanches: n }] : []
  })
}

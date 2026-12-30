import { useState } from "react"
import type { DefinitionGrille } from "@/lib/planning/grilles"
import { getHistoriqueGrille, type EntreeGrille } from "@/lib/firebase/planningHistorique"

/** Le panneau d'historique de la grille : ouvert ou non, ses entrées (`null` : pas encore lues), et leur relecture. */
export function useHistoriqueGrille(definition: DefinitionGrille) {
  const [histoOuvert, setHistoOuvert] = useState(false)
  const [entrees, setEntrees] = useState<EntreeGrille[] | null>(null)
  const [histoIllisible, setHistoIllisible] = useState(false)

  async function rechargerHistorique() {
    setHistoIllisible(false)
    try {
      setEntrees((await getHistoriqueGrille(definition.key, 20)).filter((e) => e.changes.length))
    } catch {
      setHistoIllisible(true)
    }
  }

  return { histoOuvert, setHistoOuvert, entrees, histoIllisible, rechargerHistorique }
}

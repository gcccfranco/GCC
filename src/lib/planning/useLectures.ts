"use client"

import { useCallback, useState } from "react"
import { nbEchecs, nomGrille } from "./lectures"

/**
 * Ce qu'une page sait de ses lectures : `lues[clé]`, vrai quand la grille de l'app `clé` a vraiment été lue pour les
 * lignes affichées. Une grille non lue s'affiche mais ne se modifie jamais (`PlanningGrille`, `lue`).
 * `suivre(clés, lire)` lance `lire`, qui pose les lignes de la page, puis note le résultat de chaque clé.
 */
export function useLectures() {
  const [lues, setLues] = useState<Readonly<Record<string, boolean>>>({})
  const suivre = useCallback(async (cles: readonly string[], lire: () => Promise<unknown>) => {
    const avant = cles.map((k) => nbEchecs(nomGrille(k)))
    let ok = true
    try { await lire() } catch { ok = false }
    setLues((m) => ({ ...m, ...Object.fromEntries(cles.map((k, i) => [k, ok && nbEchecs(nomGrille(k)) === avant[i]])) }))
  }, [])
  return {
    suivre,
    /** Toutes ces grilles ont été lues. */
    lue: (...cles: string[]) => cles.every((k) => lues[k] === true),
    /** Une de ces grilles n'a pas pu être lue. */
    illisible: (...cles: string[]) => cles.some((k) => lues[k] === false),
  }
}

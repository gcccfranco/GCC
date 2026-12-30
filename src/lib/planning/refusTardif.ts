import type { MotifDuRefus } from "./grilleAffichage"

// Une écriture de planning refusée après le départ de sa grille (autre groupe, autre page) : dite par
// `RefusTardif`, monté une fois pour tout le site.

export type RefusTardif = {
  motif?: MotifDuRefus
  /** À la place du motif : ce que le geste a laissé. */
  texte?: string
  /** La grille : sa clé et son nom en français. */
  grille: { key: string; label: string } }

let dernier: RefusTardif | null = null
const abonnes = new Set<() => void>()
const poser = (r: RefusTardif | null) => { dernier = r; abonnes.forEach((f) => f()) }

export const annoncerRefusTardif = (r: RefusTardif) => poser(r)
export const oublierRefusTardif = () => poser(null)
export const lireRefusTardif = () => dernier
export function suivreRefusTardif(rappel: () => void) {
  abonnes.add(rappel)
  return () => { abonnes.delete(rappel) }
}

"use client"

import type { KeyboardEvent, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { TOUCHER_RANGEE } from "@/lib/toucher44"

/**
 * `Pilule` : UN RÉGLAGE à deux ou trois valeurs courtes, en pilule (rail gris, la valeur choisie en fond plein). Pour une
 * liste plus longue, `Bascule` ; pour choisir une vue, `Segment` (B11 de docs/spec-corrections-interface.md).
 * Motif ARIA du groupe de boutons radio : un arrêt de tabulation, les flèches choisissent.
 * `nuit` : les panneaux toujours sombres de GCC Louange.
 */
export function Pilule<T extends string>({ valeurs, choisie, onChoix, label, haut = "h-9", remplit = false, nuit = false, desactive = false, plein, className }: {
  /** `nom` : ce qui se lit ; `titre` : le nom quand `nom` est une icône ; `donnees` : repères `data-*` des tests. */
  valeurs: readonly { id: T; nom: ReactNode; titre?: string; donnees?: Record<`data-${string}`, string> }[]
  /** La valeur choisie ; absente, aucune ne l'est. */
  choisie: T | null
  onChoix: (id: T) => void
  label: string
  /** Hauteur d'une valeur (la zone de toucher fait 44 px quoi qu'il en soit). */
  haut?: string
  /** Les valeurs se partagent toute la largeur. */
  remplit?: boolean
  nuit?: boolean
  desactive?: boolean
  /** Fond de la valeur choisie, quand il porte un sens (l'encre du 简谱). */
  plein?: string
  className?: string
}) {
  const auClavier = (e: KeyboardEvent<HTMLDivElement>) => {
    const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!pas) return
    e.preventDefault()
    e.stopPropagation() // les flèches tournent aussi les pages du lecteur
    const boutons = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')]
    const i = (boutons.indexOf(e.target as HTMLElement) + pas + valeurs.length) % valeurs.length
    boutons[i]?.focus()
    onChoix(valeurs[i].id)
  }
  const arret = Math.max(0, valeurs.findIndex((v) => v.id === choisie))
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={auClavier}
      className={cn(remplit ? "flex" : "inline-flex", "rounded-full p-0.5", nuit ? "bg-nuit-groupe" : "bg-secondary", className)}>
      {valeurs.map((v, i) => {
        const on = v.id === choisie
        return (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={v.titre}
            title={v.titre}
            tabIndex={i === arret ? 0 : -1}
            disabled={desactive}
            onClick={(e) => { e.stopPropagation(); onChoix(v.id) }}
            {...v.donnees}
            style={on && plein ? { backgroundColor: plein } : undefined}
            className={cn(
              TOUCHER_RANGEE,
              "inline-flex items-center justify-center whitespace-nowrap rounded-full px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2",
              haut,
              remplit && "min-w-0 flex-1",
              nuit ? "focus-visible:ring-white/70" : "focus-visible:ring-ring",
              on
                ? nuit ? "bg-white text-nuit" : plein ? "text-background" : "bg-foreground text-background"
                : nuit ? "text-nuit-texte" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v.nom}
          </button>
        )
      })}
    </div>
  )
}

"use client"

import type { ReactNode } from "react"
import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"
import { styleTexteService } from "@/lib/couleurSombre"
import { serviceButtonFill } from "@/lib/serviceButton"
import { fdShort } from "@/lib/planning/utils"

/** La cellule de la date d'une ligne du tableau (figée au défilement) : la date, « Cette semaine », « non publié »,
 *  le badge, le retrait et la copie du dimanche précédent. Sorti de `PlanningGrille` (lot N, N6b). */
export function GrilleCelluleDate({
  date,
  app,
  couleur,
  fond,
  cetteSemaine,
  nonPublie,
  badge,
  retirer,
  copie,
  menu,
}: {
  date: string
  app: boolean
  couleur: string
  fond: string | undefined
  cetteSemaine: boolean
  nonPublie: boolean | undefined
  /** Le badge de `dateBadge` (Sainte Cène), déjà rendu. */
  badge: ReactNode
  /** Le bouton « Retirer », ou null quand la date ne se retire pas. */
  retirer: ReactNode
  /** La pastille « Copier le … » (survol), déjà posée. */
  copie: ReactNode
  /** Le « ⋯ » du dimanche (toucher), à droite de la date (bo-messages-planning-10). */
  menu?: ReactNode
}) {
  const { t, i18n } = useTranslation()
  return (
    <td
      data-date-cell={date}
      className="sticky left-0 z-10 w-24 pl-3 pr-2.5 py-2 font-semibold bg-card texte-service"
      style={{ ...styleTexteService(couleur), backgroundImage: fond ? `linear-gradient(${fond}, ${fond})` : undefined }}
    >
      {/* La date, puis « Cette semaine » dessous (planches `v18-app-planning-grille-a`, `v18-bo-planning-a`). */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5">
          {/* bo-messages-planning-1 : quand la grille tient sans défiler (conteneur ≥ 960 px), « Cette semaine » n'est plus
              qu'une pastille de 6 px devant la date ; le texte reste pour les lecteurs d'écran. */}
          {cetteSemaine && (
            <span className="hidden [@container(min-width:960px)]:inline">
              <span aria-hidden className="block h-1.5 w-1.5 rounded-full" style={{ background: couleur }} />
              <span className="sr-only">{t("planning.table.thisWeek")}</span>
            </span>
          )}
          {fdShort(date, i18n.language)}
        </div>
        {menu}
      </div>
      {cetteSemaine && (
        <span className={`mt-0.5 mr-1 inline-block whitespace-nowrap [@container(min-width:960px)]:hidden text-xs leading-[14px] font-bold px-1.5 py-0.5 rounded ${app ? "bg-foreground text-background" : "text-white"}`} style={app ? undefined : { background: serviceButtonFill(couleur) }}>
          {t("planning.table.thisWeek")}
        </span>
      )}
      {nonPublie && (
        <span
          data-non-publie={date}
          title={t("planning.unpublishedTooltip")}
          className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"
        >
          <Lock className="h-3 w-3" aria-hidden />
          {t("planning.grille.nonPublie")}
        </span>
      )}
      {badge}
      {retirer}
      {copie}
    </td>
  )
}

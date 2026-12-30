"use client"

// Lot AY, E2 (docs/spec-navigation-2.md, § 8 E2) : le menu « … » du Planning, dans l'en-tête de la section, à côté de
// la cloche. Il porte la période de la page ouverte (année, trimestre : la page les y pose par un portail,
// `BarreDeGrille`), « Signaler une absence » (`MesAbsences` en feuille) et « Comment ça marche ».

import { createContext, useContext, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { useTranslation } from "react-i18next"
import { CalendarX, CircleHelp, Ellipsis } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"
import { EnTeteFeuille } from "@/components/ui/en-tete-feuille"
import { MesAbsences } from "@/components/profil/MesAbsences"
import { useDisposition } from "@/hooks/useDisposition"

type Emplacement = { element: HTMLElement | null; poser: (el: HTMLElement | null) => void }
const EmplacementMenu = createContext<Emplacement | null>(null)

/** Posé par la mise en page du Planning : l'en-tête y offre la place du menu, la page y met sa période. */
export function FournisseurMenuPlanning({ children }: { children: ReactNode }) {
  const [element, poser] = useState<HTMLElement | null>(null)
  return <EmplacementMenu.Provider value={{ element, poser }}>{children}</EmplacementMenu.Provider>
}

/** L'emplacement, dans les outils de l'en-tête : le menu y paraît dès que la page ouverte y pose sa période. */
export function EmplacementMenuPlanning() {
  const poser = useContext(EmplacementMenu)?.poser
  if (!poser) return null
  return <span ref={poser} data-emplacement-menu className="contents" />
}

/** La période de la page (année, trimestre) dans le menu « … » de l'en-tête. */
export function DansMenuPlanning({ children }: { children: ReactNode }) {
  const ctx = useContext(EmplacementMenu)
  if (!ctx?.element) return null
  return createPortal(<MenuPlanning>{children}</MenuPlanning>, ctx.element)
}

/** Le menu lui-même : « … » rond de 44 px, comme la cloche. */
export function MenuPlanning({ children }: { children?: ReactNode }) {
  const { t } = useTranslation()
  const [ouvert, setOuvert] = useState(false)
  const [absence, setAbsence] = useState(false)
  const disposition = useDisposition()
  const ligne = "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-semibold hover:bg-secondary"
  return (
    <>
      <Popover open={ouvert} onOpenChange={setOuvert}>
        <PopoverTrigger
          aria-label={t("nav2.plus")}
          data-testid="menu-planning"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-foreground [box-shadow:var(--shadow-flottant)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Ellipsis className="h-5 w-5" aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="end" aria-label={t("nav2.plus")} className="w-[min(20rem,calc(100vw-2rem))] space-y-1 p-2">
          {/* La période de la page ; vide (un filtre qui ne rend rien), la section disparaît. */}
          <div className="space-y-2 border-b border-border px-2 pb-3 pt-1 [&:has(>div:empty)]:hidden">
            <p className="text-xs font-semibold text-muted-foreground">{t("planning.barre.periode")}</p>
            <div className="flex flex-wrap items-center gap-2">{children}</div>
          </div>
          <button type="button" className={ligne} onClick={() => { setOuvert(false); setAbsence(true) }}>
            <CalendarX className="h-4 w-4" aria-hidden />{t("nav2.signalerAbsence")}
          </button>
          <Link href="/guide#planning" className={ligne} onClick={() => setOuvert(false)}>
            <CircleHelp className="h-4 w-4" aria-hidden />{t("guide.commentCaMarche")}
          </Link>
        </PopoverContent>
      </Popover>
      <Drawer open={absence} onOpenChange={setAbsence} direction={disposition === "grand" ? "right" : "bottom"}>
        <DrawerContent
          aria-describedby={undefined}
          data-testid="feuille-absence"
          className={disposition === "grand"
            ? "left-auto top-0 bottom-0 mt-0 h-full w-[460px] rounded-none rounded-l-2xl border-y-0 border-r-0 [&>div:first-child]:hidden"
            : "max-h-[90dvh]"}
        >
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-5 pb-[max(1.25rem,var(--sab,0px))] pt-3">
            <EnTeteFeuille Titre={DrawerTitle} titre={t("nav2.signalerAbsence")} onFermer={() => setAbsence(false)} labelFermer={t("harmonie.fermer")} />
            <MesAbsences />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}

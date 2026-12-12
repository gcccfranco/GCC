"use client"

// Lot AY, C1 (docs/spec-navigation-2.md, § 6) : « Ajouter à mon calendrier » sur la fiche d'un évènement. Une feuille
// Apple · Google · Autre ; Apple et Autre téléchargent le `.ics` de l'évènement, Google ouvre son lien prérempli.

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { CalendarPlus } from "lucide-react"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"
import { EnTeteFeuille } from "@/components/ui/en-tete-feuille"
import { icsEvenement, lienGoogle, nomDuFichier, type EvenementCalendrier } from "@/lib/calendrier/evenement"

const LIGNE = "flex min-h-12 w-full items-center rounded-xl bg-secondary px-4 text-left text-base font-semibold transition-colors active:bg-secondary/70"

export function AjouterAuCalendrier({ evenement }: { evenement: EvenementCalendrier }) {
  const { t } = useTranslation()
  const [ouvert, setOuvert] = useState(false)

  const telecharger = () => {
    const url = URL.createObjectURL(new Blob([icsEvenement(evenement, new Date())], { type: "text/calendar;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = nomDuFichier(evenement.titre)
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setOuvert(false)
  }

  return (
    <>
      <button
        type="button"
        data-testid="ajouter-calendrier"
        onClick={() => setOuvert(true)}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground transition-transform duration-150 active:scale-[.97]"
      >
        <CalendarPlus className="h-4 w-4" aria-hidden />
        {t("nav2.calendrier.ajouter")}
      </button>
      <Drawer open={ouvert} onOpenChange={setOuvert}>
        <DrawerContent aria-describedby={undefined} data-testid="feuille-calendrier" className="md:mx-auto md:max-w-md">
          <div className="flex flex-col gap-2.5 px-5 pb-[max(1.25rem,var(--sab,0px))] pt-3">
            <EnTeteFeuille Titre={DrawerTitle} titre={t("nav2.calendrier.ajouter")} onFermer={() => setOuvert(false)} labelFermer={t("harmonie.fermer")} />
            <button type="button" onClick={telecharger} className={LIGNE}>{t("nav2.calendrier.apple")}</button>
            <a href={lienGoogle(evenement)} target="_blank" rel="noopener noreferrer" onClick={() => setOuvert(false)} className={LIGNE}>
              {t("nav2.calendrier.google")}
            </a>
            <button type="button" onClick={telecharger} className={LIGNE}>{t("nav2.calendrier.autre")}</button>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}

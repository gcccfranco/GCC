"use client"

import { notFound } from "next/navigation"
import { useTranslation } from "react-i18next"
import { NAVIGATION_2 } from "@/lib/navigation2"
import { EnTetePage } from "@/components/layout/EnTetePage"
import { PlanningAccueil } from "@/components/accueil/PlanningAccueil"

// Accueil de la Navigation 2.0 (lot AY, § 3.1) : l'onglet Accueil. N1 y pose le contenu de `/planning` ; E1 le refait.
export default function AccueilPage() {
  const { t } = useTranslation()
  if (!NAVIGATION_2) notFound()
  return (
    <>
      <EnTetePage titre={t("nav2.accueil")} compte />
      <div className="relative px-[var(--marge-page)] pb-16">
        <PlanningAccueil />
      </div>
    </>
  )
}

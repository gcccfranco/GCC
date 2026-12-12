"use client"

import { notFound } from "next/navigation"
import { NAVIGATION_2 } from "@/lib/navigation2"
import { EnTetePage } from "@/components/layout/EnTetePage"
import { AccueilNav2, useSalutation } from "@/components/navigation2/accueil/AccueilNav2"

// Accueil de la Navigation 2.0 (lot AY, § 3.1, § 8 E1) : l'onglet Accueil, l'Accueil de la semaine.
export default function AccueilPage() {
  const salut = useSalutation()
  if (!NAVIGATION_2) notFound()
  return (
    <>
      <EnTetePage titre={salut.titre} sousTitre={salut.date} compte />
      <div className="relative px-[var(--marge-page)] pb-16">
        <AccueilNav2 />
      </div>
    </>
  )
}

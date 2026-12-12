"use client"

import { NAVIGATION_2 } from "@/lib/navigation2"
import { SegmentsEglise } from "@/components/navigation2/Segments"
import { usePathname } from "next/navigation"
import { useTranslation } from "react-i18next"
import { useAuth } from "@/lib/firebase/auth"
import { useProfile } from "@/lib/firebase/users"
import { canReserverSalle, creatableEvenementPours, estResponsable } from "@/lib/access"
import { ANNONCE_SECTIONS } from "@/types/annonce"
import { useOngletsEvenements } from "@/components/evenements/EvenementsTabs"
import { BoutonNouveau } from "@/components/layout/BoutonNouveau"
import { EnTetePage } from "@/components/layout/EnTetePage"
import { Halo } from "@/components/layout/Halo"
import { OngletsRail } from "@/components/layout/Onglets"
import { PLANNING_COLORS } from "@/lib/serviceColors"
import { CalendrierClient } from "./CalendrierClient"
import { RESERVER_SALLE, SallesClient } from "./salles/SallesClient"

// La section Évènements (lot U4 bis, B2) : l'agenda et ses fiches passent par le calendrier
// (deux volets en grand, `CalendrierClient`). Les pages des fêtes (docs/spec-scene-paques-noel.md, P4)
// prennent toute la zone, au halo de la scène ; elles n'ont plus d'onglet (lot AS, AS8 : rail « Évènements ·
// Salles », « Évènements » allumé sur une fête) et leur en-tête est compact (AS9 : « ‹ Évènements » au
// téléphone, petit libellé dès la tablette, puis le rail ; le h1 est le titre de l'édition, dans `FeteClient`).
// Agencement v18 (A10, docs/spec-agencement-v18.md ; planches `v18-app-evenements*`) : ailleurs, l'en-tête
// est « Église », son sous-titre, le rail des onglets sous le titre ; « + Nouvel évènement » (U6, B3 : le formulaire est au Back-Office, ouvert aux responsables)
// sauf sur une fête, pour que le rail ne bouge pas d'un onglet à l'autre. Le contenu d'une fête pose
// lui-même la marge de la zone (`FeteClient`, `DeuxVolets`) : rien n'est centré dans une borne (R2).
// `peutCreer` est calculé ici seulement et passé à l'agenda (son indice « rien de prévu »).
export function SectionEvenements({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()
  const pathname = usePathname() || ""
  const { user } = useAuth()
  const { profile } = useProfile()
  const onglets = useOngletsEvenements()
  const scene = pathname.startsWith("/evenements/scene")
  // Salles (docs/spec-salles.md, lot 2) : sa liste et ses journées, au même en-tête ; pas de « + Nouvel évènement ».
  const salles = pathname.startsWith("/evenements/salles")
  const peutCreer = estResponsable(user, profile) && creatableEvenementPours(user, profile, ANNONCE_SECTIONS).length > 0

  const enTete = (
    <EnTetePage
      titre={scene ? undefined : t("evenements.title")}
      sousTitre={scene ? undefined : t("evenements.sousTitre")}
      // Page de la fête (AS9) : en-tête compact, le h1 est le titre de l'édition (`FeteClient`).
      surTitre={scene ? { href: "/evenements", label: t("evenements.tabs.calendrier") } : undefined}
      // Sous 768 px la création est une pilule en bas de la liste (`CalendrierClient`), pas un rond fixe ; allumée, la
      // Navigation 2.0 la pose dans l'en-tête, en rond de 44 px (§ 2.4, règle 4).
      action={salles ? (
        // Salles, T3a : « Réserver une salle » (SA6) ; la feuille vit dans `SallesClient`. Sous 768 px : en bas de la liste.
        canReserverSalle(user) && <span className={NAVIGATION_2 ? "contents" : "max-md:hidden"}><BoutonNouveau label={t("salles.reserver")} onClick={() => window.dispatchEvent(new Event(RESERVER_SALLE))} /></span>
      ) : !scene && peutCreer && <span className={NAVIGATION_2 ? "contents" : "max-md:hidden"}><BoutonNouveau label={t("evenements.nouveau")} href="/back-office/evenements/nouveau" /></span>}
      compte={!scene}
      // Navigation 2.0 (§ 3.1) : l'onglet Église, Évènements · Salles en contrôle segmenté (une fête garde son rail).
      segments={NAVIGATION_2 && !scene && onglets.length > 1 ? <SegmentsEglise onglets={onglets} /> : undefined}
      onglets={onglets.length > 1 && !(NAVIGATION_2 && !scene) && <OngletsRail etiquette={t("evenements.onglets")} onglets={onglets} />}
    />
  )

  if (scene) {
    return (
      <>
        <Halo color={PLANNING_COLORS.scene} />
        <div className="relative pb-16">
          {enTete}
          {children}
        </div>
      </>
    )
  }
  if (salles) return <SallesClient enTete={enTete}>{children}</SallesClient>
  return <CalendrierClient enTete={enTete} peutCreer={peutCreer}>{children}</CalendrierClient>
}

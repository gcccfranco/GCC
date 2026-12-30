"use client"

import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { PlanningGrille } from "@/components/planning/PlanningGrille"
import { StaleBanner } from "@/components/planning/StaleBanner"
import { DateNonPubliee } from "@/components/planning/DateNonPubliee"
import { AnneeSelecteur } from "@/components/planning/AnneeSelecteur"
import { BandeauAnnee } from "@/components/planning/BandeauAnnee"
import { BoutonPublication } from "@/components/planning/BoutonPublication"
import { idTrimestre, type Publication } from "@/components/planning/PrevenirChangements"
import { getCurrentTri, isFirstSundayOfMonth, getAnnee, getTri } from "@/lib/planning/utils"
import { useSheet } from "@/lib/planning/useSheet"
import { fetchCulte } from "@/lib/planning/sheets"
import { GRILLE_CULTE, avecCases, dimanchesDe, vueTrimestrielle } from "@/lib/planning/grilles"
import { useGrilleApp } from "@/lib/planning/useGrilleApp"
import { useProfile } from "@/lib/firebase/users"
import { canEditPlanning, isAdminUser } from "@/lib/access"
import {
  PUBLISHABLE_PLANNINGS,
  droitsDePublication,
  getPublishedQuarters,
  droitsDePrevenir,
  triVisibilitiesAnnee,
} from "@/lib/planning/releases"
import { OngletsRail } from "@/components/layout/Onglets"
import { BarreDeGrille, FiltreDeNom, compterCasesVides, ongletsDePeriode, useFiltreNom, useTrimestreEnLettres, useDateDemandee } from "@/components/planning/BarreDeGrille"
import { BACK_OFFICE } from "@/lib/backOffice"
import { useGestionPlanning } from "@/lib/planning/gestion"
import { AncienTableau } from "./AncienTableau"

// Lot 17 / G1 : la grille s'affiche **trimestre par trimestre** (Timothée,
// 18/09/2026 : « L'affichage du planning doit être affiché trimestre par
// trimestre »), comme le Sheet et comme les sept autres onglets du planning.
// La publication par trimestre ne bouge pas : elle décide des pilules visibles
// ET s'applique ligne par ligne (lignesPubliees, D7), les deux — c'est cette
// règle-là que la contre-épreuve a prouvée.
//
// G5 (D4, 19/09/2026) : plus de données de secours de 2026 — grille vide =
// « Planning à venir » et la bannière d'indisponibilité, pas des noms périmés.
//
// Lot U2 : sélecteur d'année ; l'année suivante est un brouillon, trimestre par
// trimestre, jusqu'à « Publier le T… » (vueTrimestrielle).

const CULTE = PUBLISHABLE_PLANNINGS.find(p => p.key === "culte")!

function CultePage() {
  const { t } = useTranslation()
  const { user, profile } = useProfile()
  const { rows, setRows, status, lue: lignesLues, illisible, relire } = useSheet<string[]>(fetchCulte, [], "culte")
  const [tri, setTri] = useState(getCurrentTri())
  const anneeCourante = new Date().getFullYear()
  const [annee, setAnnee] = useState(anneeCourante)
  // C9 : « Voir dans le planning » demande une date (`?date=`) : la page s'ouvre sur son trimestre.
  const dateDemandee = useDateDemandee()
  const [dateSuivie, setDateSuivie] = useState<string | null>(null)
  if (dateDemandee && dateDemandee !== dateSuivie) {
    setDateSuivie(dateDemandee)
    setAnnee(getAnnee(dateDemandee))
    setTri(getTri(dateDemandee))
  }
  const [published, setPublished] = useState<Record<number, string[]>>({})

  const gestion = useGestionPlanning()
  const filtre = useFiltreNom()
  const trimestre = useTrimestreEnLettres()
  const peutModifier = gestion && canEditPlanning(user, profile, "culte")
  // Lot 3 (PG35) : qui publie ou notifie ce planning prévient des changements, même sans remplir la grille.
  const peutPrev = gestion && droitsDePrevenir(CULTE, isAdminUser(user), profile)
  const app = useGrilleApp("culte", peutModifier || peutPrev)
  const { datesDansLApp, comptes, ecrites, absenceDe } = app
  const lue = lignesLues && app.lue
  const [publication, setPublication] = useState<Publication | null>(null)

  useEffect(() => {
    const year = new Date().getFullYear()
    Promise.all([year, year + 1].map(y => getPublishedQuarters("culte", y).then(q => [y, q] as const)))
      .then(entries => setPublished(Object.fromEntries(entries)))
  }, [])

  const canPublish = gestion && droitsDePublication(CULTE, isAdminUser(user), profile)
  // Q4 (lot U2) : le brouillon se montre à qui remplit ou publie ce planning, et aux admins.
  const voitBrouillon = canPublish || peutModifier
  const {
    annees, annee: effAnnee, visibles: visibleTris, nonPublies: unpublishedTris, tri: effTri, lignes, aVenir, brouillon,
  } = vueTrimestrielle({
    definition: GRILLE_CULTE, rows, anneeCourante, triCourant: getCurrentTri(), annee, tri,
    publies: (y) => published[y] ?? [], voitBrouillon,
  })

  function changerAnnee(a: number) {
    setAnnee(a)
    setTri(a === anneeCourante ? getCurrentTri() : "T1")
  }

  return (
    <div className="max-w-full space-y-4 mx-auto">
      {/* Agencement v18 (A2, B6, B7) : la rangée de la grille, puis la grille. */}
      <BarreDeGrille
        titre={t("planning.pages.culte")}
        couleur={GRILLE_CULTE.couleur}
        detail={[t("planning.horaires.culte"), effTri && trimestre(effTri, effAnnee)].filter(Boolean).join(" · ")}
        sousTitreBO={[t("planning.pages.culte"), t("planning.horaires.culte"),
          lue && t("planning.barre.casesVidesTrimestre", { count: compterCasesVides(GRILLE_CULTE, lignes) })].filter(Boolean).join(" · ")}
        chargement={status === "loading"}
      >
        <AnneeSelecteur annees={annees} annee={effAnnee} onChange={changerAnnee} />
        {visibleTris.length > 0 && (
          <OngletsRail etiquette={t("planning.barre.trimestre")} onglets={ongletsDePeriode(visibleTris, unpublishedTris)} actif={effTri} choisir={setTri} />
        )}
        {/* Un planning non lu ne se publie pas : l'état annoncé ne pourrait pas partir avec. */}
        {canPublish && effTri && aVenir && (lue || !unpublishedTris.includes(effTri)) && (
          <BoutonPublication
            key={`${CULTE.key}_${effAnnee}_${effTri}`}
            planningKey={CULTE.key}
            planningLabel={CULTE.label}
            annee={effAnnee}
            tri={effTri}
            publie={!unpublishedTris.includes(effTri)}
            onChange={(p, notified) => {
              setPublished((prev) => ({ ...prev, [effAnnee]: p }))
              // L'état annoncé de départ ne s'écrit que si la publication vient d'être notifiée (dejaAnnonce : rien).
              if (p.includes(effTri) && notified) setPublication((avant) => ({ id: idTrimestre(CULTE.key, effAnnee, effTri), n: (avant?.n ?? 0) + 1 }))
            }}
          />
        )}
        <FiltreDeNom filtre={filtre} couleur={GRILLE_CULTE.couleur} />
      </BarreDeGrille>

      <StaleBanner show={status === "stale"} illisible={illisible || app.illisible} onReessayer={() => { relire(); app.relire() }} />
      {published[annee] && <DateNonPubliee date={dateDemandee} voulue={{ annee, tri }} montree={{ annee: effAnnee, tri: effTri }} cle={CULTE.key} />}
      <BandeauAnnee annee={effAnnee} brouillon={brouillon} dimanches={brouillon ? dimanchesDe(effAnnee).length : null} />

      <PlanningGrille
        definition={GRILLE_CULTE}
        lignesDuPlanning={rows}
        periode={`${effTri} ${effAnnee}`}
        filtre={filtre}
        lignes={lignes}
        peutModifier={peutModifier}
        lue={lue}
        onEcrit={(date, valeurs) => setRows((r) => avecCases(GRILLE_CULTE, r, date, valeurs))}
        datesDansLApp={datesDansLApp}
        comptes={comptes}
        absenceDe={absenceDe}
        casesEcrites={ecrites}
        // PG34 : un trimestre que les membres voient (publié, en cours ou passé) ; jamais un brouillon.
        prevenir={peutPrev && status !== "loading" && effTri && triVisibilitiesAnnee(effAnnee, anneeCourante, published[effAnnee] ?? [], getCurrentTri(), false).some((v) => v.tri === effTri && v.visible)
          ? { planning: CULTE, annee: effAnnee, tri: effTri, trimestre: trimestre(effTri, effAnnee), publication }
          : undefined}
        // P7 : les responsables du planning et les admins exportent (Q13).
        exporter={voitBrouillon ? { annee: effAnnee, rang: Number(effTri.slice(1)) || 1, tout: isAdminUser(user) } : undefined}
        dateBadge={(row, all) =>
          isFirstSundayOfMonth(row[0], all) ? (
            <span className="inline-block text-xs font-bold px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 dark:border-red-400/30 dark:bg-red-950/40 dark:text-red-400 mt-0.5">
              {t("planning.sainteCene")}
            </span>
          ) : null
        }
      />
    </div>
  )
}

// Back-office coupé (lot 18) : le tableau d'avant, lu dans le Sheet seul.
export default BACK_OFFICE ? CultePage : AncienTableau

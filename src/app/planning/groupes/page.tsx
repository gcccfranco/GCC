"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslation } from "react-i18next"
import { OngletsRail } from "@/components/layout/Onglets"
import { BarreDeGrille, FiltreDeNom, compterCasesVides, ongletsDePeriode, useFiltreNom, useTrimestreEnLettres, useDateDemandee } from "@/components/planning/BarreDeGrille"
import { PlanningGrille } from "@/components/planning/PlanningGrille"
import { StaleBanner } from "@/components/planning/StaleBanner"
import { getCurrentTri, getAnnee, getTri } from "@/lib/planning/utils"
import { PAIX_FALLBACK, FIDELITE_FALLBACK, FIDELITE_MUSIC_FALLBACK, BONTE_FALLBACK } from "@/lib/planning/data"
import { fetchPaix, fetchFidelite, fetchBonte, fetchInterfranco, fetchIntergroupe, copiesServiesSheet } from "@/lib/planning/sheets"
import { GRILLE_BONTE, GRILLE_FIDELITE, GRILLE_PAIX, avecCases, completerMusiciensFidelite, dimanchesDe, dimanchesSpeciaux, vueTrimestrielle } from "@/lib/planning/grilles"
import { AnneeSelecteur } from "@/components/planning/AnneeSelecteur"
import { BandeauAnnee } from "@/components/planning/BandeauAnnee"
import { BoutonPublication } from "@/components/planning/BoutonPublication"
import { idTrimestre, type Publication } from "@/components/planning/PrevenirChangements"
import { RefusDeGrille } from "@/components/planning/RefusDeGrille"
import type { MotifDuRefus } from "@/lib/planning/grilleAffichage"
import { useLectures } from "@/lib/planning/useLectures"
import { useGrilleApp } from "@/lib/planning/useGrilleApp"
import { useProfile } from "@/lib/firebase/users"
import { canEditPlanning, isAdminUser } from "@/lib/access"
import { PLANNING_COLORS } from "@/lib/serviceColors"
import {
  PUBLISHABLE_PLANNINGS,
  droitsDePublication,
  getPublishedQuarters,
  droitsDePrevenir,
  triVisibilitiesAnnee,
} from "@/lib/planning/releases"
import { groupePlanning } from "@/lib/groupes/organigramme"
import { BACK_OFFICE } from "@/lib/backOffice"
import { useGestionPlanning } from "@/lib/planning/gestion"
import { AncienTableau } from "./AncienTableau"

// Les trois groupes, remplis dans l'app depuis le 19/09/2026 (lot 17, G6) :
// une grille par groupe (Fidélité porte ses musiciens depuis le lot F, D24) ; la publication
// par trimestre (planningReleases/{groupe}) s'applique ligne par ligne comme au
// Culte. Les données de secours de 2026 restent tant que ces onglets ne sont
// pas importés dans l'app (D4 ne vaut que pour le Culte, pour l'instant).

type Groupe = "paix" | "fidelite" | "bonte"

const GRP_COLORS: Record<Groupe, string> = {
  paix:     PLANNING_COLORS.paix,
  fidelite: PLANNING_COLORS.fidelite,
  bonte:    PLANNING_COLORS.bonte,
}

function GroupesPage() {
  const { t } = useTranslation()
  const { user, profile } = useProfile()
  const gestion = useGestionPlanning()
  const filtre = useFiltreNom()
  const trimestre = useTrimestreEnLettres()
  const [paix, setPaix] = useState(PAIX_FALLBACK)
  const [fid, setFid] = useState(() => completerMusiciensFidelite(FIDELITE_FALLBACK, FIDELITE_MUSIC_FALLBACK))
  const [bonte, setBonte] = useState(BONTE_FALLBACK)
  // Lot U2 (Q5) : les dimanches d'Interfranco et d'Intergroupe, lus dans leur grille.
  const [interfranco, setInterfranco] = useState<string[][]>([])
  const [intergroupe, setIntergroupe] = useState<string[][]>([])
  const [loading, setLoading] = useState(true)
  const [stale, setStale] = useState(false)
  // plannings-4 : le groupe ouvert est dans l'adresse (`?groupe=`), le lien se partage ; sans lui, celui du membre.
  const router = useRouter()
  const chemin = usePathname()
  const grp: Groupe = groupePlanning(useSearchParams().get("groupe"), profile)
  const [tri, setTri] = useState(getCurrentTri())
  // Lot U2 : l'année choisie ; publication lue pour l'année en cours et la suivante.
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
  const [pubByGrp, setPubByGrp] = useState<Record<string, string[]>>({})

  const { suivre, lue: lues, illisible } = useLectures()
  const charger = useCallback(() => {
    const copiesAvant = copiesServiesSheet()
    void suivre(["paix", "fidelite", "fideliteMusiciens", "bonte", "interfranco", "intergroupe"], async () => {
      const results = await Promise.allSettled([
        fetchPaix().then(d => { if (d.length) setPaix(d) }),
        fetchFidelite().then(d => { if (d.length) setFid(d) }),
        fetchBonte().then(d => { if (d.length) setBonte(d) }),
        fetchInterfranco().then(setInterfranco),
        fetchIntergroupe().then(setIntergroupe),
      ])
      setStale(results.some(r => r.status === "rejected") || copiesServiesSheet() > copiesAvant)
      setLoading(false)
    })
  }, [suivre])
  useEffect(() => { charger() }, [charger])

  useEffect(() => {
    const year = new Date().getFullYear()
    Promise.all(
      (["paix", "fidelite", "bonte"] as Groupe[]).flatMap(k =>
        [year, year + 1].map(y => getPublishedQuarters(k, y).then(q => [`${k}_${y}`, q] as const))
      )
    ).then(entries => setPubByGrp(Object.fromEntries(entries)))
  }, [])

  const color = GRP_COLORS[grp]
  const definition = grp === "paix" ? GRILLE_PAIX : grp === "bonte" ? GRILLE_BONTE : GRILLE_FIDELITE
  const rows = grp === "paix" ? paix : grp === "bonte" ? bonte : fid

  const peutModifier = gestion && canEditPlanning(user, profile, definition.key)
  // Trimestres futurs non publiés du groupe actif : masqués aux membres, marqués aux publieurs.
  const planning = PUBLISHABLE_PLANNINGS.find(p => p.key === grp)!
  // Lot 3 (PG35) : qui publie ou notifie ce planning prévient des changements, même sans remplir la grille.
  const peutPrev = gestion && droitsDePrevenir(planning, isAdminUser(user), profile)
  const app = useGrilleApp(definition.key, peutModifier || peutPrev, gestion)
  const { datesDansLApp, comptes, ecrites, groupe, absenceDe } = app
  // La présidence affichée vient aussi d'Interfranco et d'Intergroupe ; les guitares et batteries de Fidélité, du planning des musiciens.
  const sources = [definition.key, "interfranco", "intergroupe", ...(grp === "fidelite" ? ["fideliteMusiciens"] : [])]
  const lue = lues(...sources) && app.lue
  const [refusTardif, setRefusTardif] = useState<{ motif: MotifDuRefus; planning: string } | null>(null)
  const setRows = grp === "paix" ? setPaix : grp === "bonte" ? setBonte : setFid
  const [publication, setPublication] = useState<Publication | null>(null)
  const canPublish = gestion && droitsDePublication(planning, isAdminUser(user), profile)
  // Q4 (lot U2) : le brouillon se montre à qui remplit ou publie ce planning, et aux admins.
  const voitBrouillon = canPublish || peutModifier
  const {
    annees, annee: effAnnee, visibles: visibleTris, nonPublies: unpublishedTris, tri: effTri, lignes, aVenir, brouillon,
  } = vueTrimestrielle({
    definition, rows, anneeCourante, triCourant: getCurrentTri(), annee, tri,
    publies: (y) => pubByGrp[`${grp}_${y}`] ?? [], voitBrouillon,
  })

  const horaire = t("planning.horaires.groupes")

  function changerAnnee(a: number) {
    setAnnee(a)
    setTri(a === anneeCourante ? getCurrentTri() : "T1")
  }

  return (
    <div className="max-w-full space-y-4 mx-auto">
      {/* Agencement v18 (A3) : Paix · Fidélité · Bonté en rail, pastille de couleur devant chaque
          nom. Lot F (D24) : Fidélité n'a plus qu'un planning, plus de pilules Groupe · Musiciens. */}
      <BarreDeGrille
        titre={t("planning.pages.groupes")}
        couleur={color}
        detail={[horaire, effTri && trimestre(effTri, effAnnee)].filter(Boolean).join(" · ")}
        sousTitreBO={[t(definition.i18nTitre), horaire,
          lue && t("planning.barre.casesVidesTrimestre", { count: compterCasesVides(definition, lignes) })].filter(Boolean).join(" · ")}
        chargement={loading}
        vues={
          <OngletsRail
            etiquette={t("planning.pages.groupes")}
            onglets={(["paix", "fidelite", "bonte"] as Groupe[]).map((g) => ({ id: g, label: t(`planning.groupes.${g}`), couleur: GRP_COLORS[g] }))}
            actif={grp}
            choisir={(g) => router.replace(`${chemin}?groupe=${g}`, { scroll: false })}
          />
        }
      >
        <AnneeSelecteur annees={annees} annee={effAnnee} onChange={changerAnnee} />
        {visibleTris.length > 0 && (
          <OngletsRail etiquette={t("planning.barre.trimestre")} onglets={ongletsDePeriode(visibleTris, unpublishedTris)} actif={effTri} choisir={setTri} />
        )}
        {/* Un planning non lu ne se publie pas : l'état annoncé ne pourrait pas partir avec. */}
        {canPublish && effTri && aVenir && (lue || !unpublishedTris.includes(effTri)) && (
          <BoutonPublication
            key={`${planning.key}_${effAnnee}_${effTri}`}
            planningKey={planning.key}
            planningLabel={planning.label}
            annee={effAnnee}
            tri={effTri}
            publie={!unpublishedTris.includes(effTri)}
            onChange={(published, notified) => {
              setPubByGrp((prev) => ({ ...prev, [`${grp}_${effAnnee}`]: published }))
              if (published.includes(effTri) && notified) setPublication((avant) => ({ id: idTrimestre(planning.key, effAnnee, effTri), n: (avant?.n ?? 0) + 1 }))
            }}
          />
        )}
        <FiltreDeNom filtre={filtre} couleur={color} />
      </BarreDeGrille>

      <StaleBanner show={stale} illisible={illisible(...sources) || app.illisible} onReessayer={() => { charger(); app.relire() }} />
      {refusTardif && <RefusDeGrille motif={refusTardif.motif} planning={refusTardif.planning} />}
      <BandeauAnnee
        annee={effAnnee}
        brouillon={brouillon}
        dimanches={brouillon && definition.dates === "dimanches" ? dimanchesDe(effAnnee).length : null}
      />

      <PlanningGrille
        key={definition.key}
        definition={definition}
        lignesDuPlanning={rows}
        periode={`${effTri} ${effAnnee}`}
        filtre={filtre}
        lignes={lignes}
        peutModifier={peutModifier}
        lue={lue}
        // Écrites dans ce groupe : ses lignes les gardent quand on passe à un autre et qu'on revient.
        onEcrit={(date, valeurs) => setRows((r) => avecCases(definition, r, date, valeurs))}
        onRefusTardif={(motif) => setRefusTardif({ motif, planning: planning.label })}
        datesDansLApp={datesDansLApp}
        comptes={comptes}
        absenceDe={absenceDe}
        groupe={groupe}
        casesEcrites={ecrites}
        // PG34 : un trimestre que les membres voient (publié, en cours ou passé) ; jamais un brouillon.
        prevenir={peutPrev && !loading && effTri && triVisibilitiesAnnee(effAnnee, anneeCourante, pubByGrp[`${grp}_${effAnnee}`] ?? [], getCurrentTri(), false).some((v) => v.tri === effTri && v.visible)
          ? { planning, annee: effAnnee, tri: effTri, trimestre: trimestre(effTri, effAnnee), publication }
          : undefined}
        dimanchesSpeciaux={dimanchesSpeciaux(interfranco, intergroupe)}
        // P7 : les responsables du planning et les admins exportent (Q13).
        exporter={voitBrouillon ? { annee: effAnnee, rang: Number(effTri.slice(1)) || 1, tout: isAdminUser(user) } : undefined}
      />
    </div>
  )
}

// Back-office coupé (lot 18) : le tableau d'avant, lu dans le Sheet seul.
// `useSearchParams` se lit sous une frontière Suspense.
function GroupesPageSousSuspense() {
  return <Suspense><GroupesPage /></Suspense>
}

export default BACK_OFFICE ? GroupesPageSousSuspense : AncienTableau

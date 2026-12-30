"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { PlanningGrille } from "@/components/planning/PlanningGrille"
import { getCurrentEddPeriode, EDD_PERIODES, EDD_CLASSES } from "@/lib/planning/utils"
import { AnneeSelecteur } from "@/components/planning/AnneeSelecteur"
import { OngletsRail } from "@/components/layout/Onglets"
import { BarreDeGrille, FiltreDeNom, compterCasesVides, useFiltreNom } from "@/components/planning/BarreDeGrille"
import { BandeauAnnee } from "@/components/planning/BandeauAnnee"
import { EDD_FALLBACK } from "@/lib/planning/data"
import { fetchEDD, periodeEdd } from "@/lib/planning/sheets"
import { CLES_EDD, GRILLES_EDD, anneeRemplie, avecCases, anneesDuPlanning, dimanchesDe, lignesDeLAnnee, lignesSimples } from "@/lib/planning/grilles"
import { StaleBanner } from "@/components/planning/StaleBanner"
import { RefusDeGrille } from "@/components/planning/RefusDeGrille"
import type { MotifDuRefus } from "@/lib/planning/grilleAffichage"
import { useLectures } from "@/lib/planning/useLectures"
import { nbEchecs } from "@/lib/planning/lectures"
import { useGrilleApp } from "@/lib/planning/useGrilleApp"
import { useProfile } from "@/lib/firebase/users"
import { canEditPlanning, isAdminUser } from "@/lib/access"
import { PLANNING_COLORS } from "@/lib/serviceColors"
import type { EddDataStructure, EddPeriode, EddClasse } from "@/lib/planning/utils"
import { BACK_OFFICE } from "@/lib/backOffice"
import { useGestionPlanning } from "@/lib/planning/gestion"
import { AncienTableau } from "./AncienTableau"

// EDD : une grille par classe (中班, 大班, 高班), cinq cases par dimanche,
// remplie dans l'app depuis le 19/09/2026 (lot 17, G6) par qui a le droit sur
// la classe ; la période se choisit comme avant.

const COLOR = PLANNING_COLORS.edd
const PERIODE_KEYS = ["p1", "p2", "p3", "p4", "p5", "p6"] as const

function EddPage() {
  const { t } = useTranslation()
  const { user, profile } = useProfile()
  const [eddData, setEddData] = useState<EddDataStructure>(EDD_FALLBACK)
  const [periode, setPeriode] = useState<EddPeriode>(getCurrentEddPeriode())
  const [classe, setClasse] = useState<EddClasse>("中班")
  const [loading, setLoading] = useState(true)

  const { suivre, lue: lues, illisible } = useLectures()
  const [stale, setStale] = useState(false)
  const charger = useCallback(() => {
    const avant = nbEchecs("EDD")
    void suivre(Object.values(CLES_EDD), () => fetchEDD().then(d => { setEddData(d); setStale(nbEchecs("EDD") > avant) })).finally(() => setLoading(false))
  }, [suivre])
  useEffect(() => { charger() }, [charger])

  const definition = GRILLES_EDD.find((g) => g.sousTitre === classe) ?? GRILLES_EDD[0]
  const gestion = useGestionPlanning()
  const filtre = useFiltreNom()
  const peutModifier = gestion && canEditPlanning(user, profile, definition.key)
  const app = useGrilleApp(definition.key, peutModifier)
  const { datesDansLApp, comptes, absenceDe } = app
  const lue = lues(definition.key) && app.lue
  const [refusTardif, setRefusTardif] = useState<{ motif: MotifDuRefus; planning: string } | null>(null)
  // Lot U2 : `fetchEDD` range par période sans regarder l'année ; la page
  // reprend toutes les lignes de la classe et garde l'année choisie.
  const anneeCourante = new Date().getFullYear()
  const [annee, setAnnee] = useState(anneeCourante)
  const toutes = Object.values(eddData).flatMap((p) => p.classes?.[classe] ?? [])
  const annees = anneesDuPlanning(anneeCourante, peutModifier || anneeRemplie(toutes, anneeCourante + 1))
  const effAnnee = annees.includes(annee) ? annee : anneeCourante
  const rows = lignesDeLAnnee(definition, effAnnee, toutes).filter((r) => periodeEdd(r[0]) === periode)
  const suivante = effAnnee > anneeCourante && peutModifier
  const lignes = lignesSimples(rows)
  const libellePeriode = `${t(`planning.edd.${PERIODE_KEYS[EDD_PERIODES.indexOf(periode)]}`)} ${effAnnee}`

  /** Les cases écrites restent dans les lignes de leur classe quand on passe à une autre et qu'on revient. */
  const garder = (date: string, valeurs: Readonly<Record<string, string>>) => setEddData((d) => {
    const p = periodeEdd(date)
    const avant = d[p] ?? { label: p, classes: {} }
    return { ...d, [p]: { ...avant, classes: { ...avant.classes, [classe]: avecCases(definition, avant.classes[classe] ?? [], date, valeurs) } } }
  })

  return (
    <div className="max-w-full space-y-4 mx-auto">
      {/* Agencement v18 (B7, R4) : la classe (une vue) et la période en rail, dans la rangée. */}
      <BarreDeGrille
        titre={t("planning.pages.edd")}
        couleur={COLOR}
        detail={libellePeriode}
        sousTitreBO={[t("planning.pages.edd"), classe, lue && t("planning.barre.casesVidesPeriode", { count: compterCasesVides(definition, lignes) })].filter(Boolean).join(" · ")}
        chargement={loading}
        vues={
          <OngletsRail etiquette={t("planning.barre.classe")} onglets={EDD_CLASSES.map((c) => ({ id: c, label: c }))} actif={classe} choisir={(c) => setClasse(c as EddClasse)} />
        }
      >
        <AnneeSelecteur
          annees={annees}
          annee={effAnnee}
          onChange={(a) => { setAnnee(a); setPeriode(a === anneeCourante ? getCurrentEddPeriode() : EDD_PERIODES[0]) }}
        />
        <OngletsRail
          etiquette={t("planning.barre.periode")}
          onglets={EDD_PERIODES.map((p, i) => ({ id: p, label: t(`planning.edd.${PERIODE_KEYS[i]}`) }))}
          actif={periode}
          choisir={(p) => setPeriode(p as EddPeriode)}
        />
        <FiltreDeNom filtre={filtre} couleur={COLOR} />
      </BarreDeGrille>

      <StaleBanner show={stale} illisible={illisible(definition.key) || app.illisible} onReessayer={() => { charger(); app.relire() }} />
      {refusTardif && <RefusDeGrille motif={refusTardif.motif} planning={refusTardif.planning} />}
      <BandeauAnnee annee={effAnnee} brouillon={false} dimanches={suivante ? dimanchesDe(effAnnee).length : null} />

      <PlanningGrille
        key={definition.key}
        definition={definition}
        lignesDuPlanning={toutes}
        periode={libellePeriode}
        filtre={filtre}
        lignes={lignes}
        peutModifier={peutModifier}
        lue={lue}
        onEcrit={garder}
        onRefusTardif={(motif) => setRefusTardif({ motif, planning: definition.label })}
        datesDansLApp={datesDansLApp}
        comptes={comptes}
        absenceDe={absenceDe}
        exporter={peutModifier ? { annee: effAnnee, rang: EDD_PERIODES.indexOf(periode) + 1, tout: isAdminUser(user) } : undefined}
      />
    </div>
  )
}

// Back-office coupé (lot 18) : le tableau d'avant, lu dans le Sheet seul.
export default BACK_OFFICE ? EddPage : AncienTableau

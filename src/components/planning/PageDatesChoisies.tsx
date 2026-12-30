"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { PlanningGrille } from "@/components/planning/PlanningGrille"
import { AnneeSelecteur } from "@/components/planning/AnneeSelecteur"
import { AjouterDate, DateDejaPrise } from "@/components/planning/AjouterDate"
import { StaleBanner } from "@/components/planning/StaleBanner"
import { oublierGrille } from "@/lib/planning/grille"
import { nbEchecs, nomGrille } from "@/lib/planning/lectures"
import { useLectures } from "@/lib/planning/useLectures"
import { BarreDeGrille, FiltreDeNom, compterCasesVides, useFiltreNom } from "@/components/planning/BarreDeGrille"
import { PREMIERE_ANNEE_APP, anneesDuPlanning, avecCases, dimanchesDe, lignesDeLAnnee, lignesSimples, type DefinitionGrille } from "@/lib/planning/grilles"
import { useGrilleApp } from "@/lib/planning/useGrilleApp"
import { poserDate } from "@/lib/firebase/planningGrille"
import { noterChangement } from "@/lib/firebase/planningHistorique"
import { historyAuthor } from "@/lib/firebase/setlistHistory"
import { useProfile } from "@/lib/firebase/users"
import { canEditPlanning, isAdminUser } from "@/lib/access"
import { useGestionPlanning } from "@/lib/planning/gestion"

// Interfranco et Intergroupe (lot 17, G6 ; lot U2, P2) : une page par service,
// toute l'année affichée, sans publication par trimestre. Les dates se
// choisissent (Q3) : dès 2027, le responsable pose ses dimanches — jamais un
// dimanche que l'autre service a déjà pris (Q5) — et peut en retirer un posé
// par erreur (Q10). Avant 2027, le Sheet porte les dates.

export function PageDatesChoisies({ definition, autre: definitionAutre, lire, lireAutre }: {
  definition: DefinitionGrille
  /** Le planning : grille de l'app et Sheet réunis (`fetchInterfranco`…). */
  lire: () => Promise<string[][]>
  /** L'autre service : un dimanche qu'il tient n'est pas proposé. */
  autre: DefinitionGrille
  lireAutre: () => Promise<string[][]>
}) {
  const { t } = useTranslation()
  const { user, profile } = useProfile()
  const [rows, setRows] = useState<string[][]>([])
  const [autre, setAutre] = useState<string[][]>([])
  const [loading, setLoading] = useState(true)
  // Lot U6, B2 : on remplit au Back-Office ; dans l'App, la page se lit.
  const gestion = useGestionPlanning()
  const filtre = useFiltreNom()
  const peutModifier = gestion && canEditPlanning(user, profile, definition.key)
  const app = useGrilleApp(definition.key, peutModifier)
  const { datesDansLApp, comptes, absenceDe } = app
  const { suivre, lue: lues, illisible } = useLectures()
  const lue = lues(definition.key) && app.lue

  // Une relecture ratée ne vide pas l'écran : les lignes déjà lues restent, le bandeau dit qu'elles sont à relire.
  const recharger = useCallback(() => suivre([definition.key], async () => {
    const avant = nbEchecs(nomGrille(definition.key))
    const r = await lire()
    const rate = nbEchecs(nomGrille(definition.key)) > avant
    setRows((vues) => (rate && vues.length ? vues : r))
  }), [suivre, definition, lire])
  const chargerAutre = useCallback(() => suivre([definitionAutre.key], () => lireAutre().then(setAutre)), [suivre, definitionAutre, lireAutre])
  useEffect(() => {
    void recharger().finally(() => setLoading(false))
    void chargerAutre()
  }, [recharger, chargerAutre])

  // Q4 : sans publication, l'année suivante se voit dès sa première date posée ;
  // le responsable la voit d'office, pour y poser ses dimanches.
  const anneeCourante = new Date().getFullYear()
  const [annee, setAnnee] = useState(anneeCourante)
  const annees = anneesDuPlanning(anneeCourante, peutModifier || lignesDeLAnnee(definition, anneeCourante + 1, rows).length > 0)
  const effAnnee = annees.includes(annee) ? annee : anneeCourante
  const lignes = lignesDeLAnnee(definition, effAnnee, rows)
  const dansLApp = effAnnee >= PREMIERE_ANNEE_APP
  const periode = t("planning.grille.periodeAnnee", { annee: effAnnee })

  const pris = new Set([...lignes, ...lignesDeLAnnee(definition, effAnnee, autre)].map((r) => r[0]))
  const proposes = dimanchesDe(effAnnee).filter((d) => !pris.has(d))

  async function ajouter(date: string) {
    // L'autre service a pu prendre ce dimanche depuis l'ouverture de la page : ses dates se relisent juste avant.
    const avant = nbEchecs(nomGrille(definitionAutre.key))
    oublierGrille(definitionAutre.key)
    const aJour = await lireAutre()
    if (nbEchecs(nomGrille(definitionAutre.key)) > avant) throw new Error("Dates de l'autre service illisibles")
    setAutre(aJour)
    if (aJour.some((r) => r[0] === date)) throw new DateDejaPrise(t(definitionAutre.i18nTitre))
    const auteur = historyAuthor(profile)
    await poserDate(definition, date, auteur?.name ?? "")
    if (auteur) await noterChangement(definition.key, auteur, { kind: "dimanche", date, retire: false })
    setRows((r) => avecCases(definition, r, date, {}))
    await recharger()
  }

  return (
    <div className="max-w-full space-y-4 mx-auto">
      {/* Agencement v18 (A2, B7) : la rangée de la grille ; toute l'année, l'année seule en rail. */}
      <BarreDeGrille
        titre={t(definition.i18nTitre)}
        couleur={definition.couleur}
        detail={periode}
        // Le nom du planning est dans la pastille active de la rangée : pas de second nom en sous-titre.
        sousTitreBO={lue ? t("planning.barre.casesVidesAnnee", { count: compterCasesVides(definition, lignesSimples(lignes)) }) : undefined}
        chargement={loading}
      >
        <AnneeSelecteur annees={annees} annee={effAnnee} onChange={setAnnee} />
        <FiltreDeNom filtre={filtre} couleur={definition.couleur} />
      </BarreDeGrille>

      <StaleBanner
        show={false}
        illisible={illisible(definition.key, ...(peutModifier ? [definitionAutre.key] : [])) || app.illisible}
        onReessayer={() => { void recharger(); void chargerAutre(); app.relire() }}
      />
      {/* Les dimanches libres ne se connaissent qu'une fois les deux services lus. */}
      {peutModifier && dansLApp && lue && lues(definitionAutre.key) && <AjouterDate annee={effAnnee} dimanches={proposes} onAjouter={ajouter} />}

      <PlanningGrille
        definition={definition}
        lignesDuPlanning={rows}
        periode={periode}
        filtre={filtre}
        lignes={lignesSimples(lignes)}
        peutModifier={peutModifier}
        lue={lue}
        onEcrit={(date, valeurs) => setRows((r) => avecCases(definition, r, date, valeurs))}
        datesDansLApp={datesDansLApp}
        comptes={comptes}
        absenceDe={absenceDe}
        exporter={peutModifier ? { annee: effAnnee, rang: 1, tout: isAdminUser(user) } : undefined}
        vide={dansLApp ? t("planning.annee.aucun", { annee: effAnnee }) : undefined}
        retrait={{ libelle: t("planning.annee.retirer"), onRetire: (date) => { setRows((r) => r.filter((x) => x[0] !== date)); void recharger() } }}
      />
    </div>
  )
}

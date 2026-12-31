"use client"

import { langueCourte } from "@/lib/utils/formatDate";
import { Fragment, useEffect, useId, useInsertionEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent, type ReactNode } from "react"
import { ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Copy, Lock, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { useConfirmer } from "@/components/layout/Confirmer"
import { MenuActions } from "@/components/layout/MenuActions"
import { currentSundayStr, fdFullL, fdShort, getAnnee, getMois, moisName } from "@/lib/planning/utils"
import { PREMIERE_ANNEE_APP, type ColonneGrille, type DefinitionGrille, type LigneGrille } from "@/lib/planning/grilles"
import { colonneDe, doitSemer, motifDuRefus, sansCompteDe, styleCase, type MotifDuRefus } from "@/lib/planning/grilleAffichage"
import { enFile } from "@/lib/planning/file"
import { repetitionReconnue } from "@/lib/planning/sheets"
import { DimancheChange, ecrireCases, retirerDate } from "@/lib/firebase/planningGrille"
import { relireDimanches, type DimancheLu } from "@/lib/planning/grille"
import { annoncerRefusTardif } from "@/lib/planning/refusTardif"
import { noterChangements } from "@/lib/firebase/planningHistorique"
import { historyAuthor } from "@/lib/firebase/setlistHistory"
import { useProfile } from "@/lib/firebase/users"
import { colonneDePersonnes, periodeAbsence, propositions, propositionsReliees, type CompteDuPlanning } from "@/lib/planning/choisir"
import type { Absence } from "@/types/absence"
import type { OrganigrammeGroupe } from "@/types/groupe"
import { normalizeName, splitNames } from "@/lib/planning/names"
import { canRetirerDate, colonnesModifiables } from "@/lib/access"
import { ExportModele, type ExportPlanning } from "./ExportModele"
import { ChoisirNom, useOrdinateur } from "./ChoisirNom"
import { DansLEnTete, useDateDemandee, type FiltreNom } from "./BarreDeGrille"
import { useGestionPlanning } from "@/lib/planning/gestion"
import { NAVIGATION_2 } from "@/lib/navigation2"
import { Switch } from "@/components/ui/switch"
import { datesApres, enTexteTabule, lireCollage, parDimanche, planCollage, planRemplir, type CaseGeste } from "@/lib/planning/gestes"
import { BanniereGeste, BarreCollage, BarreSelection } from "./BanniereGeste"
import { useClavier, useSelectionGrille, type Poignees } from "./useSelectionGrille"
import { FenetreCopie } from "./FenetreCopie"
import { useHistoriqueGrille } from "./hooks/useHistoriqueGrille"
import { useCopiePrecedent } from "./hooks/useCopiePrecedent"
import { PrevenirChangements, usePrevenir, type PrevenirProp } from "./PrevenirChangements"
import { couleurSombre, styleTexteService } from "@/lib/couleurSombre"
import { useFonduLateral } from "@/hooks/useFonduLateral"
import { compter } from "@/lib/usage"
import { EtatVide } from "@/components/layout/EtatVide"
import { TOUCHER_44 } from "@/lib/toucher44"
import { enComposition } from "@/lib/enComposition"
import { GrilleEnTete } from "./GrilleEnTete"
import { GrilleCelluleDate } from "./GrilleCelluleDate"
import { GrilleHistorique } from "./GrilleHistorique"
import { RefusDeGrille } from "./RefusDeGrille"
import { CarteDimanche, LigneDeCarte, ZONE_CASE, ouvrirLaCase } from "./GrilleCarte"

// Grille d'un planning rempli dans l'app (lot 17, docs/spec-planning-grille.md).
// Table sur ordinateur et tablette — colonne des dates FIGÉE au défilement
// horizontal (11 colonnes ne tiennent pas dans une page) —, une carte par
// dimanche sur téléphone (T2). Grille CONTINUE avec « Voir plus tôt / plus
// tard » : les pilules de trimestre ont disparu, mais la publication par
// trimestre est appliquée ligne par ligne en amont (lignesPubliees, D7).
//
// `PlanningTable` reste intact : il sert sept autres onglets (D9). Ce composant
// lui reprend ce qui a fait ses preuves — « Mon prénom » mémorisé sur
// l'appareil, « Mes dates », séparateurs de mois, pastille « Cette semaine »,
// badge de date, cartes sur téléphone.

interface PlanningGrilleProps {
  definition: DefinitionGrille
  /** Lignes déjà filtrées par la publication (lignesPubliees). */
  lignes: LigneGrille[]
  /** La personne peut-elle remplir les cases ? (canEditPlanning, au Back-Office seulement :
   *  lot U6, B2, Q14). Si oui, la grille s'ouvre directement en modification. */
  peutModifier: boolean
  /** La grille de l'app a répondu, pour les lignes affichées comme pour `datesDansLApp` (`useSheet`, `useLectures`,
   *  `useGrilleApp`). Sinon elle se lit mais ne se modifie pas : une case vide à l'écran porte peut-être un nom. */
  lue: boolean
  /** Dimanches déjà écrits dans la grille de l'app — les autres viennent du Sheet. */
  datesDansLApp: readonly string[]
  /** Les comptes, pour « Choisir » (lot U2, P9 ; remplace l'autocomplétion D12). */
  comptes: readonly CompteDuPlanning[]
  /** SC3 (congés et absences) : l'absence d'un nom de planning à une date, pour qui fait les plannings ; absent, « Choisir » et les cases ne changent pas. */
  absenceDe?: (nom: string, date: string) => Absence | null
  /** Lot 2 (OG-F) : l'organigramme du groupe dont c'est le planning (page des groupes, Back-Office) : « Choisir » propose d'abord les titulaires du rôle relié à la colonne (OG29), et l'en-tête d'une colonne reliée porte l'icône de lien (OG31). */
  groupe?: OrganigrammeGroupe
  /** Badge optionnel à côté de la date (Sainte Cène), comme PlanningTable. */
  dateBadge?: (row: string[], allRows: string[][]) => ReactNode
  /** Période affichée (le trimestre choisi par la page), reprise par l'export. */
  periode: string
  /** « Mon prénom » et « Mes dates », tenus par la page et affichés dans la rangée de la grille
   *  (`BarreDeGrille`, agencement v18) : deux grilles d'une page (Campus) suivent le même. */
  filtre: FiltreNom
  /** Le nom de la grille quand la page en montre plusieurs (Campus : Matin, Soir). */
  legende?: string
  /** Lot U2 (Q5) : date → service (Interfranco, Intergroupe) qui tient ce
   *  dimanche, tiré de sa grille (`dimanchesSpeciaux`). La présidence affiche ce
   *  nom, non modifiable, et l'export le porte ; il n'est jamais recopié dans le
   *  document du groupe. */
  dimanchesSpeciaux?: Readonly<Record<string, string>>
  /** Lot U2, P7 : « Exporter (modèle du Sheet) », pour les responsables du
   *  planning (qui remplit, qui publie) et les admins (Q13) ; absent = pas d'export. */
  exporter?: ExportPlanning
  /** Texte d'une période sans ligne (« Aucun dimanche posé pour 2027. ») ;
   *  absent : « Planning à venir ». */
  vide?: string
  /** Lot U2 (Q10) : planning à dates choisies (Interfranco, Intergroupe,
   *  Campus). En modification, une date de l'année de l'app se retire, après
   *  confirmation (canRetirerDate) ; la page relit alors ses lignes. */
  retrait?: { libelle: string; onRetire: (date: string) => void }
  /** Des cases écrites pour de bon : la page met à jour ses lignes, gardées quand la grille est démontée (Groupes, EDD). */
  onEcrit?: (date: string, valeurs: Readonly<Record<string, string>>) => void
  /** Lot 3 (PG10) : toutes les lignes du planning, toutes années, d'où se tire « le dimanche
   *  précédent » ; absent : les seules lignes affichées. */
  lignesDuPlanning?: readonly string[][]
  /** Lot 3 (PG33 à PG47) : le trimestre affiché est publié et la personne peut prévenir des changements
   *  (`peutPrevenir`, pas `peutModifier`) : bannière, points et feuille. Absent : rien de tout cela. */
  prevenir?: PrevenirProp
  /** Les cases écrites dans l'app (`date|clé`, `useGrilleApp`) : seules celles-ci peuvent être « changées » (PG38). */
  casesEcrites?: ReadonlySet<string>
  /** Une case que la page gère elle-même (le petit déj : des lignes à part, `petitDej/{id}`). */
  casesAPart?: { ouverte: (date: string, c: ColonneGrille) => boolean; rendre: (date: string, c: ColonneGrille) => ReactNode }
}

const AVEC_SURVOL = "(hover: hover)"
const suivreSurvol = (rappel: () => void) => {
  const mq = window.matchMedia(AVEC_SURVOL)
  mq.addEventListener("change", rappel)
  return () => mq.removeEventListener("change", rappel)
}
/** Le pointeur peut-il survoler ? Oui : la pastille « Copier le … » ; non : le « ⋯ » du dimanche. */
const useSurvol = () => useSyncExternalStore(suivreSurvol, () => window.matchMedia(AVEC_SURVOL).matches, () => false)

/** Ce que le dernier geste a fait (PG6) : sa phrase, ses notes, et les cases à remettre (Annuler). */
type DernierGeste = { texte: string; notes: string[]; cases: CaseGeste[]; sansCompte?: string[] }

/** Une écriture partie sans réponse, et que la relecture n'a pas pu départager. */
class SortInconnu extends Error {}

/** Un collage qui remplace des noms, en attente de « Coller » (PG29) : rien n'est encore écrit. */
type Collage = { cases: CaseGeste[]; remplace: number; notes: string[] }


/** Le rond « ‹ » « › » du bord de la grille (plannings-1) : 28 px dessinés, cible de 44 px, pointeur fin seulement. */
const rondDefilement =
  "absolute top-[5px] z-20 hidden h-7 w-7 items-center justify-center rounded-full bg-secondary text-foreground [@media(pointer:fine)]:flex after:absolute after:left-1/2 after:top-1/2 after:h-11 after:w-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']"

export function PlanningGrille({
  definition,
  lignes,
  peutModifier: peutRemplir,
  lue,
  datesDansLApp,
  comptes,
  absenceDe,
  groupe,
  dateBadge,
  periode,
  filtre,
  legende,
  dimanchesSpeciaux,
  exporter,
  vide,
  retrait,
  onEcrit,
  lignesDuPlanning,
  prevenir: prevenirDemande,
  casesEcrites,
  casesAPart,
}: PlanningGrilleProps) {
  const { t, i18n } = useTranslation()
  const confirmer = useConfirmer()
  const { user, profile } = useProfile()
  const couleur = definition.couleur
  const sun = currentSundayStr()
  // Agencement v18 (A2) : dans l'App, la grille en carte, en-tête gris, la couleur du service sur
  // les dates seulement ; au Back-Office, l'en-tête de couleur de la planche `v18-bo-planning-a`.
  const app = !useGestionPlanning()

  // Lot U6, B2 (Q14, question 5 de U2) : plus de bouton « Modifier » ; qui peut remplir
  // la grille (au Back-Office) l'a directement en modification, les cases « Choisir ».
  const peutModifier = peutRemplir && lue
  // Une grille non lue n'a pas de « changements » : elle les compterait contre des cases vides.
  const prevenir = lue ? prevenirDemande : undefined
  const mode: "lecture" | "edition" = peutModifier ? "edition" : "lecture"
  const [modifs, setModifs] = useState<Record<string, string>>({})
  const [edition, setEdition] = useState<{ date: string; cle: string; valeur: string } | null>(null)
  // « Choisir » ouvert sur une case de personne (P9) ; la case cliquée pose le menu.
  const [choix, setChoix] = useState<{ l: LigneGrille; c: ColonneGrille; ancre: DOMRect } | null>(null)
  const [refus, setRefus] = useState<"" | MotifDuRefus>("")
  const [enregistre, setEnregistre] = useState(false)
  const { histoOuvert, setHistoOuvert, entrees, histoIllisible, rechargerHistorique } = useHistoriqueGrille(definition)
  // Dimanches semés pendant la séance : leur document n'existait pas encore.
  const semes = useRef(new Set<string>())
  // Ce que le serveur a confirmé pendant la séance, par case : ce qui se remet à l'écran après un refus.
  const confirmees = useRef(new Map<string, string>())
  // La dernière valeur demandée par case : le refus d'une écriture déjà remplacée ne se dit pas, la suivante tranchera.
  const voulues = useRef(new Map<string, string>())
  const monte = useRef(false)
  useEffect(() => { monte.current = true; return () => { monte.current = false } }, [])
  const [geste, setGeste] = useState<DernierGeste | null>(null)
  // Une écriture de geste est en cours : la grille est inerte (pastille, ⋯, Choisir, clavier) jusqu'à la fin.
  const [enCours, setEnCours] = useState(false)
  const enCoursRef = useRef(false)
  const fini = useRef(false)
  const survol = useSurvol()
  const [collage, setCollage] = useState<Collage | null>(null)
  // Un refus qui n'a rien écrit (collage ou ⌫ sans case à écrire) : il se dit, sans toucher à l'« Annuler » du dernier geste.
  const [avis, setAvis] = useState<string[]>([])
  const enveloppe = useRef<HTMLDivElement>(null)
  // Aide clavier derrière un « ? » (BO11) : fermée au départ, Échap la ferme et rend le focus au bouton.
  const [aideOuverte, setAideOuverte] = useState(false)
  const boutonAide = useRef<HTMLButtonElement>(null)
  const idAide = useId()
  const poignees = useRef<Poignees>(null as unknown as Poignees)
  const [posBarre, setPosBarre] = useState<CSSProperties | null>(null)
  const clavier = useClavier()

  const { mesDates, aUnNom, estMoi } = filtre

  // Un autre planning, une autre période : les cases du dernier geste ne sont plus sous les yeux (PG7).
  const [grilleVue, setGrilleVue] = useState({ cle: definition.key, periode })
  if (grilleVue.cle !== definition.key || grilleVue.periode !== periode) {
    setGrilleVue({ cle: definition.key, periode })
    setGeste(null); setCollage(null); setAvis([])
  }
  // La même, lue par un geste qui finit : `grilleVue` y serait celle de son départ.
  const grilleMontree = useRef("")
  useInsertionEffect(() => { grilleMontree.current = `${definition.key}|${periode}` }, [definition.key, periode])

  /** La présidence d'un dimanche d'Interfranco ou d'Intergroupe : le nom du service. */
  const imposee = (date: string, c: ColonneGrille) =>
    c.cle === "presidence" ? dimanchesSpeciaux?.[date] : undefined

  const valeur = (date: string, c: ColonneGrille, row: string[]) =>
    imposee(date, c) ?? modifs[`${date}|${c.cle}`] ?? row[c.index] ?? ""

  /** La ligne telle qu'elle est affichée (modifications locales comprises). */
  const ligneAffichee = (l: LigneGrille) => {
    const row = [...l.row]
    for (const c of definition.colonnes) row[c.index] = valeur(l.row[0], c, l.row)
    return row
  }

  /** La ligne à recopier (« semer ») : les valeurs confirmées, sans saisie en attente ni présidence imposée,
   *  dont la marque n'entre jamais dans le document du groupe. */
  const ligneASemer = (l: LigneGrille) => {
    const row = [...l.row]
    for (const c of definition.colonnes) row[c.index] = auServeur(l.row[0], c.cle)
    return row
  }

  /** Toutes les lignes du planning par date : les lignes affichées l'emportent sur celles de la page. */
  const lignesParDate = new Map<string, string[]>()
  for (const row of lignesDuPlanning ?? []) lignesParDate.set(row[0], row)
  for (const l of lignes) lignesParDate.set(l.row[0], l.row)
  const datesDuPlanning = [...lignesParDate.keys()].sort()

  /** La valeur affichée d'une case, par date et clé de colonne (gestes, PG3). */
  const lireCase = (date: string, cle: string) => {
    const c = colonneDe(definition, cle)
    return c ? valeur(date, c, lignesParDate.get(date) ?? []) : ""
  }
  /** Lot AO (B) : le référent Régie ne remplit que Sono, Sono Live et PPT (`colonnesModifiables` rend alors
   *  une liste). Ses autres colonnes restent en lecture. Et une date encore au Sheet n'est pas la sienne : la
   *  première écriture recopierait toutes les colonnes (« semer »), la règle la refuserait. */
  const seulesColonnes = (() => {
    const m = colonnesModifiables(user, profile, definition.key)
    return Array.isArray(m) ? (m as readonly string[]) : null
  })()
  const caseOuverte = (date: string, c: ColonneGrille) =>
    !c.lectureSeule &&
    (!seulesColonnes ||
      (seulesColonnes.includes(c.cle) && (getAnnee(date) >= PREMIERE_ANNEE_APP || datesDansLApp.includes(date))))
  /** Une case qu'un geste n'écrit jamais : présidence imposée, colonne en lecture seule (PG2). */
  const verrou = (date: string, cle: string) => {
    const c = colonneDe(definition, cle)
    return !c || !caseOuverte(date, c) || !!imposee(date, c)
  }

  // La page donne les lignes du trimestre choisi (demande de Timothée du
  // 18/09/2026 : « L'affichage du planning doit être affiché trimestre par
  // trimestre ») : la grille n'a plus de fenêtre à elle.
  // Navigation 2.0 (E2) : « Seulement mes dates » s'éteint seul quand la période n'a aucune de mes dates.
  const nav2 = NAVIGATION_2 && app
  const mesLignes = aUnNom ? lignes.filter((l) => definition.colonnes.some((c) => estMoi(valeur(l.row[0], c, l.row)))) : []
  // C9 (docs/spec-corrections-app-installee.md, B5) : « Voir dans le planning » demande une date (`?date=`). Si
  // « Seulement mes dates » la retirait de la page, le filtre est levé pour cette visite, sans changer le réglage
  // retenu ; la personne le rallume d'un toucher.
  const dateDemandee = useDateDemandee()
  const [filtreRepris, setFiltreRepris] = useState(false)
  const demandeeCachee = !filtreRepris && !!dateDemandee
    && lignes.some((l) => l.row[0] === dateDemandee) && !mesLignes.some((l) => l.row[0] === dateDemandee)
  const filtreActif = mesDates && aUnNom && (!nav2 || mesLignes.length > 0) && !demandeeCachee
  const auTrimestre = /^T\d/.test(periode ?? "")
  const affichees = filtreActif ? mesLignes : lignes
  /** Navigation 2.0 (E2) : une case à remplir d'un dimanche à venir (ni optionnelle, ni remplie ailleurs) se dit en rouge. */
  const aRemplir = (date: string, c: ColonneGrille, row: string[]) =>
    nav2 && lue && mode === "lecture" && date >= sun && !c.optionnelle && !c.lectureSeule && !valeur(date, c, row).trim()
  const toutes = lignes.map((l) => l.row)

  // Une colonne optionnelle (Sainte cène) ne s'affiche que si une case de la
  // période la porte — sauf en modification, où il faut pouvoir la remplir.
  const colonnes = definition.colonnes.filter(
    (c) =>
      !c.optionnelle ||
      mode === "edition" ||
      lignes.some((l) => valeur(l.row[0], c, l.row).trim())
  )

  const sansLigne = affichees.length === 0
  const toutBrouillon = !sansLigne && affichees.every((l) => l.nonPublie)

  // `?case=grille|date|cle` (le lien d'une case vide de « À faire ») : la case défile au centre, porte un anneau
  // ~2,5 s et reçoit le focus. Lu dans l'adresse (pas `useSearchParams`, qui veut un Suspense autour de chaque page).
  // Une fois par adresse, quand la case existe (les lignes arrivent du Sheet / de Firestore, donc après le montage).
  const racine = useRef<HTMLDivElement>(null)
  const casesVisees = useRef(new Set<string>())
  useEffect(() => {
    const visee = new URLSearchParams(window.location.search).get("case")
    if (!visee || casesVisees.current.has(visee)) return
    const [grille, date, cle] = visee.split("|")
    if (grille !== definition.key || !date || !cle) return
    const vu = (el: Element) => el.getClientRects().length > 0
    // La grille et les cartes sont toutes deux dans le DOM (l'une masquée par CSS) : on prend celle qu'on voit.
    const cible = [...(racine.current?.querySelectorAll<HTMLElement>(`[data-case="${date}|${cle}"]`) ?? [])].find(vu)
      ?? [...(racine.current?.querySelectorAll<HTMLElement>(`[data-date-carte="${date}"]`) ?? [])].find(vu)
    if (!cible) return
    casesVisees.current.add(visee)
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    cible.scrollIntoView({ block: "center", inline: "center", behavior: reduit ? "auto" : "smooth" })
    cible.setAttribute("data-cible", "")
    cible.style.outline = "2px solid hsl(var(--ring))"
    cible.style.outlineOffset = "-2px"
    cible.querySelector<HTMLElement>("[data-ouvrir], button")?.focus({ preventScroll: true })
    // Pas de nettoyage au démontage de l'effet : un rendu de plus ne doit pas effacer l'anneau avant la fin.
    window.setTimeout(() => {
      cible.removeAttribute("data-cible")
      cible.style.outline = ""
      cible.style.outlineOffset = ""
    }, 2500)
  }, [definition.key, lignes.length, sansLigne])

  // C9 : la page s'ouvre sur la date demandée (`?date=`), sinon sur le prochain dimanche, au lieu du début du
  // trimestre. Une fois par planning, période et date ; `?case=` (ci-dessus) garde la main. La ligne vient au milieu
  // de l'écran, sans glisser : c'est l'ouverture de la page, pas un déplacement.
  const placeeSur = useRef("")
  useEffect(() => {
    if (sansLigne || new URLSearchParams(window.location.search).has("case")) return
    const cle = `${definition.key}|${periode ?? ""}|${dateDemandee ?? ""}`
    if (placeeSur.current === cle) return
    const date = dateDemandee
      ? affichees.find((l) => l.row[0] === dateDemandee)?.row[0]
      : affichees.find((l) => l.row[0] >= sun)?.row[0]
    // La date demandée n'est pas (encore) dans la page : les lignes ou le bon trimestre arrivent après.
    if (dateDemandee && !date) return
    placeeSur.current = cle
    // Déjà en tête de page : rien à déplacer.
    if (!date || date === affichees[0].row[0]) return
    const vu = (el: Element) => el.getClientRects().length > 0
    const cible = [...(racine.current?.querySelectorAll<HTMLElement>(`[data-ligne-date="${date}"], [data-date-carte="${date}"]`) ?? [])].find(vu)
    if (!cible) { placeeSur.current = ""; return }
    const placer = () => cible.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" })
    placer()
    cible.setAttribute("data-placee", "")
    // Les lignes prennent leur hauteur après coup (cases à remplir du Back-Office, comptes, absences) : la ligne est
    // replacée tant que la grille change de taille, pendant 3 s au plus et jusqu'au premier geste de la personne.
    const grille = racine.current
    const suivi = grille ? new ResizeObserver(placer) : null
    const GESTES = ["wheel", "touchstart", "pointerdown", "keydown"] as const
    const finir = () => {
      suivi?.disconnect()
      GESTES.forEach((g) => window.removeEventListener(g, finir))
    }
    if (grille) suivi?.observe(grille)
    GESTES.forEach((g) => window.addEventListener(g, finir, { passive: true }))
    window.setTimeout(finir, 3000)
    if (!dateDemandee) return
    cible.style.outline = "2px solid hsl(var(--ring))"
    cible.style.outlineOffset = "-2px"
    window.setTimeout(() => { cible.style.outline = ""; cible.style.outlineOffset = "" }, 2500)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `affichees` est recalculée à chaque rendu : sa longueur et le filtre suffisent
  }, [definition.key, periode, dateDemandee, affichees.length, sansLigne, filtreActif, sun])

  // plannings-1 : l'enveloppe qui défile s'estompe à droite seulement (la colonne Date est collante à gauche) ;
  // les ronds « ‹ » « › » (pointeur fin) et le filet de la colonne Date se lisent dans `defile`.
  const defilement = useFonduLateral<HTMLDivElement>(`${colonnes.length}-${sansLigne}`, { gauche: false })
  const [defile, setDefile] = useState({ gauche: false, droite: false })
  useEffect(() => {
    const el = defilement.current
    if (!el) return
    const maj = () => {
      const gauche = el.scrollLeft > 1
      const droite = el.scrollWidth - el.clientWidth - el.scrollLeft > 1
      setDefile((p) => (p.gauche === gauche && p.droite === droite ? p : { gauche, droite }))
    }
    maj()
    el.addEventListener("scroll", maj, { passive: true })
    const observateur = new ResizeObserver(maj)
    observateur.observe(el)
    return () => {
      el.removeEventListener("scroll", maj)
      observateur.disconnect()
    }
  }, [defilement, colonnes.length, sansLigne])
  const defiler = (sens: 1 | -1) => {
    const el = defilement.current
    if (!el) return
    const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollBy({ left: sens * 0.8 * el.clientWidth, behavior: doux ? "smooth" : "auto" })
  }

  // Prévenir des changements (PG33 à PG47) : les cases changées depuis l'état annoncé (un point chacune).
  const ecritesAppEtSeance = new Set([...(casesEcrites ?? []), ...Object.keys(modifs)])
  const prev = usePrevenir({ prevenir, definition, rows: lignes.map(ligneAffichee), speciaux: dimanchesSpeciaux, ecrites: ecritesAppEtSeance, comptes })
  const aChange = (date: string, cle: string) => prev.points.has(`${date}|${cle}`) || undefined
  const pointChange = (date: string, cle: string) => aChange(date, cle) && (
    <>
      <span aria-hidden data-point className="pointer-events-none absolute right-1 top-1 h-2 w-2 rounded-full bg-orange-500" />
      <span className="sr-only">{t("planning.prevenir.caseChangee")}</span>
    </>
  )

  // SC3.6 (Q10) : un petit mot « absent » à côté du nom, la période en infobulle ; pas de notification.
  const marqueAbsent = (date: string, val: string) => {
    const absence = val ? absenceDe?.(val, date) : null
    return absence && (
      <span title={periodeAbsence(absence, langueCourte(i18n.language))} className="ml-1.5 text-xs text-amber-700 dark:text-amber-400">
        {t("planning.choisir.absentMarque")}
      </span>
    )
  }

  // Copier-coller au clavier (PG22 à PG32) : pointeur fin, tableau, grille en modification.
  const actifClavier = clavier && mode === "edition"
  const datesAffichees = affichees.map((l) => l.row[0])
  const clesAffichees = colonnes.map((c) => c.cle)
  const { sel, plage, choisir: choisirCase, etendre, effacer, surFocus, auDoigt } = useSelectionGrille(datesAffichees, clesAffichees, actifClavier, poignees)
  const datesPlage = plage ? datesAffichees.slice(plage.r0, plage.r1 + 1) : []
  const clesPlage = plage ? clesAffichees.slice(plage.c0, plage.c1 + 1) : []
  useEffect(() => { effacer() }, [definition.key, periode, effacer])

  const { apercu, setApercu, fenetreCopie, copiePour, aideCopie, infobulleCopie, copier, choixDeLaFenetre } =
    useCopiePrecedent({ definition, mode, datesDuPlanning, lireCase, verrou, appliquer, t, langue: i18n.language })
  /** « Remplir vers le bas » pour la case dont « Choisir » est ouvert (PG18, PG19) : null si la case
   *  ne porte pas un seul nom. Les dimanches sont les lignes données à la grille, « Mes dates » ignoré. */
  const remplirPour = () => {
    if (!choix || mode !== "edition" || !caseOuverte(choix.l.row[0], choix.c)) return null
    const date = choix.l.row[0]
    const nom = valeur(date, choix.c, choix.l.row).trim()
    if (!nom || !colonneDePersonnes(choix.c.cle) || splitNames(nom).length > 1 || imposee(date, choix.c)) return null
    return { nom, ...planRemplir({ cle: choix.c.cle, nom, dates: datesApres(lignes.map((l) => l.row[0]), date), lire: lireCase, verrou }) }
  }
  const remplissage = remplirPour()
  // L'aperçu n'est posé que si « Choisir » est un menu : en feuille, elle cacherait la grille (PG20).
  const menuOuvert = useOrdinateur()
  const apercuRemplir = remplissage && menuOuvert ? remplissage.cases : []
  const apercuCopie = [...(apercu ? copiePour(apercu)?.plan.vides ?? [] : []), ...apercuRemplir, ...(collage?.cases ?? [])]
  const casePrevue = (date: string, cle: string) => apercuCopie.find((c) => c.date === date && c.cle === cle)
  /** La case en aperçu (PG14) : le nom qui sera écrit, en gras, dans un cadre en pointillé. */
  const caseOuApercu = (l: LigneGrille, c: ColonneGrille): ReactNode => {
    const prevue = casePrevue(l.row[0], c.cle)
    // En orange quand l'aperçu remplace un nom (PG29).
    return prevue
      ? <span className={`block w-full min-h-8 rounded-md border border-dashed px-1.5 py-1 font-bold ${prevue.avant.trim() ? "border-orange-500 bg-orange-500/15" : ""}`} style={prevue.avant.trim() ? undefined : { borderColor: couleur }}>{prevue.apres}</span>
      : laCase(l, c)
  }

  /** Le « ⋯ » du dimanche (PG15) : tablette, téléphone, et les cartes. */
  const menuCopie = (date: string, compact?: boolean) => {
    const c = copiePour(date)
    if (!c) return null
    return (
      <MenuActions
        compact={compact}
        onOuvert={(ouvert) => setApercu(ouvert ? date : null)}
        actions={[{ label: t("planning.gestes.copierPrecedent"), icone: Copy, aide: aideCopie(c), desactive: !c.offert, onSelect: () => copier(date) }]}
      />
    )
  }
  /** La pastille au survol de la ligne (PG14), dans la cellule de la date du tableau. */
  const pastilleCopie = (date: string) => {
    const c = copiePour(date)
    if (!c?.offert || !c.source) return null
    return (
      <>
      <button
        type="button"
        onClick={() => copier(date)}
        onMouseEnter={() => setApercu(date)}
        onMouseLeave={() => setApercu(null)}
        onFocus={() => setApercu(date)}
        onBlur={() => setApercu(null)}
        title={`${t("planning.gestes.copierPrecedent")}. ${infobulleCopie(c)}`}
        aria-describedby={`copie-aide-${date}`}
        className="mt-1 inline-flex min-h-7 items-center gap-1 rounded-full border border-dashed border-border bg-card px-2 text-xs font-semibold text-foreground opacity-0 transition-opacity hover:bg-secondary focus-visible:opacity-100 group-hover/ligne:opacity-100"
      >
        <Copy className="h-3 w-3" aria-hidden />
        {t("planning.gestes.copierLe", { date: fdShort(c.source, i18n.language) })}
      </button>
      <span id={`copie-aide-${date}`} className="sr-only">{infobulleCopie(c)}</span>
      </>
    )
  }

  const marqueApercu = (date: string, cle: string) => {
    const prevue = casePrevue(date, cle)
    return prevue ? (prevue.avant.trim() && collage?.cases.includes(prevue) ? "remplace" : "") : undefined
  }
  const rangDate = (date: string) => datesAffichees.indexOf(date)
  const dansGeste = (date: string, cle: string) => !!geste?.cases.some((c) => c.date === date && c.cle === cle)
  // plannings-1 : 96 px pour la Date, 84 px par colonne (`<colgroup>` du tableau). Au toucher, 112 px : le « ⋯ » est sur
  // la ligne de la date et « Cette semaine » tient sur une ligne dessous (décision déléguée du 13/11/2026, synthèse C5).
  // À la souris aussi tant que le badge « Cette semaine » est un texte (conteneur sous 960 px, `GrilleCelluleDate`).
  const largeurDate = survol ? "[--largeur-date:112px] [@container(min-width:960px)]:[--largeur-date:96px]" : "[--largeur-date:112px]"

  function commencer(l: LigneGrille, c: ColonneGrille) {
    if (mode !== "edition") return
    fini.current = false
    setEnregistre(false)
    setEdition({ date: l.row[0], cle: c.cle, valeur: valeur(l.row[0], c, l.row) })
  }

  /** La valeur que le serveur a : la dernière confirmée, sinon celle de la ligne lue. */
  const auServeur = (date: string, cle: string) =>
    confirmees.current.get(`${date}|${cle}`) ?? lignesParDate.get(date)?.[colonneDe(definition, cle)?.index ?? -1] ?? ""

  /** Les cases d'une date écrites pour de bon. */
  function noterEcrites(date: string, valeurs: Readonly<Record<string, string>>) {
    semes.current.add(date)
    for (const [cle, v] of Object.entries(valeurs)) confirmees.current.set(`${date}|${cle}`, v)
    onEcrit?.(date, valeurs)
  }

  /** Après un refus, chaque case reprend la valeur du serveur, sauf si une saisie plus récente l'a remplacée. */
  function remettre(cases: readonly { date: string; cle: string; apres: string }[]) {
    setModifs((m) => {
      const n = { ...m }
      for (const c of cases) {
        const cle = `${c.date}|${c.cle}`
        if (n[cle] !== c.apres) continue
        const connue = confirmees.current.get(cle)
        if (connue === undefined) delete n[cle]
        else n[cle] = connue
      }
      return n
    })
  }

  function direRefus(e: unknown) {
    const motif = motifDuRefus(e)
    if (monte.current) setRefus(motif)
    else annoncerRefusTardif({ motif, grille: definition })
  }

  /** Enregistre la case : la valeur s'affiche tout de suite, le serveur tranche. Une à la fois, dans l'ordre. */
  async function enregistrer(l: LigneGrille, c: ColonneGrille, apres: string) {
    const date = l.row[0]
    const avant = valeur(date, c, l.row)
    if (avant === apres || enCoursRef.current) return
    const cle = `${date}|${c.cle}`
    voulues.current.set(cle, apres)
    setModifs((m) => ({ ...m, [cle]: apres }))
    setRefus("")
    setGeste(null)
    const auteur = historyAuthor(profile)
    // La valeur remplacée se lit au moment d'écrire : une écriture d'avant, dans la file, a pu échouer.
    let from = avant
    try {
      await enFile(definition.key, () => { from = auServeur(date, c.cle); return ecrireDimanche({
        date,
        valeurs: { [c.cle]: apres },
        auteur: auteur?.name ?? "",
        // Dimanche absent de la grille : ses autres cases viennent du Sheet, on
        // les recopie une fois, sans quoi la fusion les perdrait. Dès 2027 (lot
        // U2, Q2), rien à recopier : la case n'écrit qu'elle.
        semer: doitSemer(date, datesDansLApp, semes.current) ? ligneASemer(l) : undefined,
      }) })
      noterEcrites(date, { [c.cle]: apres })
      setEnregistre(true)
      if (auteur) {
        await noterChangements(definition.key, auteur, [{ kind: "case", date, colonne: c.cle, from, to: apres }])
        if (histoOuvert) await rechargerHistorique()
      }
    } catch (e) {
      // Droit retiré en cours de saisie (D6) : le refus du serveur est
      // l'information — la case revient à sa valeur, et l'écran le dit.
      if (voulues.current.get(cle) !== apres) return
      remettre([{ date, cle: c.cle, apres }])
      direRefus(e)
    }
  }

  /**
   * Applique un geste (PG4 à PG8) : les valeurs s'affichent, puis UN écrit par dimanche, dans l'ordre
   * des dates, et UN passage d'historique. Les dimanches visés se relisent d'abord : une case changée entre-temps par
   * quelqu'un d'autre est laissée. Au premier refus, le geste s'arrête et les dimanches pas encore écrits reprennent
   * leur valeur. `phrase` = le texte de la bannière Annuler, d'après les cases écrites (null : Annuler lui-même, pas de
   * bannière). Rend les cases écrites.
   */
  async function appliquer(cases: CaseGeste[], phrase: ((ecrites: CaseGeste[]) => string) | null, notes: string[] = [], sansCompte: string[] = []): Promise<CaseGeste[]> {
    if (!cases.length || enCoursRef.current) return []
    enCoursRef.current = true
    setEnCours(true)
    try {
      return await ecrireGeste(cases, phrase, notes, sansCompte)
    } finally {
      enCoursRef.current = false
      setEnCours(false)
    }
  }

  /** Écrit un dimanche. Sans réponse du serveur, on ne sait pas s'il est écrit : on le relit. S'il l'est, tout va bien ;
   *  s'il ne l'est pas, l'échec se dit ; illisible, `SortInconnu`. */
  async function ecrireDimanche(e: Omit<Parameters<typeof ecrireCases>[0], "definition">) {
    try {
      await ecrireCases({ definition, ...e })
    } catch (erreur) {
      if (erreur instanceof DimancheChange || (erreur as { statut?: number } | null)?.statut !== undefined) throw erreur
      let lu: DimancheLu | undefined
      try { lu = (await relireDimanches(definition.key, e.date, e.date)).get(e.date) } catch { throw new SortInconnu() }
      if (!lu || Object.entries(e.valeurs).some(([cle, v]) => (lu.valeurs[cle] ?? "") !== v)) throw erreur
    }
  }

  async function ecrireGeste(cases: CaseGeste[], phrase: ((ecrites: CaseGeste[]) => string) | null, notes: string[], sansCompte: string[]): Promise<CaseGeste[]> {
    const depart = grilleMontree.current
    setRefus("")
    setEnregistre(false)
    setGeste(null)
    setAvis([])
    for (const c of cases) voulues.current.set(`${c.date}|${c.cle}`, c.apres)
    setModifs((m) => {
      const n = { ...m }
      for (const c of cases) n[`${c.date}|${c.cle}`] = c.apres
      return n
    })
    const auteur = historyAuthor(profile)
    const ecrites: CaseGeste[] = []
    // Changées par quelqu'un d'autre depuis l'ouverture de la page : laissées, et montrées telles qu'elles sont.
    const laissees: CaseGeste[] = []
    // Parties sans réponse : « Annuler » les remet aussi.
    const incertaines: CaseGeste[] = []
    const dimanches = parDimanche(cases)
    let lus: Map<string, DimancheLu> | null = null
    /** Les dimanches vus dans la base pendant ce geste : absents ensuite, quelqu'un les a retirés, on ne les recrée pas. */
    const vus = new Set<string>()
    const relireDepuis = (date: string) => relireDimanches(definition.key, date, dimanches[dimanches.length - 1].date)
    for (const { date } of dimanches) {
      const l = lignes.find((x) => x.row[0] === date)
      let duDimanche: CaseGeste[] = []
      try {
        await enFile(definition.key, async () => {
          for (let essai = 1; ; essai++) {
            // « Annuler » remet les valeurs d'avant sans condition : le dernier qui écrit gagne (PG6).
            if (phrase) lus ??= await relireDepuis(date)
            const lu = lus?.get(date)
            for (const d of lus?.keys() ?? []) vus.add(d)
            const retire = !lu && vus.has(date)
            const change = (c: CaseGeste) => retire || lu?.valeurs[c.cle] !== undefined && lu.valeurs[c.cle].trim() !== c.avant.trim()
            duDimanche = cases.filter((c) => c.date === date && !change(c))
            const autres = cases.filter((c) => c.date === date && change(c))
            if (duDimanche.length) {
              try {
                await ecrireDimanche({
                  date,
                  valeurs: Object.fromEntries(duDimanche.map((c) => [c.cle, c.apres])),
                  auteur: auteur?.name ?? "",
                  semer: l && !lu && doitSemer(date, datesDansLApp, semes.current) ? ligneASemer(l) : undefined,
                  siInchangeDepuis: lu?.maj,
                  siAbsent: !!phrase && !lu,
                })
              } catch (e) {
                if (!(e instanceof DimancheChange) || essai === 3) throw e
                lus = null
                continue
              }
            }
            if (autres.length) {
              laissees.push(...autres)
              const valeurs = Object.fromEntries(autres.map((c) => [c.cle, lu?.valeurs[c.cle] ?? ""]))
              noterEcrites(date, valeurs)
              setModifs((m) => ({ ...m, ...Object.fromEntries(autres.map((c) => [`${date}|${c.cle}`, valeurs[c.cle]])) }))
            }
            return
          }
        })
        if (duDimanche.length) noterEcrites(date, Object.fromEntries(duDimanche.map((c) => [c.cle, c.apres])))
        ecrites.push(...duDimanche)
      } catch (e) {
        if (e instanceof SortInconnu) incertaines.push(...duDimanche)
        remettre(cases.filter((c) => !ecrites.includes(c) && !laissees.includes(c)))
        direRefus(e)
        break
      }
    }
    const restees = [
      ...(laissees.length ? [t("planning.gestes.changeesEntreTemps", { count: laissees.length })] : []),
      ...(incertaines.length ? [t("planning.gestes.aVerifier", { date: fdShort(incertaines[0].date, i18n.language) })] : []),
    ]
    if (ecrites.length) {
      setEnregistre(true)
      if (auteur) {
        await noterChangements(definition.key, auteur, ecrites.map((c) => ({ kind: "case", date: c.date, colonne: c.cle, from: c.avant, to: c.apres })))
        if (histoOuvert) await rechargerHistorique()
      }
    }
    // Un autre planning ou une autre période s'affiche : sa grille n'a pas à porter ce geste.
    if (phrase && grilleMontree.current === depart) {
      const aAnnuler = [...ecrites, ...incertaines]
      if (ecrites.length) setGeste({ texte: phrase(ecrites), notes: [...restees, ...notes], cases: aAnnuler, sansCompte })
      else if (aAnnuler.length) setGeste({ texte: restees.join(" "), notes: [], cases: aAnnuler })
      else if (restees.length) setAvis(restees)
    } else if (phrase && restees.length) {
      annoncerRefusTardif({ texte: restees.join(" "), grille: definition })
    }
    return ecrites
  }

  // ── Copier-coller au clavier (PG23 à PG31) ──

  /** La plage en texte tabulé (PG25) ; une présidence imposée se copie vide. */
  function texteCopie() {
    return enTexteTabule(datesPlage, clesPlage, lireCase, (d, cle) => {
      const c = colonneDe(definition, cle)
      return !!c && !!imposee(d, c)
    })
  }

  /** Les noms sans compte parmi les cases écrites (PG30) : aucun `planningName` ne leur correspond. */
  const connus = new Set(comptes.map((c) => normalizeName(c.nom)))
  const notesCollage = (p: { horsGrille: number; verrouillees: number; tropLongues?: number }, noms: string[]) => [
    ...(p.verrouillees ? [t("planning.gestes.verrouillees", { count: p.verrouillees })] : []),
    ...(p.tropLongues ? [t("planning.gestes.tropLongues", { count: p.tropLongues })] : []),
    ...(p.horsGrille ? [t("planning.gestes.horsGrille", { count: p.horsGrille })] : []),
    ...(noms.length
      ? [t("planning.gestes.sansCompte", {
          noms: noms.slice(0, 3).join(", ") + (noms.length > 3 ? ` ${t("planning.gestes.etAutres", { count: noms.length - 3 })}` : ""),
        })]
      : []),
  ]

  const phraseColle = (ecrites: CaseGeste[]) =>
    t("planning.gestes.colle", { count: ecrites.length, remplace: ecrites.filter((c) => c.avant.trim()).length })
  function collerCases(cases: CaseGeste[], p: { horsGrille: number; verrouillees: number; tropLongues?: number }) {
    const { noms, cles } = sansCompteDe(cases, connus)
    void appliquer(cases, phraseColle, notesCollage(p, noms), cles)
  }

  /** ⌘V (PG26 à PG29) : sans nom remplacé, le collage s'écrit ; sinon l'aperçu attend « Coller ». */
  function coller(texte: string) {
    if (!plage) return
    const bloc = lireCollage(texte)
    if (!bloc.length) return
    const p = planCollage({ bloc, ligne: plage.r0, col: plage.c0, dates: datesAffichees, cles: clesAffichees, lire: lireCase, verrou })
    if (!p.cases.length) {
      // Tout est refusé ou hors de la grille : on le dit, sans toucher à l'« Annuler » du dernier geste.
      setAvis(notesCollage(p, []))
      return
    }
    setAvis([])
    if (p.remplace) setCollage({ cases: p.cases, remplace: p.remplace, notes: notesCollage(p, []) })
    else collerCases(p.cases, p)
  }
  function validerCollage(videsSeulement: boolean) {
    const c = collage
    setCollage(null)
    if (!c) return
    const cases = videsSeulement ? c.cases.filter((x) => !x.avant.trim()) : c.cases
    // Les notes de l'aperçu (cases verrouillées, hors de la grille) sont refaites avec les noms sans compte.
    const { noms, cles } = sansCompteDe(cases, connus)
    void appliquer(cases, phraseColle, [...c.notes, ...notesCollage({ horsGrille: 0, verrouillees: 0 }, noms)], cles)
  }

  /** ⌫ (PG31) : vide les cases de la plage, sauf les verrouillées ; la même bannière Annuler. */
  function viderPlage() {
    const cases: CaseGeste[] = []
    let verrouillees = 0
    for (const d of datesPlage) for (const cle of clesPlage) {
      if (verrou(d, cle)) { verrouillees++; continue }
      const avant = lireCase(d, cle)
      if (avant.trim()) cases.push({ date: d, cle, avant, apres: "" })
    }
    const notes = verrouillees ? [t("planning.gestes.verrouillees", { count: verrouillees })] : []
    if (!cases.length) { setAvis(notes); return }
    void appliquer(cases, (ecrites) => t("planning.gestes.videes", { count: ecrites.length }), notes)
  }

  // Écrites avant les effets, jamais pendant le rendu : le clavier (useSelectionGrille) les lit à chaque touche.
  useInsertionEffect(() => { poignees.current = {
    occupe: !!choix || !!edition || !!fenetreCopie || enCours,
    apercu: !!collage,
    texte: texteCopie,
    coller,
    vider: viderPlage,
    // Une case à part (le petit déj) s'ouvre sur son « + », pas sur son premier bouton.
    ouvrir: (c) => (enveloppe.current?.querySelector<HTMLElement>(`[data-case="${c.date}|${c.cle}"] [data-ouvrir]`)
      ?? enveloppe.current?.querySelector<HTMLElement>(`[data-case="${c.date}|${c.cle}"] button`))?.click(),
    validerApercu: () => validerCollage(false),
    annulerApercu: () => setCollage(null),
  } })

  // La barre de sélection se pose sous la dernière case de la plage (PG23).
  const derniere = plage ? `${datesAffichees[plage.r1]}|${clesAffichees[plage.c1]}` : ""
  useLayoutEffect(() => {
    const cadre = enveloppe.current
    const cellule = derniere ? cadre?.querySelector<HTMLElement>(`[data-case="${derniere}"]`) : null
    if (!cadre || !cellule) { setPosBarre(null); return }
    const c = cadre.getBoundingClientRect()
    const r = cellule.getBoundingClientRect()
    setPosBarre({ top: r.bottom - c.top + 6, left: Math.max(8, Math.min(r.left - c.left, c.width - 470)) })
  }, [derniere, affichees.length])

  /** Un clic choisit la case ; Maj + clic étend la plage sans rien ouvrir (PG23, PG24). */
  function surCase(e: MouseEvent, date: string, cle: string) {
    if (!actifClavier) return
    if (e.shiftKey && sel) { e.preventDefault(); e.stopPropagation(); etendre({ date, cle }) }
    else choisirCase({ date, cle })
  }
  const marqueSelection = (i: number, j: number, date: string, cle: string) =>
    !plage || i < plage.r0 || i > plage.r1 || j < plage.c0 || j > plage.c1
      ? undefined
      : sel?.ancre.date === date && sel.ancre.cle === cle ? "ancre" : "plage"
  const dansSansCompte = (date: string, cle: string) => !!geste?.sansCompte?.includes(`${date}|${cle}`)

  /** Annuler (PG6) : réécrit les valeurs d'avant le geste, telles que la grille les avait. */
  async function annulerGeste() {
    if (!geste) return
    // Un champ de texte ouvert se ferme sans s'enregistrer : l'écrire ferait d'abord disparaître ce geste.
    if (edition) { fini.current = true; setEdition(null) }
    const annule = geste
    const ecrites = await appliquer(annule.cases.map((c) => ({ ...c, avant: c.apres, apres: c.avant })), null)
    // Une coupure en route : ce qui n'est pas annulé garde son « Annuler ».
    const restantes = annule.cases.filter((c) => !ecrites.some((x) => x.date === c.date && x.cle === c.cle))
    if (restantes.length) setGeste({ ...annule, cases: restantes })
  }

  /** Une date posée par erreur (Q10) : seulement en modification, dès l'année de l'app. */
  const peutRetirer = (date: string) =>
    !!retrait && mode === "edition" && getAnnee(date) >= PREMIERE_ANNEE_APP && canRetirerDate(user, profile, definition.key)

  async function retirer(date: string) {
    if (!retrait || !(await confirmer({ titre: t("planning.annee.confirmerRetrait", { date: fdFullL(date, i18n.language) }),
      texte: t("planning.annee.confirmerRetraitTexte"), action: t("common.buttons.remove"), destructif: true }))) return
    setRefus("")
    try {
      await enFile(definition.key, () => retirerDate(definition, date))
    } catch (e) {
      setRefus(motifDuRefus(e))
      return
    }
    // La date n'existe plus : ni valeur gardée à l'écran si elle est reposée, ni « Annuler » qui la recréerait.
    const deLaDate = (cle: string) => cle.startsWith(`${date}|`)
    for (const cle of [...confirmees.current.keys()]) if (deLaDate(cle)) confirmees.current.delete(cle)
    semes.current.delete(date)
    setModifs((m) => Object.fromEntries(Object.entries(m).filter(([cle]) => !deLaDate(cle))))
    setGeste((g) => {
      const cases = g?.cases.filter((c) => c.date !== date) ?? []
      return g && cases.length ? { ...g, cases } : null
    })
    const auteur = historyAuthor(profile)
    if (auteur) {
      await noterChangements(definition.key, auteur, [{ kind: "dimanche", date, retire: true }])
      if (histoOuvert) await rechargerHistorique()
    }
    retrait.onRetire(date)
  }

  const boutonRetirer = (date: string, avecTexte: boolean) => (
    <button
      type="button"
      onClick={() => void retirer(date)}
      aria-label={retrait?.libelle}
      title={retrait?.libelle}
      className="inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 text-xs font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive active:bg-destructive/10"
    >
      <Trash2 className="h-3.5 w-3.5" aria-hidden />
      {avecTexte && retrait?.libelle}
    </button>
  )

  function terminer(l: LigneGrille, c: ColonneGrille, commit: boolean) {
    if (fini.current) return
    fini.current = true
    const saisie = edition?.valeur ?? ""
    setEdition(null)
    if (commit) void enregistrer(l, c, saisie.trim())
  }

  // Fonctions, pas composants : un composant défini ici change d'identité à
  // chaque rendu et React remonterait le champ à chaque frappe (focus perdu).
  const champ = (l: LigneGrille, c: ColonneGrille) => (
      <input
        autoFocus
        type="text"
        aria-label={t(c.i18n)}
        value={edition?.valeur ?? ""}
        onChange={(e) => setEdition((ed) => (ed ? { ...ed, valeur: e.target.value } : ed))}
        onKeyDown={(e) => {
          if (enComposition(e)) return
          if (e.key === "Enter") { e.preventDefault(); terminer(l, c, true) }
          if (e.key === "Escape") { e.preventDefault(); terminer(l, c, false) }
        }}
        onBlur={() => terminer(l, c, true)}
        className="w-full min-w-0 rounded-md border px-2 py-1 text-[16px] sm:text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring/20"
        style={{ borderColor: couleur }}
      />
  )

  /** Case remplie : contour plein discret (20 % de la couleur du service, 35 % éclaircie en sombre), fond de carte. */
  const CASE_REMPLIE = "w-full min-h-8 truncate rounded-md border border-solid bg-card px-1.5 py-1 text-left text-foreground border-[color:var(--contour-clair)] dark:border-[color:var(--contour-sombre)] hover:bg-secondary active:bg-secondary"
  const contourCase = { "--contour-clair": `${couleur}33`, "--contour-sombre": `${couleurSombre(couleur)}59` } as CSSProperties

  function laCase(l: LigneGrille, c: ColonneGrille): ReactNode {
    const val = valeur(l.row[0], c, l.row)
    if (edition?.date === l.row[0] && edition.cle === c.cle) return champ(l, c)
    if (mode === "edition" && casesAPart?.ouverte(l.row[0], c)) return casesAPart.rendre(l.row[0], c)
    // Une colonne en lecture seule (le petit déj, géré dans sa carte) reste du texte.
    const modifiable = mode === "edition" && caseOuverte(l.row[0], c)
    const service = imposee(l.row[0], c)
    if (service && modifiable) {
      // Tirée de la grille du service : rien à modifier ici (planche bo-planning-2027).
      return (
        <span
          title={t("planning.grille.dimancheSpecial", { service })}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-transparent px-1.5 py-1"
        >
          {val}
          <Lock className="h-3 w-3 text-muted-foreground" aria-hidden />
        </span>
      )
    }
    // Une case qui porte déjà plusieurs noms (équipe de la Table, musiciens)
    // s'écrit en texte, préremplie : « Choisir » remplacerait tous les noms.
    if (modifiable && colonneDePersonnes(c.cle) && splitNames(val).length <= 1) {
      // Lot U2, P9 : une case de personne s'ouvre sur « Choisir » ; vide, elle
      // le dit en pointillé gris (planche bo-planning-2027).
      const ouvrir = (e: MouseEvent<HTMLButtonElement>) =>
        setChoix({ l, c, ancre: e.currentTarget.getBoundingClientRect() })
      if (!val) {
        return (
          <button
            type="button"
            onClick={ouvrir}
            className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-lg border-[1.5px] border-dashed px-1.5 py-1 text-sm font-semibold texte-service border-[color:var(--contour-clair)] dark:border-[color:var(--contour-sombre)] hover:bg-secondary active:bg-secondary"
            style={{ ...styleTexteService(couleur), "--contour-clair": couleur, "--contour-sombre": couleurSombre(couleur) } as CSSProperties}
          >
            {t("planning.choisir.bouton")}
            <ChevronDown className="h-3 w-3" aria-hidden />
          </button>
        )
      }
      return (
        <button
          type="button"
          onClick={ouvrir}
          title={val}
          className={CASE_REMPLIE}
          style={contourCase}
        >
          {val}
          {marqueAbsent(l.row[0], val)}
        </button>
      )
    }
    if (modifiable) {
      // Une répétition mal écrite ne va ni dans les cartes ni dans les rappels : la case le dit.
      const illisible = c.cle === "repetition" && !repetitionReconnue(val, l.row[0])
      return (
        <>
        <button
          type="button"
          onClick={() => commencer(l, c)}
          // Un contour garde le signe « modifiable » : plein pour une case remplie, pointillé pour le texte libre vide
          // (bo-messages-planning-7).
          title={val || undefined}
          className={val ? CASE_REMPLIE : "w-full min-h-8 truncate rounded-md border border-dashed px-1.5 py-1 text-left hover:bg-secondary active:bg-secondary"}
          style={val ? contourCase : { borderColor: `${couleur}55` }}
        >
          {val || <span className="text-muted-foreground">+</span>}
        </button>
        {illisible && <span data-repetition-illisible="" className="mt-0.5 block text-xs text-amber-700 dark:text-amber-400">{t("planning.campus.repetitionIllisible")}</span>}
        </>
      )
    }
    // La couleur du service reste aux dates (A2) : son nom se repère en encre.
    return (
      <>
        {aRemplir(l.row[0], c, l.row)
          ? <span data-a-remplir="" className="font-semibold text-red-700 dark:text-red-400">{t("nav2.caseARemplir")}</span>
          : <span title={val || undefined} className={`inline-block max-w-full truncate align-bottom ${estMoi(val) ? "rounded-md bg-foreground px-1.5 py-0.5 font-semibold text-background" : ""}`}>{val || "—"}</span>}
        {marqueAbsent(l.row[0], val)}
      </>
    )
  }

  return (
    <div ref={racine} className="space-y-3" data-grille={definition.key}>
      {/* Agencement v18 (B6) : l'export et « Enregistré » dans les outils de l'en-tête ; le service,
          la période et les filtres dans la rangée de la grille (BarreDeGrille). */}
      <DansLEnTete ou="outils">
        {enregistre && (
          <span aria-live="polite" className="text-xs text-muted-foreground">{t("planning.grille.enregistre")}</span>
        )}
        {exporter && <ExportModele definition={definition} periode={periode} exporter={exporter} />}
        {actifClavier && (
          <button
            ref={boutonAide}
            data-aide-clavier=""
            type="button"
            aria-label={t("backOffice.boE1.aideClavier")}
            aria-expanded={aideOuverte}
            aria-controls={idAide}
            onClick={() => setAideOuverte((v) => !v)}
            onKeyDown={(e) => { if (e.key === "Escape" && aideOuverte) { e.stopPropagation(); setAideOuverte(false); boutonAide.current?.focus() } }}
            className={`hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground sm:inline-flex ${TOUCHER_44}`}
          >
            <CircleHelp className="h-4 w-4" aria-hidden />
          </button>
        )}
      </DansLEnTete>
      {legende && <h3 className="text-base font-bold text-foreground">{legende}</h3>}

      {refus && (
        <RefusDeGrille motif={refus} />
      )}


      {avis.length > 0 && <BanniereGeste texte={avis[0]} notes={avis.slice(1)} onFermer={() => setAvis([])} />}

      {geste && (
        // Pendant l'aperçu d'un collage, l'« Annuler » du geste d'avant est périmé : inerte (PG29).
        <div inert={collage ? true : undefined}>
          <BanniereGeste texte={geste.texte} notes={geste.notes} onAnnuler={() => void annulerGeste()} onFermer={() => setGeste(null)} />
        </div>
      )}

      {collage && (
        <BarreCollage
          count={collage.cases.length}
          remplace={collage.remplace}
          videsSeulement={collage.cases.some((c) => !c.avant.trim())}
          onAnnuler={() => setCollage(null)}
          onVides={() => validerCollage(true)}
          onColler={() => validerCollage(false)}
        />
      )}

      <PrevenirChangements prev={prev} prevenir={prevenir} definition={definition} />

      {peutModifier && (
        <FenetreCopie
          demande={fenetreCopie}
          libelle={(cle) => { const x = colonneDe(definition, cle); return x ? t(x.i18n) : cle }}
          onChoix={choixDeLaFenetre}
        />
      )}

      {peutModifier && (
        <ChoisirNom
          ouverture={choix && {
            titre: `${t(choix.c.i18n)} · ${fdShort(choix.l.row[0], i18n.language)}`,
            libelle: t(choix.c.i18n),
            valeur: valeur(choix.l.row[0], choix.c, choix.l.row),
            ancre: choix.ancre,
          }}
          onFermer={() => setChoix(null)}
          remplir={remplissage ? {
            grise: remplissage.cases.length === 0,
            aide: remplissage.cases.length
              ? t("planning.gestes.remplirAide", { nom: remplissage.nom, count: remplissage.cases.length, fin: fdShort(remplissage.fin, i18n.language) })
              : t("planning.gestes.rienARemplir"),
            onRemplir: () => {
              setChoix(null)
              void appliquer(
                remplissage.cases,
                (ecrites) => t("planning.gestes.rempli", { nom: remplissage.nom, count: ecrites.length, fin: fdShort(remplissage.fin, i18n.language) }),
                remplissage.verrouillees ? [t("planning.gestes.verrouillees", { count: remplissage.verrouillees })] : [],
              )
            },
          } : undefined}
          absenceDe={absenceDe && choix ? (nom) => absenceDe(nom, choix.l.row[0]) : undefined}
          reliees={groupe ? (recherche) => propositionsReliees(definition, choix?.c.cle ?? "", groupe, comptes, lignes.map(ligneAffichee), recherche) : undefined}
          proposer={(recherche) => propositions(definition, choix?.c.cle ?? "", comptes, lignes.map(ligneAffichee), recherche)}
          onEcrire={(nom) => {
            if (!choix) return
            compter("cmd.planning.choisirNom")
            setChoix(null)
            setEnregistre(false)
            void enregistrer(choix.l, choix.c, nom.trim())
          }}
        />
      )}

      {/* ── Vide : un seul bloc, au téléphone comme en grand (plannings-1) ── */}
      {nav2 && aUnNom && lignes.length > 0 && (
        <div data-testid="seulement-mes-dates" className="flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <p id={`${idAide}-mes-dates`} className="text-base font-semibold">{t("nav2.seulementMesDates")}</p>
            <p className="text-sm text-muted-foreground">
              {/* « ce trimestre » seulement pour un planning au trimestre (Campus est à l'année, l'EDD par période). */}
              {mesLignes.length
                ? t(auTrimestre ? "nav2.nSurM" : "nav2.nSurMSansPeriode", { n: mesLignes.length, m: lignes.length })
                : t(auTrimestre ? "nav2.aucuneDate" : "nav2.aucuneDateSansPeriode")}
            </p>
          </div>
          <Switch
            aria-labelledby={`${idAide}-mes-dates`}
            checked={filtreActif}
            disabled={!mesLignes.length}
            onCheckedChange={() => {
              // Filtre levé pour la date demandée : le toucher le reprend, le réglage retenu (allumé) ne change pas.
              if (demandeeCachee) setFiltreRepris(true)
              else filtre.basculerMesDates()
            }}
          />
        </div>
      )}
      {sansLigne && <EtatVide compact surGris>{vide ?? t("planning.grille.aVenir")}</EtatVide>}

      {/* bo-messages-planning-1 : « Non publié » une fois en tête quand tout le trimestre est en brouillon. */}
      {toutBrouillon && (
        <p data-non-publie-trimestre className="flex items-center gap-1 text-xs font-semibold text-muted-foreground" title={t("planning.unpublishedTooltip")}>
          <Lock className="h-3 w-3" aria-hidden />
          {t("planning.grille.nonPublie")}
        </p>
      )}

      {/* ── Grille (ordinateur, tablette) ── */}
      {!sansLigne && <div ref={enveloppe} data-en-cours={enCours || undefined} inert={enCours ? true : undefined} className="relative">
      {/* La carte porte l'ombre (`raised`, sans `overflow-hidden`) ; l'enveloppe intérieure défile, avec un fondu à droite.
          Requête de conteneur : « Cette semaine » devient une pastille quand la grille tient (GrilleCelluleDate). */}
      <div className={`hidden sm:block relative [container-type:inline-size] carte-groupe rounded-2xl`}>
      <div ref={defilement} data-defile={defile.gauche || undefined} data-testid="grille-defilement" role="region" tabIndex={0} aria-label={t("planning.grille.region")} inert={collage ? true : undefined} className="fondu-lateral overflow-x-auto rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <table className={`w-full table-fixed text-sm border-collapse ${largeurDate}`} style={{ minWidth: `calc(var(--largeur-date) + ${84 * colonnes.length}px)` }}>
          <colgroup>
            <col style={{ width: "var(--largeur-date)" }} />
            {colonnes.map((c) => <col key={c.cle} style={{ width: 84 }} />)}
          </colgroup>
          <GrilleEnTete app={app} couleur={couleur} colonnes={colonnes} groupe={groupe} definition={definition} />
          <tbody>
            {affichees.map((l, i) => {
              const date = l.row[0]
              const mois = getMois(date)
              const sep = i === 0 || getMois(affichees[i - 1].row[0]) !== mois ? moisName(mois, i18n.language) : null
              const cetteSemaine = date === sun
              const fond = cetteSemaine ? `${couleur}1a` : undefined
              return (
                <Fragment key={date}>
                  {sep && (
                    <tr className={app ? "bg-secondary/50" : undefined} style={app ? undefined : { background: `${couleur}15` }}>
                      <td colSpan={colonnes.length + 1} className="px-3 py-1.5">
                        <span className="sticky left-3 inline-block text-xs font-bold uppercase tracking-wider texte-service" style={styleTexteService(couleur)}>
                          {sep}
                        </span>
                      </td>
                    </tr>
                  )}
                  <tr data-ligne-date={date} className="group/ligne border-t border-border" style={{ background: fond }}>
                    <GrilleCelluleDate
                      date={date}
                      app={app}
                      couleur={couleur}
                      fond={fond}
                      cetteSemaine={cetteSemaine}
                      nonPublie={l.nonPublie && !toutBrouillon}
                      badge={dateBadge?.(l.row, toutes)}
                      retirer={peutRetirer(date) && <div className="-ml-1.5 mt-0.5">{boutonRetirer(date, false)}</div>}
                      copie={survol ? pastilleCopie(date) : null}
                      menu={survol ? null : menuCopie(date, true)}
                    />
                    {colonnes.map((c, j) => (
                      <td
                        key={c.cle}
                        data-case={`${date}|${c.cle}`}
                        data-geste={dansGeste(date, c.cle) || undefined}
                        data-apercu={marqueApercu(date, c.cle)}
                        data-selection={marqueSelection(rangDate(date), j, date, c.cle)}
                        data-sans-compte={dansSansCompte(date, c.cle) || undefined}
                        data-changement={aChange(date, c.cle)}
                        onMouseDownCapture={(e) => { if (actifClavier && e.shiftKey) e.preventDefault() }}
                        onClickCapture={(e) => surCase(e, date, c.cle)}
                        onFocusCapture={() => surFocus({ date, cle: c.cle })}
                        onClick={ouvrirLaCase}
                        className={`relative ${ZONE_CASE} px-2.5 py-2 text-foreground ${j === colonnes.length - 1 ? "pr-3" : ""} ${aChange(date, c.cle) ? "bg-amber-100/70 dark:bg-amber-500/15" : ""} ${dansSansCompte(date, c.cle) ? "[&_button]:underline [&_button]:decoration-dotted [&_button]:underline-offset-4" : ""}`}
                        style={styleCase(plage, couleur, dansGeste(date, c.cle), rangDate(date), j)}
                      >
                        {caseOuApercu(l, c)}
                        {pointChange(date, c.cle)}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {/* Au pointeur fin seulement (au doigt, le fondu suffit) : un rond dessiné de 28 px, cible de 44 px. */}
      {defile.droite && (
        <button type="button" onClick={() => defiler(1)} aria-label={t("planning.grille.colonnesSuivantes")} className={rondDefilement + " right-2"}>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      )}
      {defile.gauche && (
        <button type="button" onClick={() => defiler(-1)} aria-label={t("planning.grille.colonnesPrecedentes")} className={rondDefilement + " left-[104px]"}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
      )}
      </div>
      {actifClavier && plage && posBarre && !collage && (
        <BarreSelection
          count={datesPlage.length * clesPlage.length}
          dimanches={datesPlage.length}
          colonnes={clesPlage.length}
          style={posBarre}
          auDoigt={auDoigt}
          onCopier={() => void navigator.clipboard?.writeText(texteCopie()).catch(() => {})}
          onVider={viderPlage}
          onFermer={effacer}
        />
      )}
      </div>}

      {/* ── Une carte par dimanche (téléphone) ── */}
      {!sansLigne && <div inert={enCours ? true : undefined} data-cartes-en-cours={enCours || undefined} className="sm:hidden space-y-2.5">
        {affichees.map((l) => {
          const date = l.row[0]
          const cetteSemaine = date === sun
          return (
            <CarteDimanche
              key={date}
              date={date}
              couleur={couleur}
              cetteSemaine={cetteSemaine}
              nonPublie={l.nonPublie && !toutBrouillon}
              badge={dateBadge?.(l.row, toutes)}
              actions={(peutRetirer(date) || mode === "edition") && (
                <span className="ml-auto flex items-center gap-1">
                  {peutRetirer(date) && boutonRetirer(date, true)}
                  {menuCopie(date)}
                </span>
              )}
            >
              {colonnes
                // En lecture, une case vide ne prend pas de place ; en
                // modification, toutes s'affichent pour pouvoir les remplir
                // (sauf celles en lecture seule, qui ne se remplissent pas ici). Une case vidée depuis
                // la publication reste, pour porter son point.
                .filter((c) => (mode === "edition" && (caseOuverte(date, c) || casesAPart?.ouverte(date, c))) || valeur(date, c, l.row).trim() || aChange(date, c.cle) || aRemplir(date, c, l.row))
                .map((c) => (
                  <LigneDeCarte
                    key={c.cle}
                    libelle={t(c.i18n)}
                    dataCase={`${date}|${c.cle}`}
                    dansGeste={dansGeste(date, c.cle)}
                    apercu={marqueApercu(date, c.cle)}
                    changement={aChange(date, c.cle)}
                    couleur={couleur}
                  >
                    {caseOuApercu(l, c)}{pointChange(date, c.cle)}
                  </LigneDeCarte>
                ))}
            </CarteDimanche>
          )
        })}
      </div>}


      {/* BO-G, 5 : le « ? » est dans la barre d'outils (en-tête) ; le texte de l'aide, lui, s'ouvre ici, dans sa zone vive. */}
      {actifClavier && (
        <div data-aide-clavier="" className="hidden sm:block">
          {/* Zone vive posée d'avance : l'aide qui s'y glisse est lue par les lecteurs d'écran (un ajout dans une zone absente ne l'est pas). */}
          <div aria-live="polite" role="status">
            {aideOuverte && <p id={idAide} className="text-xs text-muted-foreground">{t("planning.gestes.clavier")}</p>}
          </div>
        </div>
      )}

      {/* ── Pied de grille : on prévient, on ne se retire pas (T3) ── */}
      <p className="text-xs text-muted-foreground">{t("planning.grille.pasDispo")}</p>

      {/* ── Historique nommé (T6) ── */}
      <GrilleHistorique
        definition={definition}
        ouvert={histoOuvert}
        entrees={entrees}
        illisible={histoIllisible}
        onReessayer={() => void rechargerHistorique()}
        onBascule={() => { const ouvre = !histoOuvert; setHistoOuvert(ouvre); if (ouvre) { compter("cmd.planning.grille.historique"); void rechargerHistorique() } }}
      />
    </div>
  )
}

"use client"

// La rangée de la grille d'un planning, la même dans l'App et au Back-Office (agencement v18,
// tranche T4a de docs/spec-agencement-v18.md : B6, B7, A2, A3 ; planches `v18-app-planning-grille-a`,
// `v18-app-planning-groupes`, `v18-bo-planning-a`). Sous l'en-tête de la section (titre « Planning ») :
//   App : pastille et nom du service en h2, « Dimanche 10:30 · 4e trimestre 2026 », puis à droite les
//         vues (Paix · Fidélité · Bonté…), la période (année et T1–T4 en rail) et les filtres ;
//   Back-Office : les plannings de la personne en pilules, l'actif à la couleur du service, puis la
//         même partie droite. Le planning, son horaire et ses cases vides vont dans le sous-titre de
//         l'en-tête, « Exporter » dans ses outils (`DansLEnTete`).
// Deux rangées de commandes au-dessus de la grille, au lieu de cinq.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { usePathname } from "next/navigation"
import { useLuAuNavigateur } from "@/hooks/useMonte"
import { Lock, User, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { TOUCHER_44 } from "@/lib/toucher44"
import { Pilules, type OngletRail } from "@/components/layout/Onglets"
import { useProfile } from "@/lib/firebase/users"
import { planningsDuBackOffice } from "@/lib/access"
import { useGestionPlanning } from "@/lib/planning/gestion"
import { PLANNING_COLORS } from "@/lib/serviceColors"
import { colonnesVides } from "@/lib/planning/casesVides"
import type { DefinitionGrille, LigneGrille } from "@/lib/planning/grilles"
import { NAVIGATION_2 } from "@/lib/navigation2"
import { porteLeNom } from "@/lib/planning/accueil"
import { serviceButtonFill } from "@/lib/serviceButton"
import { DansMenuPlanning } from "@/components/navigation2/MenuPlanning"

// ─── Les emplacements de l'en-tête du Back-Office ──────────────────────────────

/** Posés par l'en-tête du Planning du Back-Office : la page y écrit son sous-titre et ses outils. */
export const EmplacementsEnTete = createContext<{ sousTitre: HTMLElement | null; outils: HTMLElement | null } | null>(null)

/** Rend `children` dans l'en-tête de la section (sous-titre ou outils). Sans en-tête qui
 *  l'accueille (l'App), les outils restent en place et le sous-titre ne paraît pas. */
export function DansLEnTete({ ou, children }: { ou: "sousTitre" | "outils"; children: ReactNode }) {
  const emplacements = useContext(EmplacementsEnTete)
  if (!emplacements) return ou === "outils" ? <>{children}</> : null
  const cible = emplacements[ou]
  return cible ? createPortal(children, cible) : null
}

// ─── Le filtre « Mon prénom » et « Mes dates » ─────────────────────────────────

export type FiltreNom = {
  nom: string
  changerNom: (v: string) => void
  /** Efface le nom (et « Mes dates »). */
  effacer: () => void
  mesDates: boolean
  basculerMesDates: () => void
  aUnNom: boolean
  /** La case porte-t-elle le nom ? */
  estMoi: (cell: string) => boolean
}

const lireDateDemandee = () => {
  const d = new URLSearchParams(window.location.search).get("date")
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null
}
/** La date à montrer, donnée par l'adresse (`?date=AAAA-MM-JJ`, « Voir dans le planning » : C9,
 *  docs/spec-corrections-app-installee.md, B5) ; `null` sans elle. Lue au navigateur, après le montage. */
export function useDateDemandee(): string | null {
  return useLuAuNavigateur(lireDateDemandee, null)
}
/** L'adresse d'une page du planning, placée sur `date`. */
export const versDate = (href: string, date: string) => `${href}${href.includes("?") ? "&" : "?"}date=${date}`

/** Le prénom mémorisé sur l'appareil, prérempli depuis le profil, et « Mes dates ». Tenu par la page :
 *  la rangée l'affiche, la grille (ou les deux de Campus) le suit ; l'ancien tableau (`PlanningTable`)
 *  s'en sert aussi. */
export function useFiltreNom(): FiltreNom {
  const { profile } = useProfile()
  const [nom, setNom] = useState("")
  const [mesDates, setMesDates] = useState(false)
  // Navigation 2.0 (E2) : plus de champ de nom ; « Seulement mes dates » suit le nom de planning du compte, allumé
  // au départ (V4 ; la grille l'éteint d'elle-même sans aucune de mes dates) et retenu par page du planning (Paix,
  // Fidélité et Bonté partagent le choix de la page Groupes : décision déléguée, 12/12).
  const chemin = usePathname() ?? ""
  const cleMesDates = `gcc-nav2-mes-dates:${chemin.replace(/\/$/, "")}`
  useEffect(() => {
    if (!NAVIGATION_2) return
    // Au Back-Office, l'écran sert à remplir les cases des autres : éteint au départ (C9).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu du stockage après le montage (pas d'écart d'hydratation), puis réglé par la personne
    try { const v = localStorage.getItem(cleMesDates); setMesDates(chemin.startsWith("/back-office") ? v === "1" : v !== "0") } catch { /* stockage indisponible */ }
  }, [cleMesDates, chemin])
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- le nom suit le profil ou le stockage, puis la personne le change
    if (NAVIGATION_2) { setNom(profile?.planningName ?? ""); return }
    try {
      // Un nom effacé (enregistré vide) le reste : seul un appareil qui n'a rien noté prend celui du profil.
      const saved = localStorage.getItem("planningName")
      if (saved !== null) { setNom(saved); return }
    } catch { /* stockage indisponible */ }
    if (profile?.planningName) setNom(profile.planningName)
  }, [profile])

  function changerNom(v: string) {
    setNom(v)
    try { localStorage.setItem("planningName", v) } catch { /* ignore */ }
  }
  const aiguille = nom.trim().toLowerCase()
  const aUnNom = aiguille.length >= 2
  return {
    nom,
    changerNom,
    effacer: () => { changerNom(""); setMesDates(false) },
    mesDates,
    basculerMesDates: () => setMesDates((v) => {
      if (NAVIGATION_2) try { localStorage.setItem(cleMesDates, v ? "0" : "1") } catch { /* ignore */ }
      return !v
    }),
    aUnNom,
    // Navigation 2.0 : le nom entier (« Léa » n'est pas « Léandre »).
    estMoi: (cell: string) => aUnNom && (NAVIGATION_2 ? porteLeNom(cell, nom) : cell.toLowerCase().includes(aiguille)),
  }
}

/** « Mon prénom ✕ » puis « Mes dates » (planche App). Au Back-Office, « Mes dates » seul
 *  (planche BO) : le nom vient du profil ou de l'appareil. */
export function FiltreDeNom({ filtre, couleur }: { filtre: FiltreNom; couleur: string }) {
  const { t } = useTranslation()
  const gestion = useGestionPlanning()
  // Navigation 2.0 (E2) : dans l'App, « Seulement mes dates » est au-dessus de la grille (`PlanningGrille`).
  if (NAVIGATION_2 && !gestion) return null
  return (
    <>
      {!gestion && (
        <div className="relative w-[180px] shrink-0">
          <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={filtre.nom}
            onChange={(e) => filtre.changerNom(e.target.value)}
            placeholder={t("planning.table.myName")}
            className="h-9 w-full rounded-full border border-border bg-card pl-8 pr-8 text-[16px] font-semibold text-foreground placeholder:font-normal sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
          {filtre.nom && (
            <button
              type="button"
              onClick={filtre.effacer}
              className="absolute right-0 top-1/2 -translate-y-1/2 p-2.5 text-muted-foreground hover:text-foreground active:text-foreground [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-[6px] [@media(pointer:coarse)]:after:content-['']"
              aria-label={t("planning.table.clear")}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
      {filtre.aUnNom && (
        <button
          type="button"
          aria-pressed={filtre.mesDates}
          onClick={filtre.basculerMesDates}
          className={`${TOUCHER_44} inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-[background-color,color,transform] duration-150 active:scale-[.96] cursor-pointer ${
            filtre.mesDates ? "text-white" : "border border-border bg-card text-foreground hover:bg-secondary"
          }`}
          style={filtre.mesDates ? { background: serviceButtonFill(couleur) } : undefined}
        >
          {gestion && <User className="h-3.5 w-3.5" aria-hidden />}
          {t("planning.table.myDates")}
        </button>
      )}
    </>
  )
}

// ─── La période ─────────────────────────────────────────────────────────────────

/** Les trimestres d'un rail : un trimestre non publié (vu par un responsable) porte un cadenas. */
export function ongletsDePeriode(periodes: readonly string[], nonPubliees: readonly string[] = [], libelle?: (p: string) => string): OngletRail[] {
  return periodes.map((p) => ({
    id: p,
    label: nonPubliees.includes(p)
      ? <>{libelle ? libelle(p) : p}<Lock className="h-3 w-3 opacity-70" aria-hidden /></>
      : (libelle ? libelle(p) : p),
  }))
}

/** « 4e trimestre 2026 », « 2026年第四季度 ». */
export function useTrimestreEnLettres() {
  const { t } = useTranslation()
  return (tri: string, annee: number) => t(`planning.barre.trimestres.${tri}`, { annee, defaultValue: `${tri} ${annee}` })
}

/** Les cases à remplir d'une période (ni optionnelles, ni en lecture seule) : le sous-titre du Back-Office. */
export function compterCasesVides(definition: DefinitionGrille, lignes: readonly LigneGrille[]): number {
  return lignes.reduce((n, l) => n + colonnesVides(definition, l.row).length, 0)
}

// ─── La rangée ──────────────────────────────────────────────────────────────────

/** Les plannings de la personne au Back-Office, en pilules (B6). */
function PlanningsDuBackOffice() {
  const { t } = useTranslation()
  const { user, profile } = useProfile()
  const chemin = usePathname() ?? ""
  const actif = chemin.split("/")[3] ?? null
  const couleurs: Record<string, string | undefined> = PLANNING_COLORS
  return (
    <Pilules
      etiquette={t("backOffice.plannings")}
      valeur={actif}
      choisir={() => {}}
      obligatoire
      options={planningsDuBackOffice(user, profile).map((k) => ({
        cle: k,
        nom: t(`planning.tabs.${k}`),
        couleur: couleurs[k],
        href: `/back-office/planning/${k}`,
      }))}
    />
  )
}

/** Hors grand (téléphone, tablette debout), le sélecteur « Intergroupe ⌄ » dit déjà le planning : le h2
 *  ne reste que pour les lecteurs d'écran. En grand, les pilules de l'en-tête et le h2 de la rangée coexistent. */
const SR_HORS_GRAND =
  "sr-only [@media(pointer:fine)_and_(min-width:1024px)]:not-sr-only [@media(pointer:coarse)_and_(orientation:landscape)_and_(min-width:1024px)]:not-sr-only"

export function BarreDeGrille({
  titre,
  couleur,
  detail,
  sousTitreBO,
  chargement,
  vues,
  children,
}: {
  /** Le service (h2 dans l'App) : « Culte Franco », « Groupes ». */
  titre: string
  couleur: string
  /** « Dimanche 10:30 · 4e trimestre 2026 » (App). */
  detail?: string
  /** Au Back-Office, le sous-titre de l'en-tête : « Culte Franco · Dimanche 10:30 · 2 cases vides ce trimestre ». */
  sousTitreBO?: string
  chargement?: boolean
  /** À droite, en premier : les vues (Paix · Fidélité · Bonté, classes, volets). Restent dans la rangée. */
  vues?: ReactNode
  /** À droite : sous-onglet (pilules), période (rail), filtres. */
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const gestion = useGestionPlanning()
  const enCours = chargement && <span className="text-xs text-muted-foreground">{t("common.loading")}</span>
  return (
    // Au Back-Office, deux rangées partout : les plannings prennent leur propre ligne pleine largeur,
    // année, trimestre et « Mes dates » dessous, à gauche.
    <div data-testid="barre-grille" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
      {gestion ? (
        <>
          <DansLEnTete ou="sousTitre">{sousTitreBO ?? titre}</DansLEnTete>
          {enCours && <DansLEnTete ou="outils">{enCours}</DansLEnTete>}
          <div className="min-w-0 basis-full">
            <PlanningsDuBackOffice />
          </div>
        </>
      ) : (
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 self-center rounded-full" style={{ background: couleur }} />
          <h2 className={`text-xl font-bold leading-7 text-foreground ${SR_HORS_GRAND}`}>{titre}</h2>
          {detail && <span className="text-sm text-muted-foreground">{detail}</span>}
          {enCours}
        </div>
      )}
      {NAVIGATION_2 && !gestion ? (
        // Navigation 2.0 (E2) : les vues restent ici ; année et trimestre vont dans le menu « … » de l'en-tête.
        <>
          {vues && <div className="flex max-w-full flex-wrap items-center gap-2">{vues}</div>}
          <DansMenuPlanning>{children}</DansMenuPlanning>
        </>
      ) : (vues || children) && <div className="flex max-w-full flex-wrap items-center gap-2">{vues}{children}</div>}
    </div>
  )
}

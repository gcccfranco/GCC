import type { CampusSeance, EddDataStructure } from "./utils"
import { EDD_CLASSES, EDD_PERIODES, getAnnee, getCurrentTri, getTri } from "./utils"
import {
  DEJEUNER_FALLBACK, PAIX_FALLBACK, FIDELITE_FALLBACK,
  FIDELITE_MUSIC_FALLBACK, BONTE_FALLBACK, EDD_FALLBACK, CAMP_LOUANGE_FALLBACK,
} from "./data"
import {
  fetchCulte, fetchDejeuner, fetchPaix, fetchFidelite,
  fetchBonte, fetchEDD, fetchCampus,
  fetchIntergroupe, fetchInterfranco, fetchPetitDej,
  echecsSheet,
} from "./sheets"
import { PREMIERE_ANNEE_APP, completerMusiciensFidelite, marquerDimanchesSpeciaux } from "./grilles"
import { PUBLISHABLE_PLANNINGS, getPublishedQuarters, triRank } from "./releases"
import { nbEchecs, nbEchecsDeLApp, nomPublication } from "./lectures"
import { BACK_OFFICE } from "@/lib/backOffice"
import type { ServiceRole } from "@/types/user"
import type { DateServie } from "@/types/planning"

export interface PlanningData {
  culte: string[][]
  dejeuner: string[][]
  /** Petit déj (lot 1b) : [date ISO, noms] ; vide tant que la case ne l'est pas. */
  petitDej: string[][]
  paix: string[][]
  /** Fidélité, un seul planning (lot F) : guitariste (index 5) et batterie (6) compris. */
  fidelite: string[][]
  bonte: string[][]
  edd: EddDataStructure
  campus: CampusSeance[]
  intergroupe: string[][]
  interfranco: string[][]
  /** Une grille de l'app ou l'état de publication n'a pas pu être lu : « rien » n'y veut pas dire « aucun service ». */
  incomplet?: true
  /** Un onglet du Sheet n'a pas répondu : ses lignes viennent d'une copie ou des données de secours. */
  perime?: true
}

/** Audit perf P2 (n° 2) : dans le navigateur, les appels simultanés (le cadre commun monte `useAccesHarmonie`
 *  cinq ou six fois) partagent la même lecture en cours. La promesse s'oublie dès qu'elle est réglée : rien ne
 *  survit à la lecture (une page qui vient d'écrire relit, un changement de compte aussi), et les caches de
 *  `sheets.ts`, `grille.ts` et `trimestresPublies` gardent leur durée. Côté serveur (cron, routes), chaque
 *  appel lit comme avant. Les lectures du planning sont publiques : la promesse ne dépend d'aucun compte. */
let lectureEnCours: Promise<PlanningData> | null = null

export function loadPlanningData(): Promise<PlanningData> {
  if (typeof window === "undefined") return lirePlanningData()
  if (!lectureEnCours) {
    const lecture = lirePlanningData()
    lectureEnCours = lecture
    const oublier = () => { if (lectureEnCours === lecture) lectureEnCours = null }
    lecture.then(oublier, oublier)
  }
  return lectureEnCours
}

/** Le planning avec les brouillons de `aSuivre`, pour qui les remplit ou les publie (calendrier du Back-Office). */
export const loadPlanningAvecBrouillons = (aSuivre: readonly string[]): Promise<PlanningData> =>
  aSuivre.length ? lirePlanningData(aSuivre) : loadPlanningData()

async function lirePlanningData(aSuivre: readonly string[] = []): Promise<PlanningData> {
  const echecsAvant = nbEchecsDeLApp()
  const sheetAvant = echecsSheet()
  const [culte, dejeuner, petitDej, paix, fidelite, bonte, edd, campus, intergroupe, interfranco] =
    await Promise.all([
      fetchCulte(), fetchDejeuner(), fetchPetitDej(), fetchPaix(), fetchFidelite(),
      fetchBonte(), fetchEDD(),
      fetchCampus().then(c => c.louange).catch(() => [] as CampusSeance[]),
      fetchIntergroupe(), fetchInterfranco(),
    ])
  const data: PlanningData = {
    // G5 (19/09/2026) : plus de repli sur CULTE_FALLBACK (données de 2026, D4).
    culte,
    dejeuner: dejeuner.length ? dejeuner : DEJEUNER_FALLBACK,
    // Pas de données de secours : le petit déj n'apparaît que s'il est lu.
    petitDej,
    paix: paix.length ? paix : PAIX_FALLBACK,
    fidelite: fidelite.length ? fidelite : completerMusiciensFidelite(FIDELITE_FALLBACK, FIDELITE_MUSIC_FALLBACK),
    bonte: bonte.length ? bonte : BONTE_FALLBACK,
    edd: Object.values(edd).some(p => Object.values(p.classes).some(r => r.length)) ? edd : EDD_FALLBACK,
    campus: campus.length ? campus : CAMP_LOUANGE_FALLBACK,
    intergroupe,
    interfranco,
  }
  if (echecsSheet() > sheetAvant) data.perime = true
  // Lot U2 (Q14) : derrière l'interrupteur ; en ligne, le Sheet est lu tel quel.
  if (!BACK_OFFICE) return data
  const an = new Date().getFullYear()
  const [courante, suivante] = await Promise.all([trimestresPublies(an), trimestresPublies(an + 1)])
  const lu = avecDimanchesSpeciaux(sansBrouillon(data, an, getCurrentTri(), { [an]: courante, [an + 1]: suivante }, aSuivre))
  return nbEchecsDeLApp() > echecsAvant ? { ...lu, incomplet: true } : lu
}

/** Lot U2 (Q4) : dès 2027, un trimestre à venir non publié est un brouillon,
 *  qui reste aux responsables du planning — ni « Mes services », ni la carte
 *  « Prochain service », ni les rappels, ni les notifications avant sa
 *  publication. Même règle que les pages pour un membre (`triVisibilitiesAnnee`) :
 *  le trimestre en cours et les passés se lisent toujours. L'année du Sheet
 *  (2026) se lit comme avant. Pur. Seuls les plannings publiés par trimestre
 *  (Culte, groupes) ont un
 *  brouillon. `publies` : trimestres publiés, par année puis par planning. */
export function sansBrouillon(
  data: PlanningData,
  anneeCourante: number,
  triCourant: string,
  publies: Readonly<Record<number, Readonly<Record<string, readonly string[]>>>>,
  /** Plannings dont le brouillon se garde : la personne les remplit ou les publie. */
  aSuivre: readonly string[] = []
): PlanningData {
  const garder = (rows: string[][], key: string) => aSuivre.includes(key) ? rows : rows.filter((r) => {
    const annee = getAnnee(r[0])
    const tri = getTri(r[0])
    return annee < PREMIERE_ANNEE_APP || annee < anneeCourante
      || (annee === anneeCourante && triRank(tri) <= triRank(triCourant))
      || (publies[annee]?.[key] ?? []).includes(tri)
  })
  return {
    ...data,
    culte: garder(data.culte, "culte"),
    paix: garder(data.paix, "paix"),
    fidelite: garder(data.fidelite, "fidelite"),
    bonte: garder(data.bonte, "bonte"),
  }
}

// Trimestres publiés d'une année, par planning, lus une fois toutes les cinq
// minutes (même délai que le cache du Sheet) : `loadPlanningData` sert dix appelants.
const TTL_PUBLIES_MS = 5 * 60_000
const publiesEnCache = new Map<number, { at: number; val: Promise<Record<string, string[]>> }>()

export function trimestresPublies(annee: number): Promise<Record<string, string[]>> {
  const enCache = publiesEnCache.get(annee)
  if (enCache && Date.now() - enCache.at < TTL_PUBLIES_MS) return enCache.val
  const sources = PUBLISHABLE_PLANNINGS.map(({ key }) => nomPublication(key, annee))
  const avant = nbEchecs(...sources)
  const val = Promise.all(
    PUBLISHABLE_PLANNINGS.map(async ({ key }) => [key, await getPublishedQuarters(key, annee)] as const),
  ).then((paires) => Object.fromEntries(paires))
  const entree = { at: Date.now(), val }
  publiesEnCache.set(annee, entree)
  // Une lecture ratée ne se garde pas : la suivante relit.
  void val.then(() => { if (nbEchecs(...sources) > avant && publiesEnCache.get(annee) === entree) publiesEnCache.delete(annee) })
  return val
}

/** Lot U2 (Q5) : un dimanche d'Interfranco ou d'Intergroupe, la présidence des
 *  groupes est le nom du service (`marquerDimanchesSpeciaux`) — pas de président
 *  fantôme dans « Mes services », les rappels ni les notifications. Pur : les
 *  appelants qui assemblent eux-mêmes un `PlanningData` l'appliquent derrière
 *  `BACK_OFFICE`, comme `loadPlanningData`. */
export function avecDimanchesSpeciaux(data: PlanningData): PlanningData {
  const marquer = (rows: string[][]) => marquerDimanchesSpeciaux(rows, data.interfranco, data.intergroupe)
  return {
    ...data,
    paix: marquer(data.paix),
    fidelite: marquer(data.fidelite),
    bonte: marquer(data.bonte),
  }
}

// ─── Extraction des noms ──────────────────────────────────────────────────────

// Valeurs des colonnes "personnes" qui ne sont pas des noms
const NON_NAMES = new Set([
  "", "—", "---", "intergroupe", "inter franco", "interfranco", "louange",
  "gr louange", "grp louange", "activites", "activités", "sermon",
  "anniversaire grace church", "communion fraternelle", "equipe", "équipe",
])

function normalize(s: string): string {
  // Plie accents + casse, et neutralise les variations de ponctuation/espaces
  // ("Chlo\u00e9 W." vs "Chlo\u00e9 W", "Oriane H" vs "Oriane H.") qui font rater des
  // services \u00e0 l'appariement planning \u2194 profil (formulaire, Mes Services, rappels).
  return s
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** Normalisation publique d'un nom de planning (accents/casse/espaces) \u2014 sert \u00e0
 *  apparier `planningName` d'un profil aux noms du Google Sheet c\u00f4t\u00e9 serveur. */
export function normalizeName(s: string): string {
  return normalize(s)
}

/** Découpe une cellule de planning en noms : gère "A, B", "Piano: X, Guitare: Y"… */
export function splitNames(cell: string): string[] {
  return cell
    .replace(/"+/g, "")
    .split(/[,，;；/]/)
    .map(part => part.replace(/^[^:：]{1,12}[:：]\s*/, "").trim())
    .filter(name =>
      name.length > 1 &&
      !/\d/.test(name) &&
      !NON_NAMES.has(normalize(name))
    )
}

/** Musicien seulement : le préfixe d'instrument (« Piano: Lina R. » → « Piano ») de la part de la case qui porte `name`,
 *  tel qu'écrit, sans le deux-points ; undefined sans préfixe ou si le nom n'y est pas. Même découpe que `splitNames`. */
export function instrumentDuNom(cell: string | undefined, name: string): string | undefined {
  if (!cell) return undefined
  const target = normalize(name)
  for (const part of cell.replace(/"+/g, "").split(/[,，;；/]/)) {
    const m = /^([^:：]{1,12})[:：]\s*/.exec(part)
    if (m && normalize(part.slice(m[0].length)) === target) return m[1].trim()
  }
  return undefined
}

function cellHasName(cell: string | undefined, name: string): boolean {
  if (!cell) return false
  const target = normalize(name)
  return splitNames(cell).some(n => normalize(n) === target)
}

// Colonnes "personnes" de chaque planning : index → rôle affiché
// Exporté : le lot 17 compare ces index à ceux des colonnes de la grille
// (src/lib/planning/grilles.ts) pour que grille et Sheet ne divergent jamais.
export const CULTE_ROLES: [number, string][] = [
  [1, "Présidence"], [2, "Choriste"], [3, "Choriste"], [4, "Piano"],
  [5, "Guitare"], [6, "Batterie"], [7, "Sono"], [8, "PPT"],
  [9, "Orateur"], [10, "Traduction"], [11, "Sainte cène"],
]

// Lot U2, P5 : Percussion (groupes, index 5) et Cours (EDD, index 6), colonnes
// du Sheet de 2026 que l'app ignorait. Les lecteurs ne les rendent que derrière
// l'interrupteur (`sheets.ts`) : en ligne, ces index restent vides.
export const GROUPE_ROLES: [number, string][] = [[1, "Présidence"], [2, "Musicien"], [3, "Orateur"], [5, "Percussion"]]
// Lot F (D24, D26) : un seul planning ; le pianiste est celui du groupe.
export const FIDELITE_ROLES: [number, string][] = [[1, "Présidence"], [2, "Orateur"], [4, "Piano"], [5, "Guitare"], [6, "Batterie"]]
export const EDD_ROLES_COLS: [number, string][] = [[1, "Présidence"], [2, "Suppléant"], [3, "Piano"], [4, "Cajon"], [5, "Guitare"], [6, "Cours"]]
export const INTERGROUPE_ROLES: [number, string][] = [
  [1, "Présidence"], [2, "Choriste"], [3, "Choriste"], [4, "Choriste"],
  [5, "Piano"], [6, "Guitare"], [7, "Cajon/Batterie"], [8, "Sono"], [9, "PPT"],
  [10, "Orateur"], [11, "Traduction"],
]
export const INTERFRANCO_ROLES: [number, string][] = [
  [1, "Présidence"], [2, "Choriste"], [3, "Choriste"], [4, "Piano"],
  [5, "Guitare"], [6, "Cajon/Batterie"], [7, "Sono"], [8, "PPT"],
  [9, "Orateur"], [10, "Traduction"],
]

/** Liste alphabétique de tous les noms apparaissant dans les plannings (pour le formulaire d'inscription). */
export function collectPlanningNames(data: PlanningData): string[] {
  const seen = new Map<string, string>() // normalisé → première graphie rencontrée
  const add = (cell: string | undefined) => {
    if (!cell) return
    for (const name of splitNames(cell)) {
      const key = normalize(name)
      if (!seen.has(key)) seen.set(key, name)
    }
  }

  for (const r of data.culte) for (const [i] of CULTE_ROLES) add(r[i])
  for (const r of data.dejeuner) add(r[1])
  for (const r of data.paix) for (const [i] of GROUPE_ROLES) add(r[i])
  for (const r of data.bonte) for (const [i] of GROUPE_ROLES) add(r[i])
  for (const r of data.fidelite) for (const [i] of FIDELITE_ROLES) add(r[i])
  for (const pk of EDD_PERIODES) {
    const classes = data.edd[pk]?.classes ?? {}
    for (const cls of EDD_CLASSES) {
      for (const r of classes[cls] ?? []) for (const [i] of EDD_ROLES_COLS) add(r[i])
    }
  }
  for (const s of data.campus) { add(s.pres); add(s.ch); add(s.mu); add(s.rg) }
  for (const r of data.intergroupe) for (const [i] of INTERGROUPE_ROLES) add(r[i])
  for (const r of data.interfranco) for (const [i] of INTERFRANCO_ROLES) add(r[i])

  return [...seen.values()].sort((a, b) => a.localeCompare(b, "fr"))
}

// ─── Dérivation des rôles de service depuis le planning (pré-remplissage profil) ──

// Colonnes « personnes » → ServiceRole (null = présence sans rôle setlist : orateur
// de groupe = simple membre). Les colonnes culte Orateur/Traduction ne sont pas
// listées (pas d'accès setlist). Mêmes index que les *_ROLES ci-dessus.
const CULTE_ROLE_MAP: [number, ServiceRole | null][] = [
  [1, "presidence"], [2, "chanteur"], [3, "chanteur"], [4, "musicien"],
  [5, "musicien"], [6, "musicien"], [7, "regie"], [8, "regie"],
]
const GROUPE_ROLE_MAP: [number, ServiceRole | null][] = [[1, "presidence"], [2, "musicien"], [3, null], [5, "musicien"]]
const FIDELITE_ROLE_MAP: [number, ServiceRole | null][] = [[1, "presidence"], [2, null], [4, "musicien"], [5, "musicien"], [6, "musicien"]]
// Cours (P5) : présence sans rôle de setlist, comme le suppléant.
const EDD_ROLE_MAP: [number, ServiceRole | null][] = [[1, "presidence"], [2, null], [3, "musicien"], [4, "musicien"], [5, "musicien"], [6, null]]
const INTERGROUPE_ROLE_MAP: [number, ServiceRole | null][] = [
  [1, "presidence"], [2, "chanteur"], [3, "chanteur"], [4, "chanteur"],
  [5, "musicien"], [6, "musicien"], [7, "musicien"], [8, "regie"], [9, "regie"],
]
const INTERFRANCO_ROLE_MAP: [number, ServiceRole | null][] = [
  [1, "presidence"], [2, "chanteur"], [3, "chanteur"], [4, "musicien"],
  [5, "musicien"], [6, "musicien"], [7, "regie"], [8, "regie"],
]

/** Rôles de service par catégorie déduits du planning pour `name` (union sur l'année
 *  des feuilles chargées). Sert à pré-remplir le profil — l'utilisateur/admin ajuste
 *  ensuite. Une présence dans une colonne ajoute la catégorie (membership) même sans
 *  rôle précis (null). Intergroupe/Interfranco inclus (feuilles dédiées). */
export function deriveServiceRolesFromPlanning(
  data: PlanningData,
  name: string
): Record<string, ServiceRole[]> {
  const sr: Record<string, ServiceRole[]> = {}
  if (!name.trim()) return sr
  const ensure = (cat: string) => { if (!(cat in sr)) sr[cat] = [] }
  const addRole = (cat: string, role: ServiceRole | null) => {
    ensure(cat)
    if (role && !sr[cat].includes(role)) sr[cat].push(role)
  }
  const scan = (rows: string[][], cat: string, cols: [number, ServiceRole | null][]) => {
    for (const r of rows) for (const [i, role] of cols) if (cellHasName(r[i], name)) addRole(cat, role)
  }

  scan(data.culte, "Culte Francophone", CULTE_ROLE_MAP)
  scan(data.paix, "Groupe Paix", GROUPE_ROLE_MAP)
  scan(data.bonte, "Groupe Bonté", GROUPE_ROLE_MAP)
  scan(data.fidelite, "Groupe Fidélité", FIDELITE_ROLE_MAP)
  scan(data.intergroupe, "Intergroupe", INTERGROUPE_ROLE_MAP)
  scan(data.interfranco, "Interfranco", INTERFRANCO_ROLE_MAP)
  for (const pk of EDD_PERIODES) {
    const classes = data.edd[pk]?.classes ?? {}
    for (const cls of EDD_CLASSES) scan(classes[cls] ?? [], cls, EDD_ROLE_MAP)
  }
  for (const s of data.campus) {
    if (cellHasName(s.pres, name)) addRole("Campus", "presidence")
    if (cellHasName(s.ch, name)) addRole("Campus", "chanteur")
    if (cellHasName(s.mu, name)) addRole("Campus", "musicien")
    if (cellHasName(s.rg, name)) addRole("Campus", "regie")
  }

  return sr
}

// ─── Mes Services ─────────────────────────────────────────────────────────────

export interface ServiceEntry {
  /** Date ISO (YYYY-MM-DD) */
  date: string
  /** Ex. "Culte Franco", "Groupe Paix", "EDD 中班" */
  service: string
  /** Ex. "Piano", "Présidence" */
  role: string
  /** Heure (répétitions campus uniquement, ex. "17:00") */
  time?: string
  /** Lieu (répétitions campus uniquement, ex. "Grande Salle") */
  location?: string
  /** Date à utiliser pour retrouver la setlist quand elle diffère de `date`
   *  (répétitions campus : pointe vers la setlist de la séance). */
  setlistDate?: string
  /** Président de la séance — désambiguïse les setlists campus matin/soir
   *  d'un même jour (même date + catégorie, présidents différents). */
  leader?: string
  /** Moment de la séance Campus (matin/soir) — clé de matching exact avec la setlist. */
  moment?: "matin" | "soir"
  /** Musicien seulement : le préfixe de la case avant « : » (« Piano: Lina R. ») qui précède le nom de la personne,
   *  tel qu'écrit ; absent sans préfixe. */
  instrument?: string
}

/** Toutes les dates où `name` apparaît dans les plannings, triées chronologiquement. */
export function findMyServices(data: PlanningData, name: string): ServiceEntry[] {
  if (!name.trim()) return []
  const out: ServiceEntry[] = []
  const scan = (rows: string[][], service: string, roles: [number, string][]) => {
    // Colonne « Présidence » du planning → président de la séance, qui sert à
    // retrouver la bonne setlist quand plusieurs existent le même jour.
    const presCol = roles.find(([, role]) => role === "Présidence")?.[0]
    for (const r of rows) {
      const leader = presCol != null ? (splitNames(r[presCol] ?? "")[0] ?? "") : ""
      for (const [i, role] of roles) {
        if (cellHasName(r[i], name)) {
          const instrument = role === "Musicien" ? instrumentDuNom(r[i], name) : undefined
          out.push(instrument ? { date: r[0], service, role, leader, instrument } : { date: r[0], service, role, leader })
        }
      }
    }
  }

  scan(data.culte, "Culte Franco", CULTE_ROLES)
  scan(data.dejeuner, "Prépa. Table", [[1, "Équipe"]])
  scan(data.petitDej, "Petit déj", [[1, "Équipe"]])
  scan(data.paix, "Groupe Paix", GROUPE_ROLES)
  scan(data.bonte, "Groupe Bonté", GROUPE_ROLES)
  scan(data.fidelite, "Groupe Fidélité", FIDELITE_ROLES)
  scan(data.intergroupe, "Intergroupe", INTERGROUPE_ROLES)
  scan(data.interfranco, "Interfranco", INTERFRANCO_ROLES)
  for (const pk of EDD_PERIODES) {
    const classes = data.edd[pk]?.classes ?? {}
    for (const cls of EDD_CLASSES) {
      scan(classes[cls] ?? [], `EDD ${cls}`, EDD_ROLES_COLS)
    }
  }
  for (const s of data.campus) {
    const dt = s.date
    if (!dt) continue
    const moment = s.d.includes("Soir") ? "Campus (soir)" : "Campus (matin)"
    const seanceMoment: "matin" | "soir" = s.d.includes("Soir") ? "soir" : "matin"
    // Président de la séance (colonne PRESIDENT) : matin et soir d'un même
    // jour ont des présidents différents → sert à retrouver la bonne setlist.
    const leader = splitNames(s.pres)[0] ?? ""
    const roles: string[] = []
    if (cellHasName(s.pres, name)) roles.push("Présidence")
    if (cellHasName(s.ch, name)) roles.push("Chant")
    if (cellHasName(s.mu, name)) roles.push("Musicien")
    if (cellHasName(s.rg, name)) roles.push("Régie")
    const instrument = instrumentDuNom(s.mu, name)
    for (const role of roles) {
      const inst = role === "Musicien" && instrument ? { instrument } : {}
      out.push({ date: dt, service: moment, role, leader, moment: seanceMoment, ...inst })
      // Répétition associée : date / heure / lieu propres, distincts de la séance.
      // setlistDate = date de la séance pour lier la setlist (chants à réviser).
      if (s.ent) out.push({ date: s.ent, service: "Campus (répét.)", role, time: s.entTime, location: s.entLieu, setlistDate: dt, leader, moment: seanceMoment, ...inst })
    }
  }

  return out.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service))
}

/** Catégorie de setlist correspondant à un libellé de service de findMyServices
 *  (null si pas de setlists pour ce service, ex. Prépa. Table). */
export function serviceCategory(service: string): string | null {
  if (service === "Culte Franco") return "Culte Francophone"
  if (service.startsWith("Groupe ")) return service
  if (service.startsWith("EDD ")) return service.slice(4)
  if (service.startsWith("Campus")) return "Campus"
  if (service === "Intergroupe") return "Intergroupe"
  if (service === "Interfranco") return "Interfranco"
  return null
}

/** Nom affiché d'un service (services-2) : « Culte Franco » du planning devient « Culte Francophone » (法语崇拜),
 *  de même les groupes, l'Intergroupe et l'Interfranco ; Campus, EDD et le reste restent tels quels. */
export function nomDuService(service: string, t: (cle: string, options?: { defaultValue: string }) => string): string {
  if (service === "Culte Franco" || service.startsWith("Groupe ") || service === "Intergroupe" || service === "Interfranco") {
    return t("categories." + serviceCategory(service), { defaultValue: service })
  }
  return service
}

/** Les dates où la personne sert, avec la catégorie de setlist de chacune (lot AO, F1) : de quoi lire la setlist
 *  de ce jour-là, et elle seule (`canSeeSetlist`, src/lib/access.ts). Mêmes lignes que « Mes services »
 *  (`findMyServices`) ; une répétition du Campus compte pour la date de sa séance (`setlistDate`) ; les services sans
 *  setlist (Prépa. Table, petit déj) n'y sont pas. Sans doublon. */
export function datesServies(planning: PlanningData, planningName: string): DateServie[] {
  const vus = new Set<string>()
  const out: DateServie[] = []
  for (const e of findMyServices(planning, planningName)) {
    const categorie = serviceCategory(e.service)
    if (!categorie) continue
    const date = e.setlistDate ?? e.date
    const cle = `${date}|${categorie}|${e.moment ?? ""}`
    if (vus.has(cle)) continue
    vus.add(cle)
    out.push(e.moment ? { date, categorie, moment: e.moment } : { date, categorie })
  }
  return out
}

// ─── Séances du planning par catégorie (sélecteur de setlist) ──────────────────

export interface SetlistSeance {
  /** Catégorie de setlist (Culte Francophone, Campus, Groupe Paix, 中班, Intergroupe…) */
  category: string
  /** Date ISO YYYY-MM-DD */
  date: string
  /** Moment (Campus uniquement) — distingue matin/soir d'un même jour */
  moment?: "matin" | "soir"
  /** Président de la séance (graphie planning) */
  leader: string
  /** Libellé affichable, ex. "28/07 · Soir · Jonathan Z." ou "13/07 · Paul W." */
  label: string
}

/** Toutes les séances du planning, par catégorie de setlist, pour alimenter le
 *  sélecteur de séance du formulaire. Une entrée par date (Campus : par matin/soir).
 *  Le président sert de leader ; le moment désambiguïse les séances Campus. */
export function setlistSeances(data: PlanningData): SetlistSeance[] {
  const out: SetlistSeance[] = []
  const fmtDay = (iso: string) => { const p = iso.split("-"); return `${p[2]}/${p[1]}` }
  const pushRows = (rows: string[][], category: string) => {
    for (const r of rows) {
      const date = r[0]
      if (!date) continue
      const leader = splitNames(r[1] ?? "")[0] ?? ""
      out.push({ category, date, leader, label: `${fmtDay(date)}${leader ? " · " + leader : ""}` })
    }
  }
  pushRows(data.culte, "Culte Francophone")
  pushRows(data.paix, "Groupe Paix")
  pushRows(data.bonte, "Groupe Bonté")
  pushRows(data.fidelite, "Groupe Fidélité")
  pushRows(data.intergroupe, "Intergroupe")
  pushRows(data.interfranco, "Interfranco")
  for (const pk of EDD_PERIODES) {
    const classes = data.edd[pk]?.classes ?? {}
    for (const cls of EDD_CLASSES) pushRows(classes[cls] ?? [], cls)
  }
  for (const s of data.campus) {
    const date = s.date
    if (!date) continue
    const moment: "matin" | "soir" = s.d.includes("Soir") ? "soir" : "matin"
    const leader = splitNames(s.pres)[0] ?? ""
    const momentLabel = moment === "soir" ? "Soir" : "Matin"
    out.push({ category: "Campus", date, moment, leader, label: `${fmtDay(date)} · ${momentLabel}${leader ? " · " + leader : ""}` })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

// ─── Personnes de service à une date — tous services (côté serveur) ────────────

// Colonnes culte pour le ciblage notifications : CULTE_ROLE_MAP + Orateur/Traduction/
// Sainte cène (inclus pour les rappels « tu sers » ; serviceRole null → exclus de « setlist prête »).
const CULTE_NOTIFY_MAP: [number, ServiceRole | null][] = [...CULTE_ROLE_MAP, [9, null], [10, null], [11, null]]
const INTERGROUPE_NOTIFY_MAP: [number, ServiceRole | null][] = [...INTERGROUPE_ROLE_MAP, [10, null], [11, null]]
const INTERFRANCO_NOTIFY_MAP: [number, ServiceRole | null][] = [...INTERFRANCO_ROLE_MAP, [9, null], [10, null]]

export interface Servant {
  /** Graphie du nom telle qu'écrite dans le planning */
  name: string
  /** Catégorie de setlist (Culte Francophone, Groupe Paix, 中班, Campus…) ;
   *  null = Prépa. Table (présence sans catégorie de setlist) */
  category: string | null
  /** Rôle de service ; null = présence sans rôle exécutant (orateur, suppléant…) */
  serviceRole: ServiceRole | null
  /** Président de séance (1ʳᵉ personne de la colonne Présidence / du chant campus) —
   *  désambiguïse les séances Campus matin/soir d'un même jour */
  leader: string
  /** Moment de la séance Campus (matin/soir) — clé de matching exact avec la setlist. */
  moment?: "matin" | "soir"
}

/** Toutes les personnes de service à une date ISO donnée, tous services confondus,
 *  avec catégorie et rôle. Inverse de findMyServices restreint à une date. Cible des
 *  rappels (tous services, via `name`) et de « setlist prête » (filtré par catégorie
 *  + niveau d'accès). Noms en texte libre → appariement aux comptes via normalizeName(). */
export function servantsForDate(data: PlanningData, dateISO: string): Servant[] {
  const out: Servant[] = []
  const scan = (rows: string[][], category: string, cols: [number, ServiceRole | null][]) => {
    const presCol = cols.find(([, role]) => role === "presidence")?.[0]
    for (const r of rows) {
      if (r[0] !== dateISO) continue
      const leader = presCol != null ? (splitNames(r[presCol] ?? "")[0] ?? "") : ""
      for (const [i, role] of cols) {
        for (const name of splitNames(r[i] ?? "")) out.push({ name, category, serviceRole: role, leader })
      }
    }
  }

  scan(data.culte, "Culte Francophone", CULTE_NOTIFY_MAP)
  scan(data.paix, "Groupe Paix", GROUPE_ROLE_MAP)
  scan(data.bonte, "Groupe Bonté", GROUPE_ROLE_MAP)
  scan(data.fidelite, "Groupe Fidélité", FIDELITE_ROLE_MAP)
  scan(data.intergroupe, "Intergroupe", INTERGROUPE_NOTIFY_MAP)
  scan(data.interfranco, "Interfranco", INTERFRANCO_NOTIFY_MAP)
  for (const pk of EDD_PERIODES) {
    const classes = data.edd[pk]?.classes ?? {}
    for (const cls of EDD_CLASSES) scan(classes[cls] ?? [], cls, EDD_ROLE_MAP)
  }
  // Prépa. Table et petit déj : présence simple, sans catégorie de setlist ni rôle.
  for (const rows of [data.dejeuner, data.petitDej]) {
    for (const r of rows) {
      if (r[0] !== dateISO) continue
      for (const name of splitNames(r[1] ?? "")) out.push({ name, category: null, serviceRole: null, leader: "" })
    }
  }
  // Campus : date via le label ; matin/soir distingués par le leader (président).
  for (const s of data.campus) {
    if (s.date !== dateISO) continue
    const leader = splitNames(s.pres)[0] ?? ""
    const moment: "matin" | "soir" = s.d.includes("Soir") ? "soir" : "matin"
    for (const name of splitNames(s.pres)) out.push({ name, category: "Campus", serviceRole: "presidence", leader, moment })
    for (const name of splitNames(s.ch)) out.push({ name, category: "Campus", serviceRole: "chanteur", leader, moment })
    for (const name of splitNames(s.mu)) out.push({ name, category: "Campus", serviceRole: "musicien", leader, moment })
    for (const name of splitNames(s.rg)) out.push({ name, category: "Campus", serviceRole: "regie", leader, moment })
  }

  return out
}

interface Rehearsal {
  /** Graphie du nom telle qu'écrite dans le planning */
  name: string
  /** Heure de la répétition (ex. "17:00"), "" si non renseignée */
  time: string
  /** Lieu de la répétition (ex. "Grande Salle"), "" si non renseigné */
  location: string
}

/** Participants d'une répétition Campus dont la date (`s.ent`, déjà ISO) == dateISO,
 *  avec heure et lieu. Les participants = ceux de la séance (chant + musiciens + régie).
 *  Cible des rappels de répétition. */
export function rehearsalsForDate(data: PlanningData, dateISO: string): Rehearsal[] {
  const out: Rehearsal[] = []
  for (const s of data.campus) {
    if (s.ent !== dateISO) continue
    const time = s.entTime ?? ""
    const location = s.entLieu ?? ""
    for (const name of [...splitNames(s.pres), ...splitNames(s.ch), ...splitNames(s.mu), ...splitNames(s.rg)]) {
      out.push({ name, time, location })
    }
  }
  return out
}

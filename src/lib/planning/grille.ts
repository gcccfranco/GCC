// Lecture de la grille remplie dans l'app (lot 17, décisions D1 à D3).
//
// Lecture PUBLIQUE en REST, sans jeton, exactement comme `planningReleases`
// (releases.ts l. 83-102) : les pages planning se consultent sans compte, et le
// CSV gviz du Google Sheet l'est déjà aujourd'hui. Aucun import de
// `src/lib/firebase/*` ici : ce module est appelé par `sheets.ts`, donc aussi
// par le cron (runtime Node), où le SDK client n'a rien à faire.

import { delaiMax } from "@/lib/delaiMax"
import { GRILLES, grilleDe, type DefinitionGrille } from "./grilles"
import { noterEchec, noterLecture, nomGrille } from "./lectures"

/** Plannings dont la source est l’app (D2) : tous depuis le 19/09/2026
 *  (« pouvoir modifier tous les plannings sur le site »). */
export const PLANNINGS_APP = GRILLES.map((g) => g.key)

const FS_DOCS =
  "https://firestore.googleapis.com/v1/projects/gcclouange/databases/(default)/documents"

// Même cache court que `fetchSheet` (sheets.ts l. 64-83) : les pages planning
// sont des composants client, sans quoi chaque montage relit la grille.
const TTL_MS = 5 * 60_000
/** Une requête qui pend est abandonnée au bout de 8 secondes, comme celle du Sheet. */
const DELAI_MS = 8_000

export type LectureGrille = {
  /** Les dimanches écrits dans l'app, dans la forme de `fetchCulte` (date ISO puis les cases à l'index de leur
   *  colonne), triés. */
  rows: string[][]
  /** Les cases présentes dans les documents, `date|clé` : une case vidée dans l'app y est, un champ jamais écrit non. */
  ecrites: Set<string>
  /** La base a répondu. Sinon `rows` est la dernière copie en mémoire, ou vide : ne rien écrire d'après elle. */
  lue: boolean
  /** Lecture ratée remplacée par une copie en mémoire. */
  copie: boolean
}
type EnCache = { at: number; rows: string[][]; ecrites: Set<string> }
const cache = new Map<string, EnCache>()
// La page lit la grille deux fois au montage (par `fetchCulte` et par `useGrilleApp`) : une seule requête part.
const enVol = new Map<string, Promise<LectureGrille>>()
// Une lecture partie AVANT une écriture ne doit pas remettre en cache l'état d'avant.
const generations = new Map<string, number>()

type Doc = { fields?: Record<string, { stringValue?: string }> }

/** La grille d'un planning, et si elle a vraiment été lue. */
export function lireGrille(key: string): Promise<LectureGrille> {
  const def = grilleDe(key)
  if (!def) return Promise.resolve({ rows: [], ecrites: new Set(), lue: true, copie: false })
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) return Promise.resolve({ rows: hit.rows, ecrites: hit.ecrites, lue: true, copie: false })
  const enCours = enVol.get(key)
  if (enCours) return enCours
  const promesse = lireEnLigne(key, def, hit).finally(() => { if (enVol.get(key) === promesse) enVol.delete(key) })
  enVol.set(key, promesse)
  return promesse
}

/** Les lignes de la grille. Lecture ratée : dernière copie, sinon vide — la grille vide laisse simplement le Google
 *  Sheet parler ; l'échec est au journal (`lectures.ts`). */
export const fetchGrille = (key: string): Promise<string[][]> => lireGrille(key).then((l) => l.rows)

/** Comme `fetchGrille`, mais une lecture ratée sans copie en mémoire est une erreur, jamais « tout est vide ». */
export async function fetchGrilleStricte(key: string): Promise<string[][]> {
  const l = await lireGrille(key)
  if (!l.lue && !l.copie) throw new Error(`Grille « ${key} » illisible`)
  return l.rows
}

async function lireEnLigne(key: string, def: DefinitionGrille, hit: EnCache | undefined): Promise<LectureGrille> {
  const generation = generations.get(key) ?? 0
  noterLecture()
  try {
    const res = await fetch(`${FS_DOCS}/plannings/${key}:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: delaiMax(DELAI_MS),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "dimanches" }],
          orderBy: [{ field: { fieldPath: "date" }, direction: "ASCENDING" }],
        },
      }),
    })
    if (!res.ok) throw new Error(`Grille « ${key} » : réponse ${res.status}`)
    const largeur = Math.max(...def.colonnes.map((c) => c.index)) + 1
    const ecrites = new Set<string>()
    const rows = ((await res.json()) as { document?: Doc }[]).flatMap(({ document }) => {
      const champs = document?.fields
      const date = champs?.date?.stringValue
      if (!date) return []
      const row = Array<string>(largeur).fill("")
      row[0] = date
      for (const c of def.colonnes) {
        row[c.index] = champs?.[c.cle]?.stringValue ?? ""
        if (champs?.[c.cle] !== undefined) ecrites.add(`${date}|${c.cle}`)
      }
      return [row]
    })
    if ((generations.get(key) ?? 0) === generation) cache.set(key, { at: Date.now(), rows, ecrites })
    return { rows, ecrites, lue: true, copie: false }
  } catch {
    noterEchec(nomGrille(key), () => lireGrille(key), !!hit)
    return { rows: hit?.rows ?? [], ecrites: hit?.ecrites ?? new Set(), lue: false, copie: !!hit }
  }
}

/** Un dimanche tel que la base l'a : les champs écrits, et l'instant de sa dernière écriture. */
export type DimancheLu = { valeurs: Record<string, string>; maj?: string }

/** Les dimanches écrits de `du` à `au`, lus sans le cache : ce qu'un geste compare juste avant d'écrire. Lève si la
 *  lecture échoue. */
export async function relireDimanches(key: string, du: string, au: string): Promise<Map<string, DimancheLu>> {
  const borne = (op: string, date: string) => ({ fieldFilter: { field: { fieldPath: "date" }, op, value: { stringValue: date } } })
  const res = await fetch(`${FS_DOCS}/plannings/${key}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    signal: delaiMax(DELAI_MS),
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "dimanches" }],
        where: { compositeFilter: { op: "AND", filters: [borne("GREATER_THAN_OR_EQUAL", du), borne("LESS_THAN_OR_EQUAL", au)] } },
        orderBy: [{ field: { fieldPath: "date" }, direction: "ASCENDING" }],
      },
    }),
  })
  if (!res.ok) throw new Error(`Grille « ${key} » : réponse ${res.status}`)
  const lus = new Map<string, DimancheLu>()
  for (const { document } of (await res.json()) as { document?: Doc & { updateTime?: string } }[]) {
    const champs = document?.fields
    const date = champs?.date?.stringValue
    if (!date) continue
    lus.set(date, {
      valeurs: Object.fromEntries(Object.entries(champs ?? {}).map(([k, v]) => [k, v.stringValue ?? ""])),
      maj: document?.updateTime,
    })
  }
  return lus
}

/**
 * Les cases présentes dans les documents de la grille, `date|clé`. `fetchGrille` rend "" aussi bien
 * pour une case vidée dans l'app (écrite à "") que pour un champ jamais écrit : seul ce dernier peut
 * être repris d'un autre planning (lot F, `completerMusiciensFidelite`), sans quoi une case vidée
 * reviendrait à la relecture. Même lecture et même cache que `fetchGrille`.
 */
export const fetchCasesEcrites = (key: string): Promise<Set<string>> => lireGrille(key).then((l) => l.ecrites)

/** Oublie le cache d'un planning — après une écriture, pour que la page relue
 *  reparte de la grille et non d'un instantané d'il y a cinq minutes. */
export function oublierGrille(key: string): void {
  generations.set(key, (generations.get(key) ?? 0) + 1)
  cache.delete(key)
  enVol.delete(key)
}

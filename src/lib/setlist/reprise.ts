// Deux personnes sur la même setlist (docs/spec-corrections-depot-30-12.md, point 4) : ce que l'éditeur peut encore
// écrire quand le document a changé depuis sa lecture, et la saisie gardée sur l'appareil quand il faut choisir. Pur,
// sauf les trois dernières fonctions (localStorage).

import type { FSSetlist, SetlistItem } from "@/types/setList";

export type Champs = Partial<Omit<FSSetlist, "id" | "createdAt">>;

/** Forme comparable d'une valeur : clés triées, `null` et `undefined` retirés des objets (Firestore range les clés dans
 *  son ordre et l'app écrit un champ vide à `null`). */
function forme(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(forme);
  if (v instanceof Date) return v.toISOString();
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, forme(x)]));
  }
  return v ?? null;
}
export const memeValeur = (a: unknown, b: unknown): boolean => JSON.stringify(forme(a)) === JSON.stringify(forme(b));

/** Les champs de `saisie` qui diffèrent de `enregistre` (ce que l'éditeur a déjà écrit, ou chargé). */
export function champsChanges(saisie: Champs, enregistre: Champs): Champs {
  const cles = new Set([...Object.keys(saisie), ...Object.keys(enregistre)]) as Set<keyof Champs>;
  return Object.fromEntries([...cles].filter((k) => !memeValeur(saisie[k], enregistre[k])).map((k) => [k, saisie[k]]));
}

/** Les chants ajoutés à la fin de `connus`, si rien d'autre n'a changé dans `distants` ; sinon `null`. */
function ajoutsEnFin(connus: SetlistItem[] | undefined, distants: SetlistItem[]): SetlistItem[] | null {
  if (!connus || distants.length <= connus.length || !memeValeur(distants.slice(0, connus.length), connus)) return null;
  return distants.slice(connus.length);
}

/** Peut-on écrire `envoi` par-dessus `distant` (la setlist telle qu'elle est en base) ? `connu` : l'état d'où part
 *  la saisie ; `tente` : ce qui a été envoyé sans qu'une réponse revienne. Un champ se remplace si personne d'autre n'y a touché. Des chants
 *  ajoutés à la fin par quelqu'un d'autre se gardent : ils sont rendus, à ajouter à la saisie. Sinon `null` : à la
 *  personne de choisir. La langue se déduit des chants, elle ne compte pas. */
export function reprendre(envoi: Champs, distant: Champs, connu: Champs, tente: Champs = {}): { ajouts: SetlistItem[] } | null {
  let ajouts: SetlistItem[] = [];
  for (const k of Object.keys(envoi) as (keyof Champs)[]) {
    if (k === "isDraft" || k === "language") continue;
    if (memeValeur(distant[k], envoi[k]) || memeValeur(distant[k], connu[k]) || (k in tente && memeValeur(distant[k], tente[k]))) continue;
    const enFin = k === "items" ? ajoutsEnFin(connu.items, distant.items ?? []) ?? ajoutsEnFin(tente.items, distant.items ?? []) : null;
    if (!enFin) return null;
    ajouts = enFin;
  }
  return { ajouts };
}

/** Saisie en attente d'un choix : le formulaire, ce qu'il avait déjà enregistré, et la setlist qu'il connaissait. */
export interface SaisieGardee {
  saisie: Champs;
  enregistre: Champs;
  connu: Champs;
  /** Le jour de cette saisie (AAAA-MM-JJ) : une reprise le dit. */
  jour: string;
}

const cle = (uid: string, id: string) => `gcc-setlist-saisie:${uid}:${id}`;

export function garderSaisie(uid: string, id: string, s: SaisieGardee): void {
  try { localStorage.setItem(cle(uid, id), JSON.stringify(s, (_, v) => (v === undefined ? null : v))); } catch { /* stockage indisponible : la saisie reste à l'écran */ }
}

export function lireSaisie(uid: string, id: string): SaisieGardee | null {
  try { return JSON.parse(localStorage.getItem(cle(uid, id)) ?? "null") as SaisieGardee | null; } catch { return null; }
}

export function oublierSaisie(uid: string, id: string): void {
  try { localStorage.removeItem(cle(uid, id)); } catch { /* rien à oublier */ }
}

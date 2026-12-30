/** Ce que l'app Musiciens retient sur l'appareil (docs/spec-app-musiciens.md, D13, T3) : le dernier chant ouvert, pour
 *  rouvrir l'app dessus, et les chants récents du panneau Chants. Stockage en try/catch : indisponible = rien retenu. */

const DERNIER = "musiciens-dernier";
const RECENTS = "musiciens-recents";
const PANNEAU = "musiciens-panneau";
const MAX_RECENTS = 30;

/** Dernier chant ouvert : dans une setlist (son rang, 1-based, hors transitions) ou seul. */
export type Dernier = { setlistId: string; chant: number } | { slug: string };

export function lireDernier(): Dernier | null {
  try {
    const d = JSON.parse(localStorage.getItem(DERNIER) ?? "null");
    if (d && typeof d.setlistId === "string" && Number.isInteger(d.chant) && d.chant >= 1) return { setlistId: d.setlistId, chant: d.chant };
    if (d && typeof d.slug === "string" && d.slug) return { slug: d.slug };
  } catch { /* valeur illisible */ }
  return null;
}

export function ecrireDernier(d: Dernier) {
  try { localStorage.setItem(DERNIER, JSON.stringify(d)); } catch { /* stockage refusé */ }
  window.dispatchEvent(new Event(CHANGE_DERNIER));
}

/** Pour qui montre le chant joué (panneau Setlists) : prévenu à chaque changement de chant. */
const CHANGE_DERNIER = "musiciens-dernier-change";
export function suivreDernier(maj: () => void) {
  window.addEventListener(CHANGE_DERNIER, maj);
  return () => window.removeEventListener(CHANGE_DERNIER, maj);
}
/** Rang (1-based) du chant joué dans cette setlist, ou 0 : le lecteur joue autre chose. */
export function rangJoue(setlistId: string): number {
  const d = lireDernier();
  return d && "setlistId" in d && d.setlistId === setlistId ? d.chant : 0;
}

/** Page où l'on s'est arrêté dans le dernier chant (D13 : l'app rouvre le chant « à sa page », § 8 n° 14). `cle` dit de
 *  quel chant il s'agit (setlist ou chant seul, et sa position) ; `page` compte depuis la première page de ce chant.
 *  Sur l'appareil seulement : la mise en page, donc le nombre de pages, dépend de l'écran. */
const PAGE = "musiciens-page";
export type PageRetenue = { cle: string; page: number };
export function lirePageDernier(): PageRetenue | null {
  try {
    const d = JSON.parse(localStorage.getItem(PAGE) ?? "null");
    return d && typeof d.cle === "string" && Number.isInteger(d.page) && d.page >= 0 ? { cle: d.cle, page: d.page } : null;
  } catch { return null; }
}
export function ecrirePageDernier(p: PageRetenue) {
  try { localStorage.setItem(PAGE, JSON.stringify(p)); } catch { /* stockage refusé */ }
}

/** Oublie le dernier chant s'il vise cette setlist ou ce chant (disparu, accès retiré) : l'app se rouvrira sur le
 *  panneau Setlists au lieu de revenir buter dessus. On écrit « null » au lieu d'effacer la clé : elle est suivie sur
 *  le compte (reglagesCompte.ts), et une clé absente y garderait l'ancienne adresse. */
export function oublierDernier(vise: { setlistId: string } | { slug: string }) {
  const d = lireDernier();
  if (!d) return;
  const meme = "slug" in vise ? "slug" in d && d.slug === vise.slug : "setlistId" in d && d.setlistId === vise.setlistId;
  if (!meme) return;
  try { localStorage.setItem(DERNIER, "null"); } catch { /* stockage refusé */ }
}

/** Adresse qui rouvre ce dernier chant. */
export function adresseDernier(d: Dernier): string {
  return "slug" in d ? `/musiciens/chants/${encodeURIComponent(d.slug)}` : `/musiciens/setlists/${encodeURIComponent(d.setlistId)}?chant=${d.chant}`;
}

export function lireRecents(): string[] {
  try {
    const r = JSON.parse(localStorage.getItem(RECENTS) ?? "[]");
    return Array.isArray(r) ? r.filter((s): s is string => typeof s === "string") : [];
  } catch { return []; }
}

/** Le chant passe en tête des récents. */
export function noterRecent(slug: string) {
  try { localStorage.setItem(RECENTS, JSON.stringify([slug, ...lireRecents().filter((s) => s !== slug)].slice(0, MAX_RECENTS))); } catch { /* stockage refusé */ }
}

/** Panneau de gauche laissé ouvert (épinglé) : il reste ouvert d'un chant à l'autre, même quand l'adresse change. */
export type PanneauGauche = "chants" | "sections" | "setlists";
export function lirePanneau(): PanneauGauche | null {
  try {
    const p = sessionStorage.getItem(PANNEAU);
    return p === "chants" || p === "sections" || p === "setlists" ? p : null;
  } catch { return null; }
}
export function ecrirePanneau(p: PanneauGauche | null) {
  try { if (p) sessionStorage.setItem(PANNEAU, p); else sessionStorage.removeItem(PANNEAU); } catch { /* stockage refusé */ }
}

/** Dernière setlist ouverte dans le lecteur : « Ajouter à « … » » du menu du chant, pour un chant joué seul (T6). */
const DERNIERE_SETLIST = "musiciens-derniere-setlist";
/** `par` : le compte qui peut la modifier (absent : elle ne se propose pas, l'écriture serait refusée). */
export type SetlistVue = { id: string; titre: string; par?: string };

export function lireDerniereSetlist(): SetlistVue | null {
  try {
    const d = JSON.parse(localStorage.getItem(DERNIERE_SETLIST) ?? "null");
    return d && typeof d.id === "string" && typeof d.titre === "string" ? { id: d.id, titre: d.titre, par: typeof d.par === "string" ? d.par : undefined } : null;
  } catch { return null; }
}

export function ecrireDerniereSetlist(s: SetlistVue) {
  try { localStorage.setItem(DERNIERE_SETLIST, JSON.stringify(s)); } catch { /* stockage refusé */ }
}

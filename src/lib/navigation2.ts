// Navigation 2.0 de l'app GCC (lot AY, docs/spec-navigation-2.md, modèle A) : quatre onglets, Accueil · Planning ·
// Louange · Église, le profil en cercle, plus de visiteur. Derrière `NEXT_PUBLIC_NAVIGATION_2`, éteint par défaut
// (§ 2.1, sur le modèle de `RETRAIT_LOUANGE`) : éteint, aucun composant nouveau n'est monté et l'app reste celle
// d'aujourd'hui. Timothée pose la variable sur Vercel quand il le décide.
export const NAVIGATION_2 = process.env.NEXT_PUBLIC_NAVIGATION_2 === "1";

/** Les adresses ouvertes sans session (§ 2.5) : la connexion (mot de passe oublié compris), l'inscription, et l'app
 *  GCC Louange, qui a sa garde. Les routes API et les fichiers ne passent pas par les pages. */
export function estOuverteSansSession(pathname: string): boolean {
  const p = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return ["/login", "/signup", "/musiciens"].some((m) => p === m || p.startsWith(`${m}/`));
}

/** Retenus sur l'appareil : le dernier segment de Louange (Setlists ou Chants), le dernier planning ouvert. */
const CLE_LOUANGE = "gcc-nav2-louange";
const CLE_PLANNING = "gcc-nav2-planning";
const PLANNINGS = ["culte", "groupes", "edd", "table", "campus", "intergroupe", "interfranco"] as const;

function lire(cle: string): string | null {
  try { return localStorage.getItem(cle); } catch { return null; }
}
function ecrire(cle: string, valeur: string) {
  try { localStorage.setItem(cle, valeur); } catch { /* stockage indisponible */ }
}

/** Retient le segment de Louange et le planning de l'adresse vue (appelé à chaque changement de page). */
export function retenirAdresseNav2(pathname: string, search = "") {
  const p = pathname.replace(/\/$/, "");
  if (p === "/songs" || p.startsWith("/songs/")) ecrire(CLE_LOUANGE, "/songs");
  else if (p === "/setlists" || p.startsWith("/setlists/")) ecrire(CLE_LOUANGE, "/setlists");
  const planning = /^\/planning\/([a-z]+)$/.exec(p)?.[1];
  if (planning && (PLANNINGS as readonly string[]).includes(planning)) ecrire(CLE_PLANNING, `/planning/${planning}${search}`);
}

/** L'onglet Louange rouvre le dernier segment vu (Setlists au départ, le premier). */
export function adresseLouange(): string {
  return lire(CLE_LOUANGE) === "/songs" ? "/songs" : "/setlists";
}

/** `/planning` et l'onglet Planning ouvrent le dernier planning vu (Culte au départ, § 3.1). */
export function adressePlanning(): string {
  const a = lire(CLE_PLANNING);
  return a && /^\/planning\/[a-z]+(\?|$)/.test(a) ? a : "/planning/culte";
}

/** L'adresse d'un onglet de la barre : Louange et Planning rouvrent la dernière adresse vue ; les autres, la leur. */
export function hrefOnglet(href: string): string {
  if (href === "/setlists") return adresseLouange();
  if (href === "/planning") return adressePlanning();
  return href;
}

/** La barre d'onglets disparaît en création ou modification de setlist (§ 2.4, règle 5). */
export function sansBarreOnglets(pathname: string): boolean {
  const p = pathname.replace(/\/$/, "");
  return p === "/setlists/new" || /^\/setlists\/[^/]+\/edit$/.test(p);
}

/** Posé dans l'en-tête avant le premier dessin, comme `SCRIPT_BARRE_REDUITE` : le Back-Office (`data-bo`) garde sa
 *  barre du haut, rien ne saute au chargement. `RetenirNav2` le tient à jour d'une page à l'autre. */
export const SCRIPT_NAV2 = `try{if(location.pathname.indexOf('/back-office')===0)document.documentElement.dataset.bo=''}catch(e){}`;

/** Retrait du mode louange et de l'espace Musiciens du site principal (docs/spec-app-musiciens.md, T9, § 4.5) :
 *  coupé tant que la variable n'est pas posée. Timothée la pose sur Vercel quand le sous-domaine Musiciens est branché
 *  (§ 4.6), comme `NEXT_PUBLIC_BACK_OFFICE` : la branche peut aller sur `main` avant, sans rien retirer en ligne. */
export const RETRAIT_LOUANGE = process.env.NEXT_PUBLIC_APP_MUSICIENS === "1";

/** Hôte de l'app Musiciens vu depuis le site principal : `musiciens.<hôte sans www.>` ; `null` en local et sur une
 *  adresse sans domaine (localhost, IP), où l'app vit sous `/musiciens` du même site. */
export function hoteMusiciens(host: string): string | null {
  const nom = host.split(":")[0];
  if (nom === "localhost" || /^[\d.]+$/.test(nom) || !nom.includes(".") || nom.startsWith("musiciens.")) return null;
  return `musiciens.${host.replace(/^www\./, "")}`;
}

/** Adresse, depuis le site principal, d'un chemin de l'app Musiciens (`/musiciens/...`). */
export function adresseApp(chemin: string, loc: { protocol: string; host: string } = window.location): string {
  const hote = hoteMusiciens(loc.host);
  return hote ? `${loc.protocol}//${hote}${chemin}` : chemin;
}

/** L'app ouverte par le Profil de GCC, dans la même fenêtre : son panneau d'accueil montre « ‹ GCC » (D1, 17/12/2026).
 *  Ouverte par son icône, rien : `sessionStorage` ne vit que le temps de la fenêtre. */
const DEPUIS_GCC = "musiciens-depuis-gcc";
export function marquerDepuisGcc() {
  try { sessionStorage.setItem(DEPUIS_GCC, "1"); } catch { /* stockage indisponible */ }
}
export function depuisGcc(): boolean {
  try { return sessionStorage.getItem(DEPUIS_GCC) === "1"; } catch { return false; }
}

/** Adresse de GCC (l'app principale) depuis l'app Musiciens : l'hôte sans `musiciens.` sur le sous-domaine, sinon le
 *  même site (en local). */
export function adresseGcc(): string {
  if (typeof window === "undefined") return "/planning/";
  const { protocol, host } = window.location;
  return host.startsWith("musiciens.") ? `${protocol}//${host.slice("musiciens.".length)}/planning/` : "/planning/";
}

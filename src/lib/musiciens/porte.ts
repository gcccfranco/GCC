/** Porte de l'app Musiciens (docs/spec-app-musiciens.md, § 4.1) : le sous-domaine `musiciens.<domaine>`. */
export const PREFIXE_HOTE_MUSICIENS = "musiciens.";

const PREFIXES_PERMIS = ["/musiciens", "/songs", "/api/", "/_next/", "/sw.js", "/jianpu/", "/fonts/"];

/** Que faire d'une requête : `null` = laisser passer, sinon réécrire vers un chemin ou rediriger vers l'hôte principal. */
export function aiguiller(host: string, pathname: string): null | { reecrire: string } | { hotePrincipal: string } {
  if (!host.startsWith(PREFIXE_HOTE_MUSICIENS)) return null;
  if (pathname === "/") return { reecrire: "/musiciens" };
  // Un fichier (extension) passe tel quel : /icon.png, /songs-index.json, /manifest.webmanifest…
  if (PREFIXES_PERMIS.some((p) => pathname.startsWith(p)) || /\.[a-z0-9]+$/i.test(pathname)) return null;
  return { hotePrincipal: host.slice(PREFIXE_HOTE_MUSICIENS.length) };
}

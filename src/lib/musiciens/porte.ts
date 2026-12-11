/** Porte de l'app Musiciens (docs/spec-app-musiciens.md, § 4.1) : le sous-domaine `musiciens.<domaine>`. */
import { hoteMusiciens } from "@/lib/musiciens/retrait";
export const PREFIXE_HOTE_MUSICIENS = "musiciens.";

// La connexion se fait sur l'hôte de l'app : la session Firebase Auth est rangée par origine (relecture de fin de lot).
const PREFIXES_PERMIS = ["/musiciens", "/songs", "/api/", "/_next/", "/sw.js", "/jianpu/", "/fonts/", "/login", "/signup", "/profil"];

/** Que faire d'une requête : `null` = laisser passer, sinon réécrire vers un chemin ou rediriger vers l'hôte principal. */
export function aiguiller(host: string, pathname: string): null | { reecrire: string } | { hotePrincipal: string } {
  if (!host.startsWith(PREFIXE_HOTE_MUSICIENS)) return null;
  if (pathname === "/") return { reecrire: "/musiciens" };
  // Un fichier (extension) passe tel quel : /icon.png, /songs-index.json, /manifest.webmanifest…
  if (PREFIXES_PERMIS.some((p) => pathname.startsWith(p)) || /\.[a-z0-9]+$/i.test(pathname)) return null;
  return { hotePrincipal: host.slice(PREFIXE_HOTE_MUSICIENS.length) };
}

/** T9 (§ 4.5), retrait en place, sur le site principal : `/harmonie…` et `/accords` renvoient à leur place dans l'app
 *  Musiciens (`/musiciens/…`, sur son hôte quand il y en a un). `/accords?accord=…` reste ouvert : c'est le
 *  dictionnaire ouvert depuis le panneau d'un accord d'un chant (planche, bande 9). Rend l'hôte (ou `null` : le même)
 *  et le chemin, ou `null` : laisser passer. */
export function renvoiRetrait(host: string, pathname: string, search: URLSearchParams): null | { hote: string | null; chemin: string } {
  if (host.startsWith(PREFIXE_HOTE_MUSICIENS)) return null;
  const sous = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  if (!sous("/harmonie") && !(sous("/accords") && !search.has("accord"))) return null;
  return { hote: hoteMusiciens(host), chemin: `/musiciens${pathname}` };
}

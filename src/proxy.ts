import { NextResponse, type NextRequest } from "next/server";
import { aiguiller, renvoiRetrait } from "@/lib/musiciens/porte";
import { RETRAIT_LOUANGE } from "@/lib/musiciens/retrait";

// Porte de l'app Musiciens (§ 4.1) : sur `musiciens.*`, `/` sert l'app et le reste du site renvoie à l'hôte principal.
export function proxy(req: NextRequest) {
  const host = req.headers.get("host") ?? "";
  const cible = aiguiller(host, req.nextUrl.pathname);
  const url = req.nextUrl.clone();
  // T9 (§ 4.5) : l'espace Musiciens du site principal renvoie à l'app Musiciens.
  const renvoi = !cible && RETRAIT_LOUANGE ? renvoiRetrait(host, req.nextUrl.pathname, req.nextUrl.searchParams) : null;
  if (renvoi) {
    url.pathname = renvoi.chemin;
    if (renvoi.hote) url.host = renvoi.hote;
    return NextResponse.redirect(url, 307);
  }
  if (!cible) return NextResponse.next();
  if ("reecrire" in cible) {
    url.pathname = cible.reecrire;
    return NextResponse.rewrite(url);
  }
  url.host = cible.hotePrincipal;
  return NextResponse.redirect(url, 307);
}

// Là où il n'agit jamais (`aiguiller` laisse passer /api/, /_next/, /jianpu/, /fonts/ et tout fichier ; `renvoiRetrait`
// ne vise que /harmonie et /accords), il ne tourne pas : ni sur les scans, ni sur les polices, ni sur les routes API.
export const config = { matcher: ["/((?!api/|_next/|jianpu/|fonts/|.*\\.[a-zA-Z0-9]+$).*)"] };

import { NextResponse, type NextRequest } from "next/server";
import { aiguiller } from "@/lib/musiciens/porte";

// Porte de l'app Musiciens (§ 4.1) : sur `musiciens.*`, `/` sert l'app et le reste du site renvoie à l'hôte principal.
export function proxy(req: NextRequest) {
  const host = req.headers.get("host") ?? "";
  const cible = aiguiller(host, req.nextUrl.pathname);
  if (!cible) return NextResponse.next();
  const url = req.nextUrl.clone();
  if ("reecrire" in cible) {
    url.pathname = cible.reecrire;
    return NextResponse.rewrite(url);
  }
  url.host = cible.hotePrincipal;
  return NextResponse.redirect(url, 307);
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };

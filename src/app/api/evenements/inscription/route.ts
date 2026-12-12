import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/push/admin";
import { limiteSansCompte } from "@/lib/evenements/limiteAdresse";
import { HttpError, ID, errorResponse, inscrire, nomsInvitesValides, optionalUser } from "@/lib/evenements/serveur";
import { BACK_OFFICE } from "@/lib/backOffice"
import { NAVIGATION_2 } from "@/lib/navigation2"

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hits = new Map<string, number[]>();

// Inscription à un évènement (lot 6, docs/spec-evenements.md). Avec compte :
// une place au nom du profil (id = uid) ; lot BA (docs/spec-inscription-invites.md),
// `ajouter` : des invités nommés ajoutés à ceux du membre, comptés dans les places.
// Sans compte, si l'organisateur l'autorise : nom + invités, id aléatoire. Le compteur `inscrits` (personnes + invités) et la place sont
// écrits dans une même transaction ; refus si l'inscription se fait sur un
// formulaire externe (lot 11), si c'est fermé, pas encore ouvert, terminé,
// commencé ou complet (période d'inscription, 17/09/2026). Sans compte : au plus
// 5 inscriptions par adresse et par 10 minutes (429), 60 places par évènement (409). La transaction est
// `inscrire` (src/lib/evenements/serveur.ts), testable avec une base simulée.

export async function POST(req: NextRequest) {
  // Back-office coupé (lot 18, docs/spec-mise-en-ligne.md) : la route n'existe pas en ligne.
  if (!BACK_OFFICE) return new Response(null, { status: 404 })
  try {
    const user = await optionalUser(req);
    const body = (await req.json().catch(() => ({}))) as { evenementId?: unknown; invites?: unknown; nom?: unknown; ajouter?: unknown };
    const evenementId = typeof body.evenementId === "string" && ID.test(body.evenementId) ? body.evenementId : null;
    // `invites` en nombre : l'inscription sans compte, et le client d'avant le lot BA (0 accepté, plus refusé par inscrire).
    const invites = body.invites === undefined ? 0 : Number.isInteger(body.invites) && (body.invites as number) >= 0 && (body.invites as number) <= 5 ? (body.invites as number) : null;
    const ajouter = body.ajouter === undefined ? [] : nomsInvitesValides(body.ajouter);
    const nomLibre = typeof body.nom === "string" ? body.nom.trim().slice(0, 40) : "";
    if (!evenementId || invites === null || ajouter === null) throw new HttpError(400, "Requête incomplète");
    if (!user && ajouter.length) throw new HttpError(401, "Non authentifié", "nonAuthentifie");
    if (!user && !nomLibre) throw new HttpError(401, "Non authentifié", "nonAuthentifie");
    // Navigation 2.0 (§ 2.5) : plus de visiteur, plus d'inscription sans compte (la route restait ouverte à qui connaît l'adresse).
    if (!user && NAVIGATION_2) throw new HttpError(401, "Non authentifié", "nonAuthentifie");
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (limiteSansCompte(user, hits, ip, Date.now())) throw new HttpError(429, "Trop de demandes, réessaie plus tard.", "tropDeDemandes");

    const result = await inscrire(adminDb(), user, { evenementId, invites, nomLibre, ajouter });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return errorResponse(e);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/push/admin";
import { HttpError, ID, desinscrire, errorResponse, optionalUser } from "@/lib/evenements/serveur";
import { BACK_OFFICE } from "@/lib/backOffice"

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Désinscription (lot 6) : soi-même (jeton, tant que l'évènement n'a pas
// commencé), ou une inscription donnée par l'organisateur ou la coordination
// (sans compte compris). Lot BA (docs/spec-inscription-invites.md) : `inviteId`
// retire un seul invité ; sans lui, l'inscription part avec tous ses invités.
// Compteur, place et invités dans la même transaction (`desinscrire`, src/lib/evenements/serveur.ts).

export async function POST(req: NextRequest) {
  // Back-office coupé (lot 18, docs/spec-mise-en-ligne.md) : la route n'existe pas en ligne.
  if (!BACK_OFFICE) return new Response(null, { status: 404 })
  try {
    const body = (await req.json().catch(() => ({}))) as { evenementId?: unknown; inscriptionId?: unknown; inviteId?: unknown };
    const valide = (v: unknown) => (typeof v === "string" && ID.test(v) ? v : null);
    const evenementId = valide(body.evenementId);
    // Un `inviteId` ou un `inscriptionId` donné mais mal formé ne retombe jamais sur « tout désinscrire ».
    const inscriptionId = valide(body.inscriptionId);
    const inviteId = valide(body.inviteId);
    if (!evenementId || (body.inscriptionId != null && !inscriptionId) || (body.inviteId != null && !inviteId)) {
      throw new HttpError(400, "Requête incomplète");
    }
    const user = await optionalUser(req);
    if (!user) throw new HttpError(401, "Non authentifié", "nonAuthentifie");
    const result = await desinscrire(adminDb(), user, { evenementId, inscriptionId, inviteId });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return errorResponse(e);
  }
}

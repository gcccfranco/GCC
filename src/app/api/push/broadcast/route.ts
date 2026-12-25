import { NextResponse, type NextRequest } from "next/server";
import { sendPushToAll } from "@/lib/push/send";
import { recordNotification } from "@/lib/push/notifications";
import { lireCorpsBroadcast } from "@/lib/push/bornes";
import { errorResponse } from "@/lib/evenements/serveur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Diffusion d'une notification à TOUS les abonnés (toute personne ayant activé
// les notifications). Action sensible → protégée par CRON_SECRET.
//
// Exemple :
//   curl -X POST https://<site>/api/push/broadcast \
//     -H "Authorization: Bearer $CRON_SECRET" \
//     -H "Content-Type: application/json" \
//     -d '{"title":"Annonce","body":"Message à tous","url":"/"}'

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authz = req.headers.get("authorization");
  if (!secret || authz !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  let corps: ReturnType<typeof lireCorpsBroadcast>;
  try {
    corps = lireCorpsBroadcast(await req.json().catch(() => ({})));
  } catch (e) {
    return errorResponse(e);
  }
  const { title, body, url: safeUrl } = corps;
  const result = await sendPushToAll({ title, body, url: safeUrl });
  await recordNotification({ title, body, url: safeUrl, kind: "broadcast", everyone: true });
  return NextResponse.json({ ok: true, ...result });
}

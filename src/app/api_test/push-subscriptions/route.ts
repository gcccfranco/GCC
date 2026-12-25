export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { pushSubscriptions } from "@/db/schema";
import { api, bad, body } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

function subscriptionId(uid: string, endpoint: string): string {
  const hash = createHash("sha256").update(endpoint).digest("hex");
  return `${uid}__${hash}`;
}

export const PUT = api(async (req) => {
  const me = await requireMe(req);
  const data = await body<{ endpoint?: unknown; p256dh?: unknown; auth?: unknown; ua?: unknown }>(req);
  if (typeof data.endpoint !== "string" || !data.endpoint.startsWith("https://") || data.endpoint.length > 4096) {
    throw bad("endpoint invalide");
  }
  if (typeof data.p256dh !== "string" || !data.p256dh || typeof data.auth !== "string" || !data.auth) {
    throw bad("clés d'abonnement invalides");
  }
  if (data.ua !== undefined && (typeof data.ua !== "string" || data.ua.length > 1000)) {
    throw bad("ua invalide");
  }
  const id = subscriptionId(me.uid, data.endpoint);
  const set = {
    uid: me.uid,
    endpoint: data.endpoint,
    p256dh: data.p256dh,
    auth: data.auth,
    ua: typeof data.ua === "string" ? data.ua : null,
    createdAt: new Date().toISOString(),
  };
  await db.insert(pushSubscriptions).values({ id, ...set })
    .onConflictDoUpdate({ target: pushSubscriptions.id, set });
  return { ok: true };
});

export const DELETE = api(async (req) => {
  const me = await requireMe(req);
  const data = await body<{ endpoint?: unknown }>(req);
  if (typeof data.endpoint !== "string" || data.endpoint.length > 4096) throw bad("endpoint invalide");
  await db.delete(pushSubscriptions).where(and(
    eq(pushSubscriptions.id, subscriptionId(me.uid, data.endpoint)),
    eq(pushSubscriptions.uid, me.uid),
  ));
  return { ok: true };
});

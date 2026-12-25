export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { and, desc, gt, or, eq, sql } from "drizzle-orm";
import { notifications } from "@/db/schema";
import { api, intQuery } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";
import { toNotif } from "@/lib/server/repo/notifications";

/** getNotifsSince(sinceMs, max) — `?since=<ms>&max=<n>`, les plus récentes d'abord.
 *  Le ciblage (`everyone` ou destinataire) est désormais appliqué ICI : avant, le client recevait tout et triait.
 *  Si ton ciblage côté client est plus riche, assouplis la clause. */
export const GET = api(async (req) => {
  const me = await requireMe(req);
  const since = Number(req.nextUrl.searchParams.get("since")) || 0;
  const rows = await db.select().from(notifications).where(and(
    since > 0 ? gt(notifications.createdAt, new Date(since)) : undefined,
    or(eq(notifications.everyone, true), sql`${notifications.recipients}::jsonb @> ${JSON.stringify([me.uid])}::jsonb`),
  )).orderBy(desc(notifications.createdAt)).limit(intQuery(req.nextUrl, "max", 50));
  return rows.map(toNotif);
});

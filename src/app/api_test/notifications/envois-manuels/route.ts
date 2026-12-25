export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { desc, eq } from "drizzle-orm";
import { notifications } from "@/db/schema";
import { api, intQuery } from "@/lib/server/http";
import { isCoordination, requireMe, requireThat } from "@/lib/server/access";
import { db } from "@/lib/server/db";
import { toNotif } from "@/lib/server/repo/notifications";

/** getEnvoisManuels(max) — les derniers envois de Notifier (`kind = 'manual'`, B11). */
export const GET = api(async (req) => {
  requireThat(isCoordination(await requireMe(req)));
  const rows = await db.select().from(notifications).where(eq(notifications.kind, "manual"))
    .orderBy(desc(notifications.createdAt)).limit(intQuery(req.nextUrl, "max", 20));
  return rows.map(toNotif);
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { count, eq } from "drizzle-orm";
import { reports } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

/** compterEnAttente("reports") — pastille de Messages (admins). */
export const GET = api(async (req) => {
  requireAdmin(await requireMe(req));
  const [r] = await db.select({ n: count() }).from(reports).where(eq(reports.status, "pending"));
  return { count: r.n };
});

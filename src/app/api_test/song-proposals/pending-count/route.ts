export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { count, eq } from "drizzle-orm";
import { songProposals } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

/** compterEnAttente("songProposals") — pastille de Messages (admins). */
export const GET = api(async (req) => {
  requireAdmin(await requireMe(req));
  const [r] = await db.select({ n: count() }).from(songProposals).where(eq(songProposals.status, "pending"));
  return { count: r.n };
});

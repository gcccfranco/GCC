export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { coursProgres } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

/** getProgresDeLEquipe() → { <uid>: { <chapitre>: date } } — admins seulement (C4). */
export const GET = api(async (req) => {
  requireAdmin(await requireMe(req));
  return Object.fromEntries((await db.select().from(coursProgres)).map((r) => [r.id, r.fini]));
});

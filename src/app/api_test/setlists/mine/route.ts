export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { desc, eq } from "drizzle-orm";
import { setlists } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { NON_BROUILLON, NON_CORBEILLE, SANS_FETES, listSetlists, toSetlist } from "@/lib/server/repo/setlists";

/** getMySetlists(uid) — mes copies privées (le compte connecté), la plus récente d'abord. */
export const GET = api(async (req) => {
  const me = await requireMe(req);
  const rows = await listSetlists(
    [eq(setlists.ownerId, me.uid), eq(setlists.isPrivate, true), NON_BROUILLON, SANS_FETES, NON_CORBEILLE],
    [desc(setlists.createdAt)]);
  return rows.map(toSetlist);
});

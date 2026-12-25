export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { sql } from "drizzle-orm";
import { setlists } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { NON_BROUILLON, NON_CORBEILLE, SANS_FETES, listSetlists, toSetlist } from "@/lib/server/repo/setlists";

/** getSetlistsPartagees(uid) — celles dont je suis de l'équipe (`editeurs`), brouillons écartés. */
export const GET = api(async (req) => {
  const me = await requireMe(req);
  const rows = await listSetlists([
    sql`${setlists.editeurs}::jsonb @> ${JSON.stringify([me.uid])}::jsonb`,
    NON_BROUILLON,
    SANS_FETES,
    NON_CORBEILLE,
  ]);
  return rows.map(toSetlist);
});

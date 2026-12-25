export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { desc, isNotNull } from "drizzle-orm";
import { setlists } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { NON_BROUILLON, SANS_FETES, listSetlists, toSetlist } from "@/lib/server/repo/setlists";

export const GET = api(async (req) => {
  await requireMe(req);
  const rows = await listSetlists(
    [isNotNull(setlists.supprimeeLe), NON_BROUILLON, SANS_FETES],
    [desc(setlists.supprimeeLe)],
  );
  return rows.map(toSetlist);
});

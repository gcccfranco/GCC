export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { desc, eq } from "drizzle-orm";
import { setlistHistory } from "@/db/schema";
import { api, intQuery } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

type P = { id: string };

export const GET = api<P>(async (req, { id }) => {
  await requireMe(req);
  let query = db.select().from(setlistHistory).where(eq(setlistHistory.setlistId, id)).orderBy(desc(setlistHistory.at)).$dynamic();
  if (req.nextUrl.searchParams.has("limit")) {
    query = query.limit(intQuery(req.nextUrl, "limit", 1, 500));
  }
  return query;
});

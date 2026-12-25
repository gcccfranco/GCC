export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { setlistVersions } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

type P = { id: string };

export const GET = api<P>(async (req, { id }) => {
  await requireMe(req);
  const rows = await db.select().from(setlistVersions).where(eq(setlistVersions.setlistId, id));
  return Object.fromEntries(rows.map((row) => [row.uid, {
    authorUid: row.authorUid ?? row.uid,
    authorName: row.authorName ?? "",
    items: row.items ?? {},
    choices: row.choices ?? {},
  }]));
});

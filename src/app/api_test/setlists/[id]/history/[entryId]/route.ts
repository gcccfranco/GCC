export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { and, eq } from "drizzle-orm";
import { setlistHistory } from "@/db/schema";
import { api, bad, forbidden, notFound, text } from "@/lib/server/http";
import { canEditSetlist, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";
import { getSetlistRow } from "@/lib/server/repo/setlists";

type P = { id: string; entryId: string };

export const PATCH = api<P>(async (req, { id, entryId }) => {
  const me = await requireMe(req);
  const setlist = await getSetlistRow(id);
  if (!setlist || setlist.supprimeeLe) throw notFound("Setlist introuvable");
  if (!canEditSetlist(me, setlist)) throw forbidden();

  const data = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!data || data.authorUid !== me.uid || !Array.isArray(data.changes)) {
    throw bad("Entrée d'historique invalide");
  }
  const authorName = text(data.authorName, "authorName", 200);
  const values = {
    authorUid: me.uid,
    authorName,
    changes: data.changes,
    at: new Date(),
  };
  await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(setlistHistory)
      .where(and(eq(setlistHistory.setlistId, id), eq(setlistHistory.id, entryId)))
      .for("update");
    if (existing && existing.authorUid !== me.uid) throw forbidden();
    if (existing) {
      await tx.update(setlistHistory).set(values)
        .where(and(eq(setlistHistory.setlistId, id), eq(setlistHistory.id, entryId)));
    } else {
      await tx.insert(setlistHistory).values({ setlistId: id, id: entryId, ...values });
    }
  });
  return { ok: true };
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { api, bad, body, ident, text } from "@/lib/server/http";
import { requireMe, requireSelfOrAdmin } from "@/lib/server/access";
import { coursProgres } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { db, first } from "@/lib/server/db";

type P = { uid: string };

/** getCoursProgres(uid) → { <id chapitre>: date ISO } (canReadCoursProgres : soi-même ou admin). */
export const GET = api<P>(async (req, { uid }) => {
  requireSelfOrAdmin(await requireMe(req), uid);
  return first(await db.select().from(coursProgres).where(eq(coursProgres.id, uid)))?.fini ?? {};
});

/** marquerChapitre(uid, id, date) — `{ id, date }` ; `date: null` = « Annuler ». Un seul chapitre à la fois :
 *  deux appareils qui cochent deux chapitres ne s'écrasent pas. */
export const PATCH = api<P>(async (req, { uid }) => {
  const me = await requireMe(req);
  if (me.uid !== uid) throw bad("On ne coche que ses propres chapitres");
  const b = await body(req);
  const id = ident(b.id, "id");
  if (b.date === null) {
    await db.update(coursProgres)
      .set({ fini: sql`(coalesce(${coursProgres.fini}, '{}')::jsonb - ${id}::text)::text` })
      .where(eq(coursProgres.id, uid));
  } else {
    const fini = { [id]: text(b.date, "date", 40) };
    await db.insert(coursProgres).values({ id: uid, fini })
      .onConflictDoUpdate({
        target: coursProgres.id,
        set: { fini: sql`(coalesce(${coursProgres.fini}, '{}')::jsonb || ${JSON.stringify(fini)}::jsonb)::text` },
      });
  }
  return { ok: true };
});

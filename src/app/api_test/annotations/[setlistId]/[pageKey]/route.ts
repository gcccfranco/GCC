export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { annotations } from "@/db/schema";
import { api, body, notFound, text } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db, first } from "@/lib/server/db";

type P = { setlistId: string; pageKey: string };
/** Même clé qu'avant dans Firestore : une page, une personne, une setlist. */
const cle = (uid: string, p: P) => `${uid}__${p.setlistId}__${p.pageKey}`;

/** loadAnnotation — les annotations sont personnelles : toujours celles de la personne connectée.
 *  404 = pas de document (page vide) ; une vraie panne renvoie 5xx, que le client ne doit pas lire comme « vide ». */
export const GET = api<P>(async (req, p) => {
  const me = await requireMe(req);
  const r = first(await db.select().from(annotations).where(eq(annotations.id, cle(me.uid, p))));
  if (!r || r.strokes === null) throw notFound("Pas d'annotation");
  return { strokes: r.strokes };
});

/** saveAnnotation — traits vectoriels sérialisés (JSON texte). */
export const PUT = api<P>(async (req, p) => {
  const me = await requireMe(req);
  const { strokes } = await body<{ strokes?: unknown }>(req);
  const set = { strokes: text(strokes, "strokes", 5_000_000), updatedAt: new Date() };
  await db.insert(annotations).values({ id: cle(me.uid, p), ...set })
    .onConflictDoUpdate({ target: annotations.id, set });
  return { ok: true };
});

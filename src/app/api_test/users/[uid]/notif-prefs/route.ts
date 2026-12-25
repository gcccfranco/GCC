export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { notifPrefs } from "@/db/schema";
import { api, bad, body, forbidden } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db, first } from "@/lib/server/db";
import { NOTIF_TYPES, type NotifType } from "@/types/user";

type P = { uid: string };
const TYPES = NOTIF_TYPES;

/** getNotifPrefs(uid) — `prefs` vide si rien d'enregistré : le client applique DEFAULT_NOTIF_PREFS. */
export const GET = api<P>(async (req, { uid }) => {
  await requireMe(req);
  const r = first(await db.select().from(notifPrefs).where(eq(notifPrefs.id, uid)));
  const prefs: Partial<Record<NotifType, boolean>> = {};
  for (const key of TYPES) if (r?.[key] != null) prefs[key] = r[key]!;
  return {
    prefs,
    lang: r?.lang ?? null,
  };
});

/** saveNotifPrefs / saveNotifLang — corps `{ prefs?, lang? }`, fusionné sans toucher au reste. */
export const PUT = api<P>(async (req, { uid }) => {
  const me = await requireMe(req);
  if (me.uid !== uid) throw forbidden("Tu ne peux modifier que tes préférences");
  const b = await body<{ prefs?: Record<string, unknown>; lang?: unknown }>(req);
  const set: Partial<Pick<typeof notifPrefs.$inferInsert, NotifType | "lang">> = {};
  if (b.prefs !== undefined) {
    if (!b.prefs || typeof b.prefs !== "object") throw bad("prefs : objet attendu");
    for (const [k, v] of Object.entries(b.prefs)) {
      if (!(TYPES as readonly string[]).includes(k) || typeof v !== "boolean") throw bad(`prefs.${k} invalide`);
      set[k as NotifType] = v;
    }
  }
  if (b.lang !== undefined) {
    if (typeof b.lang !== "string" || b.lang.length > 10) throw bad("lang : code de langue attendu");
    set.lang = b.lang;
  }
  const ins = db.insert(notifPrefs).values({ id: uid, ...set });
  if (Object.keys(set).length) await ins.onConflictDoUpdate({ target: notifPrefs.id, set });
  else await ins.onConflictDoNothing();
  return { ok: true };
});

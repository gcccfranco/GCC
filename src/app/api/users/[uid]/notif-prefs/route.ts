export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { api, bad, body, forbidden, isRecord } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { notifPrefs } from "@/db/schema";
import { db, first } from "@/lib/server/db";
import { eq } from "drizzle-orm";
import { NOTIF_TYPES, type NotifType } from "@/types/user";

type P = { uid: string };
const TYPES = NOTIF_TYPES;

/** getNotifPrefs(uid) — `prefs` vide si rien d'enregistré : le client applique DEFAULT_NOTIF_PREFS. */
export const GET = api<P>(async (req, { uid }) => {
  await requireMe(req);
  const r = first(await db.select().from(notifPrefs).where(eq(notifPrefs.id, uid)));
  const prefs: Partial<Record<NotifType, boolean>> = {};
  for (const key of TYPES) if (r?.[key] != null) prefs[key] = r[key]!;
  return { prefs, lang: r?.lang ?? null };
});

/** saveNotifPrefs / saveNotifLang — corps `{ prefs?, lang? }`, fusionné sans toucher au reste. */
export const PUT = api<P>(async (req, { uid }) => {
  const me = await requireMe(req);
  if (me.uid !== uid) throw forbidden("Tu ne peux modifier que tes préférences");
  const { prefs, lang } = await body<{ prefs?: unknown; lang?: unknown }>(req);
  if (prefs !== undefined && (!isRecord(prefs) || Object.values(prefs).some((v) => typeof v !== "boolean"))) {
    throw bad("prefs : objet de booléens attendu");
  }
  if (lang !== undefined && (typeof lang !== "string" || lang.length > 10)) throw bad("lang : code de langue attendu");
  const set: Partial<Pick<typeof notifPrefs.$inferInsert, NotifType | "lang">> = {};
  if (prefs !== undefined && isRecord(prefs)) {
    for (const key of TYPES) {
      const value = prefs[key];
      if (typeof value === "boolean") set[key] = value;
    }
  }
  if (typeof lang === "string") set.lang = lang;
  const insert = db.insert(notifPrefs).values({ id: uid, ...set });
  if (Object.keys(set).length) {
    await insert.onConflictDoUpdate({ target: notifPrefs.id, set });
  } else {
    await insert.onConflictDoNothing();
  }
  return { ok: true };
});

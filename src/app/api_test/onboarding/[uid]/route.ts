export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { onboarding } from "@/db/schema";
import { api, bad, body, forbidden } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db, first } from "@/lib/server/db";

type P = { uid: string };

export const GET = api<P>(async (req, { uid }) => {
  const me = await requireMe(req);
  if (me.uid !== uid) throw forbidden("Tu ne peux consulter que ton propre accueil");
  const row = first(await db.select().from(onboarding).where(eq(onboarding.id, uid)));
  return { version: row?.version ?? (row?.vu ? 1 : 0) };
});

export const PATCH = api<P>(async (req, { uid }) => {
  const me = await requireMe(req);
  if (me.uid !== uid) throw forbidden("Tu ne peux modifier que ton propre accueil");
  const { version } = await body<{ version: unknown }>(req);
  if (typeof version !== "number" || !Number.isInteger(version) || version < 0) throw bad("version invalide");
  const set = { vu: true, version, le: new Date().toISOString() };
  await db.insert(onboarding).values({ id: uid, ...set })
    .onConflictDoUpdate({ target: onboarding.id, set });
  return { ok: true };
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { and, eq } from "drizzle-orm";
import { setlistVersions } from "@/db/schema";
import { api, bad, forbidden, isRecord, text } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

type P = { id: string; uid: string };

export const PATCH = api<P>(async (req, { id, uid }) => {
  const me = await requireMe(req);
  if (uid !== me.uid) throw forbidden();
  const data = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!data || data.authorUid !== uid || !isRecord(data.items) || !isRecord(data.choices)) {
    throw bad("Version invalide");
  }
  const choices = data.choices;
  if (Object.values(choices).some((choice) => typeof choice !== "string")) {
    throw bad("choices : textes attendus");
  }
  const values = {
    authorUid: uid,
    authorName: text(data.authorName, "authorName", 200),
    items: data.items,
    choices: choices as Record<string, string>,
    updatedAt: new Date(),
  };
  await db.insert(setlistVersions).values({ setlistId: id, uid, ...values })
    .onConflictDoUpdate({
      target: [setlistVersions.setlistId, setlistVersions.uid],
      set: values,
    });
  return { ok: true };
});

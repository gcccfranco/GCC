export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { desc } from "drizzle-orm";
import { reports } from "@/db/schema";
import { REPORT_KINDS } from "@/types/report";
import { api, body, created, oneOf, optText, text } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";
import { newId } from "@/lib/server/ids";

/** getReports() — les plus récents d'abord (admins). */
export const GET = api(async (req) => {
  requireAdmin(await requireMe(req));
  return db.select().from(reports).orderBy(desc(reports.createdAt));
});

/** Création d'un signalement (tout connecté). Le code de création n'était pas dans le dossier firebase/ :
 *  route ajoutée pour que la table puisse se remplir. L'auteur est le compte connecté. */
export const POST = api(async (req) => {
  const me = await requireMe(req);
  const b = await body(req);
  const id = newId();
  await db.insert(reports).values({
    id, kind: oneOf(optText(b.kind, "kind", 30) ?? "site", REPORT_KINDS, "kind"), title: text(b.title, "title", 300),
    description: text(b.description ?? "", "description", 10_000), songSlug: optText(b.songSlug, "songSlug", 200) ?? "",
    songTitle: optText(b.songTitle, "songTitle", 300) ?? "", pageUrl: optText(b.pageUrl, "pageUrl", 1000) ?? "",
    authorId: me.uid, authorName: me.nom, authorEmail: me.email, createdAt: new Date(), status: "pending",
  });
  return created({ id });
});

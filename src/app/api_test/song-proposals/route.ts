export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { desc } from "drizzle-orm";
import { songProposals } from "@/db/schema";
import { api, body, created, optText, text } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";
import { newId } from "@/lib/server/ids";

/** getSongProposals() — les plus récentes d'abord (admins). */
export const GET = api(async (req) => {
  requireAdmin(await requireMe(req));
  return db.select().from(songProposals).orderBy(desc(songProposals.createdAt));
});

/** createSongProposal(data) → { id } — statut « pending » ; l'auteur est le compte connecté. */
export const POST = api(async (req) => {
  const me = await requireMe(req);
  const b = await body(req);
  const id = newId();
  await db.insert(songProposals).values({
    id, title: text(b.title, "title", 300), youtubeUrl: optText(b.youtubeUrl, "youtubeUrl", 1000) ?? "",
    pdfUrl: optText(b.pdfUrl, "pdfUrl", 1000) ?? "", authorId: me.uid, authorName: me.nom,
    createdAt: new Date(), status: "pending",
    setlistId: optText(b.setlistId, "setlistId", 200),
    setlistTitre: optText(b.setlistTitre, "setlistTitre", 300),
  });
  return created({ id });
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { songProposals } from "@/db/schema";
import { SONG_PROPOSAL_STATUSES } from "@/types/songProposal";
import { api, body, notFound, oneOf } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

/** setProposalStatus(id, status). */
export const PATCH = api<{ id: string }>(async (req, { id }) => {
  requireAdmin(await requireMe(req));
  const status = oneOf((await body(req)).status, SONG_PROPOSAL_STATUSES, "status");
  const rows = await db.update(songProposals).set({ status }).where(eq(songProposals.id, id)).returning({ id: songProposals.id });
  if (!rows.length) throw notFound("Proposition introuvable");
  return { ok: true };
});

/** deleteSongProposal(id). */
export const DELETE = api<{ id: string }>(async (req, { id }) => {
  requireAdmin(await requireMe(req));
  const rows = await db.delete(songProposals).where(eq(songProposals.id, id)).returning({ id: songProposals.id });
  if (!rows.length) throw notFound("Proposition introuvable");
  return { ok: true };
});

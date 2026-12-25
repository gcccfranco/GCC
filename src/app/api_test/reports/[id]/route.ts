export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { reports } from "@/db/schema";
import { REPORT_STATUSES } from "@/types/report";
import { api, body, notFound, oneOf } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

/** setReportStatus(id, status). */
export const PATCH = api<{ id: string }>(async (req, { id }) => {
  requireAdmin(await requireMe(req));
  const status = oneOf((await body(req)).status, REPORT_STATUSES, "status");
  const rows = await db.update(reports).set({ status }).where(eq(reports.id, id)).returning({ id: reports.id });
  if (!rows.length) throw notFound("Signalement introuvable");
  return { ok: true };
});

/** deleteReport(id). */
export const DELETE = api<{ id: string }>(async (req, { id }) => {
  requireAdmin(await requireMe(req));
  const rows = await db.delete(reports).where(eq(reports.id, id)).returning({ id: reports.id });
  if (!rows.length) throw notFound("Signalement introuvable");
  return { ok: true };
});

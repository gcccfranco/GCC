export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { surveyResponses } from "@/db/schema";
import type { SurveyAnswers } from "@/types/survey";
import { api, bad, body, isRecord, notFound, optText } from "@/lib/server/http";
import { requireAdmin, requireMe, requireSelfOrAdmin } from "@/lib/server/access";
import { db, first } from "@/lib/server/db";
import { toResponse } from "@/lib/server/repo/survey";

type P = { uid: string };

/** getMySurveyResponse(uid) — 404 si la personne n'a pas encore répondu. */
export const GET = api<P>(async (req, { uid }) => {
  requireSelfOrAdmin(await requireMe(req), uid);
  const r = first(await db.select().from(surveyResponses).where(eq(surveyResponses.id, uid)));
  if (!r) throw notFound("Pas de réponse");
  return toResponse(r);
});

/** saveSurveyResponse(uid, …) — appelé à chaque étape (`submitted: false`) puis à l'envoi (`true`).
 *  `createdAt` garde la date de la première réponse. L'id de la ligne est l'uid. */
export const PUT = api<P>(async (req, { uid }) => {
  const me = await requireMe(req);
  if (me.uid !== uid) throw bad("On ne répond que pour soi");
  const b = await body(req);
  if (!isRecord(b.answers)) throw bad("answers : objet attendu");
  if (typeof b.submitted !== "boolean") throw bad("submitted : booléen attendu");
  const set = {
    authorName: optText(b.authorName, "authorName", 200) ?? me.nom,
    authorEmail: optText(b.authorEmail, "authorEmail", 200) ?? me.email,
    answers: b.answers as SurveyAnswers,
    submitted: b.submitted,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  await db.insert(surveyResponses).values({ id: uid, uid, ...set })
    .onConflictDoUpdate({ target: surveyResponses.id, set });
  return { ok: true };
});

/** deleteSurveyResponse(uid). */
export const DELETE = api<P>(async (req, { uid }) => {
  requireAdmin(await requireMe(req));
  await db.delete(surveyResponses).where(eq(surveyResponses.id, uid));
  return { ok: true };
});

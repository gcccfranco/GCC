export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { desc } from "drizzle-orm";
import { surveyResponses } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";
import { toResponse } from "@/lib/server/repo/survey";

/** getSurveyResponses() — les plus récentes d'abord (admins). */
export const GET = api(async (req) => {
  requireAdmin(await requireMe(req));
  return (await db.select().from(surveyResponses).orderBy(desc(surveyResponses.createdAt))).map(toResponse);
});

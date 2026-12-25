import type { SurveyResponseRow } from "@/db/schema";

export const toResponse = (r: SurveyResponseRow) => ({
  uid: r.uid, authorName: r.authorName, authorEmail: r.authorEmail, answers: r.answers,
  submitted: r.submitted, createdAt: r.createdAt, updatedAt: r.updatedAt,
});

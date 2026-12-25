import { booleanText, dateText, gccImport, jsonText } from "./import";
import { text } from "drizzle-orm/pg-core";
import type { SurveyAnswers } from "@/types/survey";

export const surveyResponses = gccImport.table("survey_responses", {
  id: text("id").primaryKey(),
  uid: text("uid"),
  authorEmail: text("author_email"),
  authorName: text("author_name"),
  createdAt: dateText("created_at"),
  answers: jsonText<SurveyAnswers>()("answers"),
  submitted: booleanText("submitted"),
  updatedAt: dateText("updated_at"),
});

export type SurveyResponseRow = typeof surveyResponses.$inferSelect;
export type NouvelleSurveyResponse = typeof surveyResponses.$inferInsert;

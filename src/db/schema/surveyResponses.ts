import { boolean, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { SurveyAnswers } from "@/types/survey";

export const surveyResponses = pgTable("survey_responses", {
  id: text("id").primaryKey(),
  uid: text("uid").notNull(),
  authorEmail: text("author_email").notNull().default(""),
  authorName: text("author_name").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  answers: jsonb("answers").$type<SurveyAnswers>().notNull().default({}),
  submitted: boolean("submitted").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SurveyResponseRow = typeof surveyResponses.$inferSelect;
export type NouvelleSurveyResponse = typeof surveyResponses.$inferInsert;

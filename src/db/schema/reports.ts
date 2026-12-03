import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { ReportKind, ReportStatus } from "@/types/report";

export const reports = pgTable("reports", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<ReportKind>().notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  songSlug: text("song_slug").notNull().default(""),
  songTitle: text("song_title").notNull().default(""),
  pageUrl: text("page_url").notNull().default(""),
  authorId: text("author_id").notNull(),
  authorName: text("author_name").notNull().default(""),
  authorEmail: text("author_email").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").$type<ReportStatus>().notNull().default("pending"),
});

export type ReportRow = typeof reports.$inferSelect;
export type NouveauReport = typeof reports.$inferInsert;

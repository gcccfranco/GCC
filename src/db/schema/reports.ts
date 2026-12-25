import { dateText, gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";
import type { ReportKind, ReportStatus } from "@/types/report";

export const reports = gccImport.table("reports", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<ReportKind>(),
  title: text("title"),
  description: text("description"),
  songSlug: text("song_slug"),
  songTitle: text("song_title"),
  pageUrl: text("page_url"),
  authorId: text("author_id"),
  authorName: text("author_name"),
  authorEmail: text("author_email"),
  createdAt: dateText("created_at"),
  status: text("status").$type<ReportStatus>(),
});

export type ReportRow = typeof reports.$inferSelect;
export type NouveauReport = typeof reports.$inferInsert;

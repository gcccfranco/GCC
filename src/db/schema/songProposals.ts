import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { SongProposalStatus } from "@/types/songProposal";

export const songProposals = pgTable("song_proposals", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  youtubeUrl: text("youtube_url").notNull().default(""),
  pdfUrl: text("pdf_url").notNull().default(""),
  authorId: text("author_id").notNull(),
  authorName: text("author_name").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").$type<SongProposalStatus>().notNull().default("pending"),
  setlistId: text("setlist_id"),
  setlistTitre: text("setlist_titre"),
});

export type SongProposalRow = typeof songProposals.$inferSelect;
export type NouvelleSongProposal = typeof songProposals.$inferInsert;

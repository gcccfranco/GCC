import { dateText, gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";
import type { SongProposalStatus } from "@/types/songProposal";

export const songProposals = gccImport.table("song_proposals", {
  id: text("id").primaryKey(),
  title: text("title"),
  youtubeUrl: text("youtube_url"),
  pdfUrl: text("pdf_url"),
  authorId: text("author_id"),
  authorName: text("author_name"),
  createdAt: dateText("created_at"),
  status: text("status").$type<SongProposalStatus>(),
  setlistId: text("setlist_id"),
  setlistTitre: text("setlist_titre"),
});

export type SongProposalRow = typeof songProposals.$inferSelect;
export type NouvelleSongProposal = typeof songProposals.$inferInsert;

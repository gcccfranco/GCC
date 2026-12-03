import { boolean, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { FSSetlist } from "@/lib/firebase/setlists";
import type { SetlistItem } from "@/types/setList";

export const setlists = pgTable("setlists", {
  id: text("id").primaryKey(),
  title: text("title").notNull().default(""),
  leader: text("leader").notNull().default(""),
  category: text("category").notNull().default(""),
  date: text("date").notNull().default(""),
  moment: text("moment"),
  notes: text("notes").notNull().default(""),
  isDraft: boolean("is_draft").notNull().default(false),
  ownerId: text("owner_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  isPrivate: boolean("is_private").notNull().default(false),
  language: text("language").$type<FSSetlist["language"]>().notNull().default("fr"),
  items: jsonb("items").$type<SetlistItem[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
  presentationUrl: text("presentation_url"),
  editeurs: text("editeurs").array(),
  fete: jsonb("fete").$type<FSSetlist["fete"]>(),
});

export type SetlistRow = typeof setlists.$inferSelect;
export type NouvelleSetlist = typeof setlists.$inferInsert;

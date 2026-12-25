import { booleanText, dateText, gccImport, jsonText } from "./import";
import { text } from "drizzle-orm/pg-core";
import type { FSSetlist } from "@/types/setList";
import type { SetlistItem } from "@/types/setList";

export const setlists = gccImport.table("setlists", {
  id: text("id").primaryKey(),
  title: text("title"),
  leader: text("leader"),
  category: text("category"),
  date: text("date"),
  moment: text("moment"),
  notes: text("notes"),
  isDraft: booleanText("is_draft"),
  ownerId: text("owner_id"),
  createdAt: dateText("created_at"),
  isPrivate: booleanText("is_private"),
  language: text("language").$type<FSSetlist["language"]>(),
  items: jsonText<SetlistItem[]>()("items"),
  updatedAt: dateText("updated_at"),
  presentationUrl: text("presentation_url"),
  editeurs: jsonText<string[]>()("editeurs"),
  rolesPartage: jsonText<Record<string, "musicien" | "chanteur">>()("roles_partage"),
  fete: jsonText<FSSetlist["fete"]>()("fete"),
  supprimeeLe: text("supprimee_le"),
  supprimeePar: text("supprimee_par"),
});

export type SetlistRow = typeof setlists.$inferSelect;
export type NouvelleSetlist = typeof setlists.$inferInsert;

import { jsonText, gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";
import type { MembreEquipe } from "@/types/equipe";

export const equipes = gccImport.table("equipes", {
  id: text("id").primaryKey(),
  parNom: text("par_nom"),
  parUid: text("par_uid"),
  membres: jsonText<MembreEquipe[]>()("membres"),
  updatedAt: text("updated_at"),
});

export type Equipe = typeof equipes.$inferSelect;
export type NouvelleEquipe = typeof equipes.$inferInsert;

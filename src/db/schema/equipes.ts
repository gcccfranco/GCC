import { jsonb, pgTable, text } from "drizzle-orm/pg-core";
import type { MembreEquipe } from "@/types/equipe";

export const equipes = pgTable("equipes", {
  id: text("id").primaryKey(),
  parNom: text("par_nom"),
  parUid: text("par_uid"),
  membres: jsonb("membres").$type<MembreEquipe[]>().notNull().default([]),
  updatedAt: text("updated_at"),
});

export type Equipe = typeof equipes.$inferSelect;
export type NouvelleEquipe = typeof equipes.$inferInsert;

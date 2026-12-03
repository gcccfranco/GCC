import { jsonb, pgTable, text } from "drizzle-orm/pg-core";
import type { PreferencesBackOffice } from "@/types/backOffice";

export const backOffice = pgTable("back_office", {
  id: text("id").primaryKey(),
  majLe: text("maj_le"),
  tableauDeBord: jsonb("tableau_de_bord").$type<PreferencesBackOffice>(),
});

export type BackOffice = typeof backOffice.$inferSelect;
export type NouveauBackOffice = typeof backOffice.$inferInsert;

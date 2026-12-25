import { jsonText, gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";
import type { PreferencesBackOffice } from "@/types/backOffice";

export const backOffice = gccImport.table("back_office", {
  id: text("id").primaryKey(),
  majLe: text("maj_le"),
  tableauDeBord: jsonText<PreferencesBackOffice>()("tableau_de_bord"),
});

export type BackOffice = typeof backOffice.$inferSelect;
export type NouveauBackOffice = typeof backOffice.$inferInsert;

import { text } from "drizzle-orm/pg-core";
import { dateText, gccImport } from "./import";

export const petitDej = gccImport.table("petit_dej", {
  id: text("id").primaryKey(),
  dimanche: text("dimanche"),
  nom: text("nom"),
  uid: text("uid"),
  auteurUid: text("auteur_uid"),
  creeLe: dateText("cree_le"),
  modifieLe: dateText("modifie_le"),
});

export type PetitDejRow = typeof petitDej.$inferSelect;

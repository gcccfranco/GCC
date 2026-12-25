import { text } from "drizzle-orm/pg-core";
import { booleanText, dateText, gccImport, jsonText } from "./import";

export const reservations = gccImport.table("reservations", {
  id: text("id").primaryKey(),
  salle: text("salle"),
  date: text("date"),
  debut: text("debut"),
  fin: text("fin"),
  pour: text("pour"),
  quoi: text("quoi"),
  auteurUid: text("auteur_uid"),
  auteurNom: text("auteur_nom"),
  createdAt: dateText("created_at"),
  updatedAt: dateText("updated_at"),
  fete: text("fete"),
  qui: jsonText<unknown>()("qui"),
  note: text("note"),
  personnes: jsonText<unknown>()("personnes"),
  libre: booleanText("libre"),
});

export type ReservationRow = typeof reservations.$inferSelect;

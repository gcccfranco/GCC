import { booleanText, gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";

export const notifPrefs = gccImport.table("notif_prefs", {
  id: text("id").primaryKey(),
  lang: text("lang"),
  reminders: booleanText("reminders"),
  setlists: booleanText("setlists"),
  annonces: booleanText("annonces"),
  evenements: booleanText("evenements"),
  taches: booleanText("taches"),
  petitDej: booleanText("petit_dej"),
});

export type NotifPrefs = typeof notifPrefs.$inferSelect;
export type NouvellesNotifPrefs = typeof notifPrefs.$inferInsert;

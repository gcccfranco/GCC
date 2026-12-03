import { boolean, pgTable, text } from "drizzle-orm/pg-core";

export const notifPrefs = pgTable("notif_prefs", {
  id: text("id").primaryKey(),
  lang: text("lang"),
  reminders: boolean("reminders").notNull().default(true),
  setlists: boolean("setlists").notNull().default(true),
  annonces: boolean("annonces").notNull().default(true),
});

export type NotifPrefs = typeof notifPrefs.$inferSelect;
export type NouvellesNotifPrefs = typeof notifPrefs.$inferInsert;

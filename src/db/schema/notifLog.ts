import { dateText, gccImport, jsonText, numberText } from "./import";
import { text } from "drizzle-orm/pg-core";

export const notifLog = gccImport.table("notif_log", {
  id: text("id").primaryKey(),
  at: numberText("at"),
  uid: text("uid"),
  date: text("date"),
  moment: text("moment"),
  kind: text("kind"),
  evenementId: text("evenement_id"),
  pour: text("pour"),
  recipients: jsonText<string[]>()("recipients"),
  setlistId: text("setlist_id"),
  tag: text("tag"),
  lastSentAt: dateText("last_sent_at"),
});

export type NotifLog = typeof notifLog.$inferSelect;
export type NouveauNotifLog = typeof notifLog.$inferInsert;

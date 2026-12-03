import { bigint, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const notifLog = pgTable("notif_log", {
  id: text("id").primaryKey(),
  at: bigint("at", { mode: "number" }),
  uid: text("uid"),
  date: text("date"),
  moment: text("moment"),
  kind: text("kind"),
  evenementId: text("evenement_id"),
  pour: text("pour"),
  recipients: text("recipients").array(),
  setlistId: text("setlist_id"),
  tag: text("tag"),
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
});

export type NotifLog = typeof notifLog.$inferSelect;
export type NouveauNotifLog = typeof notifLog.$inferInsert;

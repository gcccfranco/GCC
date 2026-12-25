import { gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";

export const pushSubscriptions = gccImport.table("push_subscriptions", {
  id: text("id").primaryKey(),
  uid: text("uid"),
  endpoint: text("endpoint"),
  p256dh: text("p256dh"),
  auth: text("auth"),
  ua: text("ua"),
  createdAt: text("created_at"),
});

export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type NouvellePushSubscription = typeof pushSubscriptions.$inferInsert;

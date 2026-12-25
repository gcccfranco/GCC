import { booleanText, dateText, gccImport, jsonText } from "./import";
import { text } from "drizzle-orm/pg-core";

export const notifications = gccImport.table("notifications", {
  id: text("id").primaryKey(),
  title: text("title"),
  body: text("body"),
  url: text("url"),
  kind: text("kind"),
  recipients: jsonText<string[]>()("recipients"),
  everyone: booleanText("everyone"),
  createdAt: dateText("created_at"),
});

export type Notification = typeof notifications.$inferSelect;
export type NouvelleNotification = typeof notifications.$inferInsert;

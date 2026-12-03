import { boolean, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const notifications = pgTable("notifications", {
  id: text("id").primaryKey(),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""),
  url: text("url").notNull().default("/"),
  kind: text("kind").notNull().default("manual"),
  recipients: jsonb("recipients").$type<string[]>().notNull().default([]),
  everyone: boolean("everyone").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Notification = typeof notifications.$inferSelect;
export type NouvelleNotification = typeof notifications.$inferInsert;

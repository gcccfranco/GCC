import { boolean, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const onboarding = pgTable("onboarding", {
  id: text("id").primaryKey(),
  vu: boolean("vu").notNull().default(false),
  version: integer("version"),
  le: text("le"),
  seenAt: timestamp("seen_at", { withTimezone: true }),
});

export type Onboarding = typeof onboarding.$inferSelect;
export type NouvelOnboarding = typeof onboarding.$inferInsert;

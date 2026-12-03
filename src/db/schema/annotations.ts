import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const annotations = pgTable("annotations", {
  id: text("id").primaryKey(),
  strokes: text("strokes"),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
});

export type Annotation = typeof annotations.$inferSelect;
export type NouvelleAnnotation = typeof annotations.$inferInsert;

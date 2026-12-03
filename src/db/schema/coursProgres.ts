import { jsonb, pgTable, text } from "drizzle-orm/pg-core";

export const coursProgres = pgTable("cours_progres", {
  id: text("id").primaryKey(),
  fini: jsonb("fini").$type<Record<string, string>>().notNull().default({}),
});

export type CoursProgres = typeof coursProgres.$inferSelect;
export type NouveauCoursProgres = typeof coursProgres.$inferInsert;

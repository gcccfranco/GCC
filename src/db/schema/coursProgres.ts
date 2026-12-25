import { jsonText, gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";

export const coursProgres = gccImport.table("cours_progres", {
  id: text("id").primaryKey(),
  fini: jsonText<Record<string, string>>()("fini"),
});

export type CoursProgres = typeof coursProgres.$inferSelect;
export type NouveauCoursProgres = typeof coursProgres.$inferInsert;

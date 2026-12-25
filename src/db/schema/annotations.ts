import { dateText, gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";

export const annotations = gccImport.table("annotations", {
  id: text("id").primaryKey(),
  strokes: text("strokes"),
  updatedAt: dateText("updated_at"),
});

export type Annotation = typeof annotations.$inferSelect;
export type NouvelleAnnotation = typeof annotations.$inferInsert;

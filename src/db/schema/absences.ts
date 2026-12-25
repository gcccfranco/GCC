import { index, text } from "drizzle-orm/pg-core";
import { gccImport } from "./import";

export const absences = gccImport.table("absences", {
  id: text("id").primaryKey(),
  uid: text("uid").notNull(),
  du: text("du").notNull(),
  au: text("au").notNull(),
  motif: text("motif"),
}, (table) => [index("absences_uid_du_idx").on(table.uid, table.du)]);

export type AbsenceRow = typeof absences.$inferSelect;

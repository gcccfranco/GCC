import { primaryKey, text } from "drizzle-orm/pg-core";
import { dateText, gccImport } from "./import";

export const harmonie = gccImport.table("harmonie", {
  id: text("id").primaryKey(),
});

export const harmonieRejets = gccImport.table(
  "harmonie_rejets",
  {
    harmonieId: text("harmonie_id").notNull().references(() => harmonie.id),
    id: text("id").notNull(),
    suggestion: text("suggestion"),
    uid: text("uid"),
    auteur: text("auteur"),
    creeLe: dateText("cree_le"),
  },
  (table) => [primaryKey({ columns: [table.harmonieId, table.id] })],
);

export type HarmonieRejetRow = typeof harmonieRejets.$inferSelect;

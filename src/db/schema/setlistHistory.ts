import { primaryKey, text } from "drizzle-orm/pg-core";
import { dateText, gccImport, jsonText } from "./import";

export const setlistHistory = gccImport.table(
  "setlist_history",
  {
    setlistId: text("setlist_id").notNull(),
    id: text("id").notNull(),
    authorUid: text("author_uid"),
    authorName: text("author_name"),
    at: dateText("at"),
    changes: jsonText<unknown[]>()("changes"),
  },
  (table) => [primaryKey({ columns: [table.setlistId, table.id] })],
);

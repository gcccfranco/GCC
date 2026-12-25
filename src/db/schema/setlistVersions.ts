import { primaryKey, text } from "drizzle-orm/pg-core";
import { dateText, gccImport, jsonText } from "./import";

export const setlistVersions = gccImport.table(
  "setlist_versions",
  {
    setlistId: text("setlist_id").notNull(),
    uid: text("uid").notNull(),
    authorUid: text("author_uid"),
    authorName: text("author_name"),
    items: jsonText<Record<string, unknown>>()("items"),
    choices: jsonText<Record<string, string>>()("choices"),
    updatedAt: dateText("updated_at"),
  },
  (table) => [primaryKey({ columns: [table.setlistId, table.uid] })],
);

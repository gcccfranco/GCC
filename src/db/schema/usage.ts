import { text } from "drizzle-orm/pg-core";
import { gccImport, jsonText } from "./import";

export const usage = gccImport.table("usage", {
  id: text("id").primaryKey(),
  data: jsonText<Record<string, unknown>>()("data"),
});

export type UsageRow = typeof usage.$inferSelect;

import { text } from "drizzle-orm/pg-core";
import { dateText, gccImport, jsonText, numberText } from "./import";

export const groupes = gccImport.table("groupes", {
  id: text("id").primaryKey(),
  president: jsonText<unknown>()("president"),
  vp: jsonText<unknown>()("vp"),
  maxVp: numberText("max_vp"),
  roles: jsonText<unknown>()("roles"),
  updatedAt: dateText("updated_at"),
  parUid: text("par_uid"),
  parNom: text("par_nom"),
});

export type GroupeRow = typeof groupes.$inferSelect;

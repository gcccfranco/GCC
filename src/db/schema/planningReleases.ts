import { text } from "drizzle-orm/pg-core";
import { dateText, gccImport, jsonText } from "./import";

export const planningReleases = gccImport.table("planning_releases", {
  id: text("id").primaryKey(),
  published: jsonText<unknown>()("published"),
  annonces: jsonText<unknown>()("annonces"),
  updatedAt: dateText("updated_at"),
  updatedBy: text("updated_by"),
});

export type PlanningReleaseRow = typeof planningReleases.$inferSelect;

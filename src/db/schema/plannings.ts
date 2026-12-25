import { primaryKey, text } from "drizzle-orm/pg-core";
import { dateText, gccImport, jsonText } from "./import";

export const plannings = gccImport.table("plannings", {
  id: text("id").primaryKey(),
});

export const planningDimanches = gccImport.table(
  "planning_dimanches",
  {
    planningId: text("planning_id").notNull().references(() => plannings.id),
    id: text("id").notNull(),
    date: text("date"),
    modifieLe: dateText("modifie_le"),
    modifiePar: text("modifie_par"),
    batterie: text("batterie"),
    cajonBatterie: text("cajon_batterie"),
    choriste1: text("choriste1"),
    choriste2: text("choriste2"),
    choriste3: text("choriste3"),
    guitare: text("guitare"),
    guitariste: text("guitariste"),
    musiciens: text("musiciens"),
    orateur: text("orateur"),
    percussion: text("percussion"),
    pianiste: text("pianiste"),
    piano: text("piano"),
    ppt: text("ppt"),
    presidence: text("presidence"),
    sainteCene: text("sainte_cene"),
    sono: text("sono"),
    sonoLive: text("sono_live"),
    theme: text("theme"),
    traduction: text("traduction"),
  },
  (table) => [primaryKey({ columns: [table.planningId, table.id] })],
);

export const planningHistory = gccImport.table(
  "planning_history",
  {
    planningId: text("planning_id").notNull().references(() => plannings.id),
    id: text("id").notNull(),
    authorUid: text("author_uid"),
    authorName: text("author_name"),
    at: dateText("at"),
    changes: jsonText<unknown[]>()("changes"),
  },
  (table) => [primaryKey({ columns: [table.planningId, table.id] })],
);

export type PlanningDimancheRow = typeof planningDimanches.$inferSelect;
export type PlanningHistoryRow = typeof planningHistory.$inferSelect;

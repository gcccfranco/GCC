import { booleanText, gccImport, numberText } from "./import";
import { text } from "drizzle-orm/pg-core";

export const onboarding = gccImport.table("onboarding", {
  id: text("id").primaryKey(),
  vu: booleanText("vu"),
  version: numberText("version"),
  le: text("le"),
  seenAt: text("seen_at"),
});

export type Onboarding = typeof onboarding.$inferSelect;
export type NouvelOnboarding = typeof onboarding.$inferInsert;

import { text } from "drizzle-orm/pg-core";
import { booleanText, dateText, gccImport, jsonText } from "./import";

export const partitions = gccImport.table("partitions", {
  id: text("id").primaryKey(),
  ownerUid: text("owner_uid"),
  ownerName: text("owner_name"),
  base: text("base"),
  content: text("content"),
  structure: jsonText<unknown>()("structure"),
  sectionOrigins: jsonText<unknown>()("section_origins"),
  jianpuChords: jsonText<unknown>()("jianpu_chords"),
  key: text("key"),
  traits: jsonText<unknown>()("traits"),
  sharedWith: jsonText<unknown>()("shared_with"),
  sharedTraits: booleanText("shared_traits"),
  updatedAt: dateText("updated_at"),
});

export const partitionChoices = gccImport.table("partition_choices", {
  id: text("id").primaryKey(),
  uid: text("uid").notNull(),
  choices: jsonText<unknown>()("choices"),
  partageTout: jsonText<unknown>()("partage_tout"),
  updatedAt: dateText("updated_at"),
});

export type PartitionRow = typeof partitions.$inferSelect;
export type PartitionChoiceRow = typeof partitionChoices.$inferSelect;

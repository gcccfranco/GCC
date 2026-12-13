import { booleanText, gccImport, jsonText } from "./import";
import { text } from "drizzle-orm/pg-core";
import type { ServiceRole } from "@/types/user";

export const users = gccImport.table("users", {
  id: text("id").primaryKey(), // UID Firebase Auth
  email: text("email"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  planningName: text("planning_name"),
  serviceRoles: jsonText<Record<string, ServiceRole[]>>()("service_roles"),
  annonces: jsonText<string[]>()("annonces"),
  notify: jsonText<string[]>()("notify"),
  equipes: booleanText("equipes"),
  plannings: jsonText<string[]>()("plannings"),
  dansEquipes: jsonText<string[]>()("dans_equipes"),
  referentDe: jsonText<string[]>()("referent_de"),
  coordination: booleanText("coordination"),
});

export type UserRow = typeof users.$inferSelect;
export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  planningName: string;
  serviceRoles: Record<string, ServiceRole[]>;
  annonces: string[];
  notify: string[];
  coordination: boolean;
  equipes: boolean;
  plannings: string[];
  dansEquipes: string[];
  referentDe: string[];
};
export type NouveauUser = typeof users.$inferInsert;

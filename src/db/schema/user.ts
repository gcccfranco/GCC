import { booleanText, dateText, gccImport, jsonText } from "./import";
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
  groupe: text("groupe"),
  remplitParRole: jsonText<string[]>()("remplit_par_role"),
  publieParRole: jsonText<string[]>()("publie_par_role"),
  notifieParRole: jsonText<string[]>()("notifie_par_role"),
  sousEquipes: jsonText<string[]>()("sous_equipes"),
  referentSous: jsonText<string[]>()("referent_sous"),
  lieuxLouange: jsonText<string[]>()("lieux_louange"),
  lieuxRegie: jsonText<string[]>()("lieux_regie"),
  joue: jsonText<string[]>()("joue"),
  responsabilites: jsonText<string[]>()("responsabilites"),
  createdAt: dateText("created_at"),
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
  groupe?: string;
  remplitParRole?: string[];
  publieParRole?: string[];
  notifieParRole?: string[];
  sousEquipes?: string[];
  referentSous?: string[];
  lieuxLouange?: string[];
  lieuxRegie?: string[];
  joue?: string[];
  responsabilites?: string[];
  createdAt?: Date;
};
export type NouveauUser = typeof users.$inferInsert;

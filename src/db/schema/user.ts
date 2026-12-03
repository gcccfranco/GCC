import { boolean, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { ServiceRole } from "@/types/user";
import { liste } from "./commun";

export const users = pgTable("users", {
  id: text("id").primaryKey(), // UID Firebase Auth
  email: text("email").notNull().default(""),
  firstName: text("first_name").notNull().default(""),
  lastName: text("last_name").notNull().default(""),
  planningName: text("planning_name").notNull().default(""),
  serviceRoles: jsonb("service_roles").$type<Record<string, ServiceRole[]>>().notNull().default({}),
  annonces: liste("annonces"),
  notify: liste("notify"),
  coordination: boolean("coordination").notNull().default(false),
  equipes: boolean("equipes").notNull().default(false),
  plannings: liste("plannings"),
  dansEquipes: liste("dans_equipes"),
  referentDe: liste("referent_de"),
  sousEquipes: liste("sous_equipes"),
  referentSous: liste("referent_sous"),
  lieuxRegie: liste("lieux_regie"),
  joue: liste("joue"),
  responsabilites: liste("responsabilites"),
  autres: jsonb("autres").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NouveauUser = typeof users.$inferInsert;

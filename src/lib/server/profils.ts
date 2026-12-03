import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { lireChampsGroupe } from "@/lib/groupes/organigramme";
import type { UserProfile } from "@/types/user";

type Validateur = (v: unknown) => boolean;
const texte: Validateur = (v) => typeof v === "string" && v.length <= 320;
const booleen: Validateur = (v) => typeof v === "boolean";
const textes: Validateur = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
const roles: Validateur = (v) =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every(textes);

/** Type attendu par chaque colonne. Qui a le droit d'écrire : voir droits/profils.ts. */
export const VALIDATEURS: Record<string, Validateur> = {
  email: texte, firstName: texte, lastName: texte, planningName: texte, serviceRoles: roles,
  annonces: textes, notify: textes, coordination: booleen, equipes: booleen, plannings: textes,
  dansEquipes: textes, referentDe: textes, sousEquipes: textes, referentSous: textes,
  lieuxLouange: textes, lieuxRegie: textes, joue: textes, responsabilites: textes,
};

export function versProfil({ id, autres, createdAt, ...champs }: typeof users.$inferSelect) {
  return {
    uid: id,
    ...champs,
    ...lireChampsGroupe({ ...autres, ...champs }),
    createdAt: createdAt.toISOString(),
  };
}

/** Le profil d'un compte, pour les routes serveur. */
export async function lireProfilServeur(uid: string): Promise<UserProfile | null> {
  const [ligne] = await db.select().from(users).where(eq(users.id, uid)).limit(1);
  return ligne ? ({ ...versProfil(ligne), createdAt: ligne.createdAt } as UserProfile) : null;
}

export const refus = (status: number, message: string) =>
  Response.json({ error: { message } }, { status });

import "server-only";
import type { User } from "@/db/schema";
import type { UserProfile } from "@/types/user";
import { getUser, toProfile } from "./repo/users";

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
  dansEquipes: textes, referentDe: textes,
};

export const versProfil = (user: User) => toProfile(user);

/** Le profil d'un compte, pour les routes serveur. */
export async function lireProfilServeur(uid: string): Promise<UserProfile | null> {
  const user = await getUser(uid);
  return user ? versProfil(user) as UserProfile : null;
}

export const refus = (status: number, message: string) =>
  Response.json({ error: { message } }, { status });

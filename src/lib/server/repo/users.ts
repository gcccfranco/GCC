import { eq } from "drizzle-orm";
import { users, type NouveauUser, type User, type UserRow } from "@/db/schema";
import { appConfig } from "@/db/schema";
import { db, first } from "../db";
import { bad, forbidden, isRecord, notFound, strArray, text } from "../http";

type ProfileActor = { uid: string; email: string; admin: boolean };

function normaliser(u: UserRow): User {
  return {
    id: u.id,
    email: u.email ?? "",
    firstName: u.firstName ?? "",
    lastName: u.lastName ?? "",
    planningName: u.planningName ?? "",
    serviceRoles: u.serviceRoles ?? {},
    annonces: u.annonces ?? [],
    notify: u.notify ?? [],
    coordination: u.coordination ?? false,
    equipes: u.equipes ?? false,
    plannings: u.plannings ?? [],
    dansEquipes: u.dansEquipes ?? [],
    referentDe: u.referentDe ?? [],
    groupe: u.groupe ?? undefined,
    remplitParRole: u.remplitParRole ?? [],
    publieParRole: u.publieParRole ?? [],
    notifieParRole: u.notifieParRole ?? [],
    sousEquipes: u.sousEquipes ?? [],
    referentSous: u.referentSous ?? [],
    lieuxLouange: u.lieuxLouange ?? [],
    lieuxRegie: u.lieuxRegie ?? [],
    joue: u.joue ?? [],
    responsabilites: u.responsabilites ?? [],
    createdAt: u.createdAt ?? undefined,
  };
}

export const getUser = async (uid: string): Promise<User | null> => {
  const row = first(await db.select().from(users).where(eq(users.id, uid)));
  return row ? normaliser(row) : null;
};

export const listUsers = async (): Promise<User[]> => (await db.select().from(users)).map(normaliser);

/** Forme `UserProfile` prise en charge par les colonnes importées. */
export function toProfile(u: User) {
  return {
    uid: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    planningName: u.planningName,
    serviceRoles: u.serviceRoles,
    annonces: u.annonces,
    notify: u.notify,
    coordination: u.coordination,
    equipes: u.equipes,
    plannings: u.plannings,
    dansEquipes: u.dansEquipes,
    referentDe: u.referentDe,
    groupe: u.groupe,
    remplitParRole: u.remplitParRole,
    publieParRole: u.publieParRole,
    notifieParRole: u.notifieParRole,
    sousEquipes: u.sousEquipes,
    referentSous: u.referentSous,
    lieuxLouange: u.lieuxLouange,
    lieuxRegie: u.lieuxRegie,
    joue: u.joue,
    responsabilites: u.responsabilites,
    createdAt: u.createdAt,
  };
}

type Kind = "s" | "sn" | "b" | "a" | "j";
const SPEC: Record<string, [col: keyof NouveauUser, kind: Kind]> = {
  email: ["email", "s"], firstName: ["firstName", "s"], lastName: ["lastName", "s"], planningName: ["planningName", "s"],
  serviceRoles: ["serviceRoles", "j"], annonces: ["annonces", "a"], notify: ["notify", "a"],
  coordination: ["coordination", "b"], equipes: ["equipes", "b"], plannings: ["plannings", "a"],
  dansEquipes: ["dansEquipes", "a"], referentDe: ["referentDe", "a"],
  groupe: ["groupe", "sn"], remplitParRole: ["remplitParRole", "a"],
  publieParRole: ["publieParRole", "a"], notifieParRole: ["notifieParRole", "a"],
  sousEquipes: ["sousEquipes", "a"], referentSous: ["referentSous", "a"],
  lieuxLouange: ["lieuxLouange", "a"], lieuxRegie: ["lieuxRegie", "a"],
  joue: ["joue", "a"], responsabilites: ["responsabilites", "a"],
};

/** Ce que le propriétaire du profil peut écrire lui-même. */
export const SELF_FIELDS = new Set(["email", "firstName", "lastName", "planningName", "serviceRoles", "annonces", "notify"]);
/** Droits d'accès : réservés aux admins (la page Profil ne les envoie pas). */
export const ADMIN_FIELDS = new Set(["coordination", "equipes", "plannings"]);

function check(kind: Kind, v: unknown, name: string): unknown {
  switch (kind) {
    case "s": return text(v, name, 300);
    case "sn": return v === null ? null : text(v, name, 80);
    case "b": if (typeof v !== "boolean") throw bad(`${name} : booléen attendu`); return v;
    case "a": return strArray(v, name, 200);
    case "j": if (!isRecord(v)) throw bad(`${name} : objet attendu`); return v;
  }
}

function profileValues(
  uid: string,
  data: Record<string, unknown>,
  opts: { allowed?: (key: string) => boolean } = {},
): NouveauUser {
  const cols: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(data)) {
    if (raw === undefined) continue;
    if (opts.allowed && !opts.allowed(key)) throw forbidden(`Champ non modifiable : ${key}`);
    const spec = SPEC[key];
    if (spec) cols[spec[0]] = check(spec[1], raw, key);
    else throw bad(`Champ inconnu : ${key}`);
  }
  return { id: uid, ...cols } as NouveauUser;
}

/** Crée un profil uniquement s'il n'existe pas déjà ; évite qu'un PATCH concurrent devienne une mise à jour. */
export async function createProfileIfAbsent(
  uid: string,
  data: Record<string, unknown>,
  opts: { allowed?: (key: string) => boolean } = {},
): Promise<boolean> {
  const rows = await db.insert(users).values(profileValues(uid, data, opts))
    .onConflictDoNothing().returning({ id: users.id });
  return rows.length > 0;
}

/** Écrit les champs importés donnés ; destiné aux modifications autorisées par les admins. */
export async function upsertProfile(
  uid: string,
  data: Record<string, unknown>,
  opts: { allowed?: (key: string) => boolean } = {},
): Promise<void> {
  const values = profileValues(uid, data, opts);
  const set: Record<string, unknown> = { ...values };
  delete set.id;
  const ins = db.insert(users).values(values);
  if (Object.keys(set).length) await ins.onConflictDoUpdate({ target: users.id, set });
  else await ins.onConflictDoNothing();
}

/** Applique la règle Firestore : création personnelle aux droits vides, mise à jour par admin seulement. */
export async function saveProfile(uid: string, patch: Record<string, unknown>, actor: ProfileActor): Promise<User> {
  delete patch.uid;
  delete patch.createdAt;

  if (actor.admin) {
    await upsertProfile(uid, patch);
  } else {
    if (actor.uid !== uid) throw forbidden();
    const config = first(await db.select().from(appConfig).where(eq(appConfig.id, "app")));
    if (config?.registrationOpen === false) throw forbidden("Les inscriptions sont fermées");
    const email = patch.email === undefined ? "" : patch.email;
    if (typeof email !== "string" || email.toLowerCase() !== actor.email.toLowerCase()) {
      throw forbidden("L'adresse du profil doit correspondre au compte connecté");
    }
    const emptyList = (key: string) => patch[key] === undefined
      || (Array.isArray(patch[key]) && patch[key].length === 0);
    const falseValue = (key: string) => patch[key] === undefined || patch[key] === false;
    const serviceRoles = patch.serviceRoles;
    if (
      !emptyList("annonces") || !emptyList("notify") || !emptyList("plannings")
      || !emptyList("dansEquipes") || !emptyList("referentDe")
      || !emptyList("remplitParRole") || !emptyList("publieParRole") || !emptyList("notifieParRole")
      || !emptyList("sousEquipes") || !emptyList("referentSous")
      || !emptyList("lieuxLouange") || !emptyList("lieuxRegie") || !emptyList("joue")
      || !emptyList("responsabilites")
      || (patch.groupe !== undefined && patch.groupe !== null && patch.groupe !== "")
      || !falseValue("coordination") || !falseValue("equipes")
      || (serviceRoles !== undefined && (!isRecord(serviceRoles) || Object.keys(serviceRoles).length > 0))
    ) {
      throw forbidden("Un profil créé par son titulaire ne peut pas recevoir de droits");
    }
    const defaultFields = new Set([...ADMIN_FIELDS, "dansEquipes", "referentDe"]);
    const created = await createProfileIfAbsent(uid, patch, {
      allowed: (key) => SELF_FIELDS.has(key) || defaultFields.has(key),
    });
    if (!created) throw forbidden("Un profil existant ne peut être modifié que par un admin");
  }

  const row = await getUser(uid);
  if (!row) throw notFound("Profil introuvable");
  return row;
}

/** Alias conservé pour les routes serveur ; seules les colonnes importées sont modifiables. */
export const patchProfileServer = (uid: string, data: Record<string, unknown>) =>
  upsertProfile(uid, data);

export const getUserRow = getUser;
export const listUserRows = listUsers;

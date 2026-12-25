import type { NextRequest } from "next/server";
import type { User } from "@/db/schema";
import { EDD_CLASSES } from "@/lib/planning/utils";
import { GROUPES } from "@/types/user";
import { getSession, type Session } from "./auth";
import { forbidden, unauthorized } from "./http";
import { getUser } from "./repo/users";

// ─────────────────────────────────────────────────────────────────────────────
// Les règles Firestore ne protègent pas les routes PostgreSQL : leurs contrôles doivent être
// reproduits ici. Les prédicats correspondent aux règles applicables dans `firestore.rules`.
// ─────────────────────────────────────────────────────────────────────────────

export type Me = Session & { profile: User | null; /** « Ruth K. » */ nom: string; prenom: string };

/** Nom affiché : celui du planning (« Ruth K. »), sinon prénom + initiale (comme `historyAuthor`). */
export function nomAffiche(p: User | null): string {
  const initial = p?.lastName?.trim().charAt(0);
  return p?.planningName?.trim() || [p?.firstName?.trim(), initial ? `${initial}.` : ""].filter(Boolean).join(" ");
}

export async function getMe(req: NextRequest): Promise<Me | null> {
  const s = await getSession(req);
  if (!s) return null;
  const profile = await getUser(s.uid);
  const nom = nomAffiche(profile);
  return { ...s, profile, nom, prenom: profile?.firstName?.trim() || nom };
}

export async function requireMe(req: NextRequest): Promise<Me> {
  const me = await getMe(req);
  if (!me) throw unauthorized();
  return me;
}

export function requireAdmin(me: Me): void {
  if (!me.admin) throw forbidden("Réservé aux admins");
}

export function requireSelfOrAdmin(me: Me, uid: string): void {
  if (me.uid !== uid && !me.admin) throw forbidden();
}

export function requireThat(ok: boolean, message?: string): void {
  if (!ok) throw forbidden(message);
}

// ─── Prédicats (miroir de src/lib/access.ts) ────────────────────────────────

export const isCoordination = (me: Me) =>
  me.admin || !!me.profile?.coordination
  || !!me.profile?.referentDe.some((id) => id === "louange" || id === "edd")
  || !!me.profile?.dansEquipes.includes("orga");
export const canEditerEquipes = (me: Me, equipeId?: string) =>
  me.admin || !!me.profile?.equipes || !!me.profile?.dansEquipes.includes("orga")
  || (!!equipeId && !!me.profile?.referentDe.includes(equipeId));
/** `canTenirGroupe` : à affiner (OG37) — par défaut, les admins. */
export const canTenirGroupe = (me: Me, _groupeId: string) => me.admin;

export const canEditPlanning = (me: Me, key: string) => me.admin || !!me.profile?.plannings.includes(key);
export const faitDesPlannings = (me: Me) => me.admin || (me.profile?.plannings.length ?? 0) > 0;
/** Clé du planning « Table » : ses écrivains gèrent aussi le petit déj (canGererPetitDej). */
export const PLANNING_TABLE = "table";
export const canGererPetitDej = (me: Me) => canEditPlanning(me, PLANNING_TABLE);

export const estDeLEquipe = (me: Me, equipe: string) =>
  me.admin || !!me.profile?.dansEquipes.includes(equipe) || !!me.profile?.referentDe.includes(equipe);
export const estReferentDe = (me: Me, equipe: string) => me.admin || !!me.profile?.referentDe.includes(equipe);

/** `estDeLaReunion` : l'organisateur, la coordination, ou un membre de l'équipe visée (`pour = equipe:<id>`). */
export function estDeLaReunion(me: Me, ev: { pour: string; organisateurUid?: string }): boolean {
  if (isCoordination(me) || ev.organisateurUid === me.uid) return true;
  return ev.pour.startsWith("equipe:") && !!me.profile?.dansEquipes.includes(ev.pour.slice("equipe:".length));
}

export const peutGererEvenement = (me: Me, ev: { organisateurUid?: string }) =>
  isCoordination(me) || ev.organisateurUid === me.uid;

export function canCreateSetlistIn(me: Me, category: string): boolean {
  if (me.admin) return true;
  const profile = me.profile;
  if (!profile) return false;
  const roles = profile.serviceRoles[category] ?? [];
  if (roles.some((role) => role === "chanteur" || role === "musicien" || role === "presidence")) return true;
  const legacyMemberCategories = [...GROUPES, ...EDD_CLASSES] as readonly string[];
  return legacyMemberCategories.includes(category)
    && Object.prototype.hasOwnProperty.call(profile.serviceRoles, category)
    || (EDD_CLASSES as readonly string[]).includes(category) && profile.dansEquipes.includes("edd");
}

export function canDeleteSetlist(
  me: Me,
  s: { ownerId: string | null; isPrivate: boolean | null; fete?: unknown },
): boolean {
  return s.ownerId === me.uid
    || (!s.isPrivate && me.admin)
    || (s.fete != null && isCoordination(me));
}

export function canEditSetlist(
  me: Me,
  s: { ownerId: string | null; editeurs: string[] | null; isPrivate: boolean | null; fete?: unknown },
): boolean {
  return canDeleteSetlist(me, s) || !!s.editeurs?.includes(me.uid);
}

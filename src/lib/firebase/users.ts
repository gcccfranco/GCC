"use client";

import { useEffect, useState } from "react";
import { createUserWithEmailAndPassword, type User } from "firebase/auth";
import { auth } from "./config";
import { checkPostgresApi, fetchPostgresApi } from "./api";
import { useAuth } from "./auth";
import { CLES_RESPONSABILITES } from "@/lib/acces/responsabilites";
import type { UserProfile } from "@/types/user";
import { viderGardesTableau } from "@/lib/tableauDeBord/gardes";

export async function signUp(email: string, password: string): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  return cred.user;
}

// ─── Profils PostgreSQL (API authentifiée) ──────────────────────────────────

type ProfileResponse = Omit<UserProfile, "createdAt"> & { createdAt?: string | Date };

function fromApiProfile(profile: ProfileResponse): UserProfile {
  const { createdAt: apiCreatedAt, ...rest } = profile;
  if (!apiCreatedAt) return rest;
  const createdAt = apiCreatedAt instanceof Date ? apiCreatedAt : new Date(apiCreatedAt);
  if (Number.isNaN(createdAt.getTime())) throw new Error("Date d'inscription invalide reçue de l'API");
  return { ...rest, createdAt };
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const res = await fetchPostgresApi(`/api_test/users/${encodeURIComponent(uid)}`);
  if (res.status === 404) return null; // profil absent
  await checkPostgresApi(res);
  return fromApiProfile(await res.json() as ProfileResponse);
}

/** Ce qu'un formulaire envoie : l'uid et les seuls champs qu'il tient. `createdAt`
 *  est en lecture seule et n'est jamais envoyé. */
type ProfilePatch = { uid: string } & Partial<Omit<UserProfile, "uid" | "createdAt">>;

function profilVide(uid: string): UserProfile {
  return { uid, email: "", firstName: "", lastName: "", planningName: "", serviceRoles: {}, annonces: [], notify: [], coordination: false, equipes: false, plannings: [] };
}

/** Écrit les seuls champs du formulaire ; la route préserve les champs non envoyés. */
export async function saveProfile(patch: ProfilePatch): Promise<void> {
  const { uid, ...rest } = patch;
  const data = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  const res = await fetchPostgresApi(`/api_test/users/${encodeURIComponent(uid)}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  viderCacheProfils(); // même en cas d'échec : l'écriture a pu passer
  await checkPostgresApi(res);
  const avant = profileCache.get(uid) ?? profilVide(uid);
  profileCache.set(uid, { ...avant, ...data, uid } as UserProfile);
}

/** Lot RS : les responsabilités d'un compte, écrites par un admin (`allow update: if isAdmin()`), ce champ seul
 *  (updateMask). La liste part triée dans l'ordre de CLES_RESPONSABILITES, sans doublon ni clé inconnue. */
export async function changerResponsabilites(uid: string, cles: readonly string[]): Promise<void> {
  await saveProfile({ uid, responsabilites: CLES_RESPONSABILITES.filter((c) => cles.includes(c)) });
}

// Garde de `listProfiles` (lot LF, docs/spec-lectures-firestore.md) : la promesse, 10 min, propre au compte
// (uid courant), jamais pour un échec (refus ou exception) ; vidée par toute écriture de profil côté client.
const CACHE_PROFILS_MS = 10 * 60_000;
let cacheProfils: { uid: string | null; at: number; promesse: Promise<UserProfile[] | null> } | null = null;

/** À appeler après toute écriture qui change un profil `users/{uid}` (réussie ou non), y compris les routes
 *  serveur qui en écrivent (`/api/equipes/rattachement`, `/api/equipes/groupes`). */
export function viderCacheProfils(): void {
  cacheProfils = null;
  viderGardesTableau(); // « À faire » (Comptes, plannings) lit les profils
}

async function lireProfils(): Promise<UserProfile[] | null> {
  const res = await fetchPostgresApi("/api_test/users");
  await checkPostgresApi(res);
  const profiles = await res.json() as ProfileResponse[];
  return profiles
    .map(fromApiProfile)
    .sort(
      (a, b) =>
        a.lastName.localeCompare(b.lastName, "fr") ||
        a.firstName.localeCompare(b.firstName, "fr")
    );
}

/** Tous les profils, triés par nom — gardés 10 min en mémoire (lot LF). */
export async function listProfiles(): Promise<UserProfile[]> {
  const uid = auth.currentUser?.uid ?? null;
  const c = cacheProfils;
  if (c && c.uid === uid && Date.now() - c.at < CACHE_PROFILS_MS) {
    const memoire = await c.promesse;
    return memoire ? [...memoire] : [];
  }
  const entree = { uid, at: Date.now(), promesse: lireProfils() };
  cacheProfils = entree;
  const clear = () => { if (cacheProfils === entree) cacheProfils = null; };
  try {
    const liste = await entree.promesse;
    if (!liste) { clear(); return []; }
    return [...liste]; // une copie par appelant : un tri sur place ne touche pas les autres
  } catch (e) {
    clear();
    throw e;
  }
}

// ─── Inscriptions ouvertes / fermées (doc config/app, modifiable par les admins) ──

export async function getRegistrationOpen(): Promise<boolean> {
  // Lecture publique : la page d'inscription est consultée sans compte
  const res = await fetchPostgresApi("/api_test/config/registration");
  await checkPostgresApi(res);
  const data = await res.json() as { registrationOpen?: unknown };
  if (typeof data.registrationOpen !== "boolean") {
    throw new Error("État des inscriptions invalide reçu de l'API");
  }
  return data.registrationOpen;
}

export async function setRegistrationOpen(open: boolean): Promise<void> {
  const res = await fetchPostgresApi("/api_test/config/registration", {
    method: "PUT",
    body: JSON.stringify({ registrationOpen: open }),
  });
  await checkPostgresApi(res);
}

// ─── Hook useProfile (cache partagé entre composants) ────────────────────────

const profileCache = new Map<string, UserProfile | null>();
/** Lectures en cours : les composants montés ensemble (barres, notifications, page) partagent
 *  la même requête au lieu d'en lancer une chacun (relecture U4, 05/10/2026 : 11 lectures). */
const profileEnCours = new Map<string, Promise<UserProfile | null>>();

function lireProfil(uid: string): Promise<UserProfile | null> {
  let lecture = profileEnCours.get(uid);
  if (!lecture) {
    lecture = getProfile(uid)
      .then((p) => {
        profileCache.set(uid, p);
        return p;
      })
      .finally(() => profileEnCours.delete(uid));
    profileEnCours.set(uid, lecture);
  }
  return lecture;
}

/** Évènement de la fenêtre : « relis le profil » (le bouton Réessayer du bandeau de copie hors ligne). */
export const RELIRE_PROFIL = "gcc:relire-profil";

export function useProfile() {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  // Profil introuvable faute de réseau (A3 bis) : on le relit au retour du réseau, sinon une page rouverte
  // sur sa copie hors ligne jugerait ensuite la vraie setlist avec un profil vide.
  const [tentative, setTentative] = useState(0);
  // Lecture en échec (réseau, quota, 5xx) : ≠ profil absent (404), qui reste `profile = null` sans `echec`.
  const [echec, setEchec] = useState(false);
  const manque = !!user && !profile && !profileLoading;
  useEffect(() => {
    if (!manque) return;
    const relire = () => setTentative((n) => n + 1);
    const siVisible = () => { if (document.visibilityState === "visible") relire(); };
    window.addEventListener("online", relire);
    window.addEventListener(RELIRE_PROFIL, relire);
    document.addEventListener("visibilitychange", siVisible);
    return () => {
      window.removeEventListener("online", relire);
      window.removeEventListener(RELIRE_PROFIL, relire);
      document.removeEventListener("visibilitychange", siVisible);
    };
  }, [manque]);

  useEffect(() => {
    if (authLoading) return;
    setEchec(false);
    if (!user) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    if (profileCache.has(user.uid)) {
      setProfile(profileCache.get(user.uid) ?? null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    lireProfil(user.uid)
      .then(setProfile)
      // Hors ligne (A3) : pas de profil, rien en cache ; la prochaine lecture réessaie.
      .catch(() => { setProfile(null); setEchec(true); })
      .finally(() => setProfileLoading(false));
  }, [user, authLoading, tentative]);

  const relire = () => setTentative((n) => n + 1);
  return { user, profile, loading: authLoading || profileLoading, echec, relire };
}

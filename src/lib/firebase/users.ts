"use client";

import { useEffect, useRef, useState } from "react";
import { createUserWithEmailAndPassword, type User } from "firebase/auth";
import { auth } from "./config";
import {
  FS_BASE,
  authHeader,
  lireRequete,
  withTimeout,
  DELAI_LECTURE_MS,
  checkRest,
  toFsFields,
  fromFsValue,
  type RawDoc,
} from "./setlists";
import { useAuth } from "./auth";
import { reseauMuet } from "./restauration";
import { delaiMax } from "@/lib/delaiMax";
import { useReessai } from "@/hooks/useReessai";
import { CLES_RESPONSABILITES } from "@/lib/acces/responsabilites";
import { lireChampsGroupe } from "@/lib/groupes/organigramme";
import type { ServiceRole, UserProfile } from "@/types/user";
import { viderGardesTableau } from "@/lib/tableauDeBord/gardes";

export async function signUp(email: string, password: string): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  return cred.user;
}

// ─── Profils Firestore (collection users/{uid}) ──────────────────────────────

function fromFsProfile(raw: RawDoc): UserProfile {
  const uid = raw.name.split("/").pop()!;
  const data = Object.fromEntries(
    Object.entries(raw.fields ?? {}).map(([k, v]) => [k, fromFsValue(v)])
  );
  return {
    uid,
    email: (data.email as string) ?? "",
    firstName: (data.firstName as string) ?? "",
    lastName: (data.lastName as string) ?? "",
    planningName: (data.planningName as string) ?? "",
    serviceRoles: (data.serviceRoles as Record<string, ServiceRole[]>) ?? {},
    annonces: (data.annonces as string[]) ?? [],
    notify: (data.notify as string[]) ?? [],
    coordination: (data.coordination as boolean) ?? false,
    equipes: (data.equipes as boolean) ?? false,
    plannings: (data.plannings as string[]) ?? [],
    dansEquipes: (data.dansEquipes as string[]) ?? [],
    referentDe: (data.referentDe as string[]) ?? [],
    ...lireChampsGroupe(data),
    // Lot AO : recopiés par le serveur seul.
    sousEquipes: (data.sousEquipes as string[]) ?? [],
    referentSous: (data.referentSous as string[]) ?? [],
    lieuxLouange: (data.lieuxLouange as string[]) ?? [],
    lieuxRegie: (data.lieuxRegie as string[]) ?? [],
    joue: (data.joue as string[]) ?? [],
    // Lot RS : écrit par les admins seuls.
    responsabilites: (data.responsabilites as string[]) ?? [],
    // Date d'inscription = createTime du document (créé à l'inscription) ; disponible
    // rétroactivement pour tous les profils, contrairement à un champ écrit à la main.
    createdAt: raw.createTime ? new Date(raw.createTime) : undefined,
  };
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const headers = await withTimeout(authHeader(), DELAI_LECTURE_MS, "Délai dépassé (jeton)");
  const res = await fetch(`${FS_BASE}/users/${uid}`, { headers, signal: delaiMax(DELAI_LECTURE_MS) });
  if (res.status === 404) return null; // profil absent
  if (!res.ok) throw new Error(`profil illisible (${res.status})`); // quota, 5xx : lecture en échec, pas une absence
  const raw = (await res.json()) as RawDoc;
  return fromFsProfile(raw);
}

/** Ce qu'un formulaire envoie : l'uid et les seuls champs qu'il tient. `createdAt`
 *  est dérivé du createTime du document Firestore, jamais persisté. */
type ProfilePatch = { uid: string } & Partial<Omit<UserProfile, "uid" | "createdAt">>;

function profilVide(uid: string): UserProfile {
  return { uid, email: "", firstName: "", lastName: "", planningName: "", serviceRoles: {}, annonces: [], notify: [], coordination: false, equipes: false, plannings: [] };
}

/** Écrit les champs donnés, et eux seuls (PATCH avec updateMask) ; crée le
 *  document s'il n'existe pas. Avant le 19/09/2026 le PATCH remplaçait le
 *  document entier : un admin qui enregistrait son profil perdait `equipes`,
 *  et `plannings`, que la page Profil n'envoie pas. */
export async function saveProfile(patch: ProfilePatch): Promise<void> {
  const { uid, ...rest } = patch;
  const data = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  const mask = Object.keys(data).map((k) => `updateMask.fieldPaths=${k}`).join("&");
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/users/${uid}?${mask}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ fields: toFsFields(data) }),
  });
  viderCacheProfils(); // même en cas d'échec : l'écriture a pu passer
  await checkRest(res);
  const avant = profileCache.get(uid) ?? profilVide(uid);
  profileCache.set(uid, { ...avant, ...data, uid } as UserProfile);
}

/** Lot RS : pose ou retire UNE responsabilité d'un compte (un admin : `allow update: if isAdmin()`), ce champ seul
 *  (updateMask), et rend la liste écrite. Le profil est relu et sa version sert de précondition : deux gestes rapprochés,
 *  ou deux admins, ne s'annulent pas (le second relit puis réessaie). Liste triée, sans doublon ni clé inconnue. */
export async function changerResponsabilite(uid: string, cle: string, present: boolean): Promise<string[]> {
  for (let essai = 1; ; essai++) {
    const headers = await authHeader();
    const lu = await fetch(`${FS_BASE}/users/${uid}`, { headers });
    await checkRest(lu);
    const raw = (await lu.json()) as RawDoc & { updateTime?: string };
    const siennes = fromFsProfile(raw).responsabilites ?? [];
    const responsabilites = CLES_RESPONSABILITES.filter((c) => (c === cle ? present : siennes.includes(c)));
    const version = raw.updateTime ? `&currentDocument.updateTime=${encodeURIComponent(raw.updateTime)}` : "";
    const res = await fetch(`${FS_BASE}/users/${uid}?updateMask.fieldPaths=responsabilites${version}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ fields: toFsFields({ responsabilites }) }),
    });
    viderCacheProfils(); // même en cas d'échec : l'écriture a pu passer
    if (res.status === 400 && essai < 4) {
      const err = (await res.clone().json().catch(() => ({}))) as { error?: { status?: string } };
      if (err.error?.status === "FAILED_PRECONDITION") continue; // changé entre-temps : on relit
    }
    await checkRest(res);
    const enCache = profileCache.get(uid);
    if (enCache) profileCache.set(uid, { ...enCache, responsabilites });
    return responsabilites;
  }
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
  const docs = await lireRequete("", { from: [{ collectionId: "users" }] });
  if (!docs) return null;
  return docs
    .map(fromFsProfile)
    .sort(
      (a, b) =>
        a.lastName.localeCompare(b.lastName, "fr") ||
        a.firstName.localeCompare(b.firstName, "fr")
    );
}

/** Tous les profils, triés par nom — gardés 10 min en mémoire (lot LF). Une lecture refusée lève : « aucun compte »
 *  ne se dit jamais d'une liste qui n'a pas été lue. */
export async function listProfiles(): Promise<UserProfile[]> {
  const uid = auth.currentUser?.uid ?? null;
  const c = cacheProfils;
  if (c && c.uid === uid && Date.now() - c.at < CACHE_PROFILS_MS) {
    const memoire = await c.promesse;
    if (!memoire) throw new Error("Comptes non lus");
    return [...memoire];
  }
  const entree = { uid, at: Date.now(), promesse: lireProfils() };
  cacheProfils = entree;
  const clear = () => { if (cacheProfils === entree) cacheProfils = null; };
  try {
    const liste = await entree.promesse;
    if (!liste) throw new Error("Comptes non lus");
    return [...liste]; // une copie par appelant : un tri sur place ne touche pas les autres
  } catch (e) {
    clear();
    throw e;
  }
}

// ─── Inscriptions ouvertes / fermées (doc config/app, modifiable par les admins) ──

export async function getRegistrationOpen(): Promise<boolean> {
  // Lecture publique : la page d'inscription est consultée sans compte
  const res = await fetch(`${FS_BASE}/config/app`);
  if (res.status === 404) return true; // doc absent → inscriptions ouvertes
  await checkRest(res);
  const raw = (await res.json()) as RawDoc;
  const v = raw.fields?.registrationOpen;
  return v ? fromFsValue(v) !== false : true;
}

export async function setRegistrationOpen(open: boolean): Promise<void> {
  const headers = await authHeader();
  const res = await fetch(
    `${FS_BASE}/config/app?updateMask.fieldPaths=registrationOpen`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ fields: { registrationOpen: { booleanValue: open } } }),
    }
  );
  await checkRest(res);
}

// ─── Hook useProfile (cache partagé entre composants) ────────────────────────

const profileCache = new Map<string, UserProfile | null>();
/** Lectures en cours : les composants montés ensemble (barres, notifications, page) partagent
 *  la même requête au lieu d'en lancer une chacun (relecture U4, 05/10/2026 : 11 lectures). */
const profileEnCours = new Map<string, Promise<UserProfile | null>>();
/** Départ de la dernière lecture de chaque compte : un composant monté plus tard n'attend que ce qui reste du délai. */
const profileDemandeLe = new Map<string, number>();

function lireProfil(uid: string): Promise<UserProfile | null> {
  let lecture = profileEnCours.get(uid);
  if (!lecture) {
    lecture = getProfile(uid)
      .then((p) => {
        profileCache.set(uid, p);
        // Lu par l'un : ceux qui l'attendent encore (chacun a sa minuterie) le prennent tout de suite.
        window.dispatchEvent(new Event(RELIRE_PROFIL));
        return p;
      })
      .finally(() => { if (profileEnCours.get(uid) === lecture) profileEnCours.delete(uid); });
    profileEnCours.set(uid, lecture);
    profileDemandeLe.set(uid, performance.now());
  }
  return lecture;
}

/** Sans réponse passé ce délai, `traine` : un écran qui a de quoi faire sans le profil (une copie) le montre en l'attendant.
 *  Pour tous les autres, il est toujours en lecture (`loading`) : ni absent, ni illisible. Court quand le réseau vient de se
 *  taire au lancement. */
const delaiProfil = (uid: string) => Math.max(0, (reseauMuet() ? 500 : 5_000) - (performance.now() - (profileDemandeLe.get(uid) ?? 0)));

/** Évènement de la fenêtre : « relis le profil » (le bouton Réessayer du bandeau de copie hors ligne). */
export const RELIRE_PROFIL = "gcc:relire-profil";

/** Relit le profil partout où il manque (la page, les barres), pas seulement dans le composant qui le demande. Une lecture
 *  encore sans réponse est oubliée : elle peut tenir à une connexion morte. */
const relire = () => { profileEnCours.clear(); window.dispatchEvent(new Event(RELIRE_PROFIL)); };

export function useProfile() {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  // Profil introuvable faute de réseau (A3 bis) : on le relit au retour du réseau, sinon une page rouverte
  // sur sa copie hors ligne jugerait ensuite la vraie setlist avec un profil vide.
  const [tentative, setTentative] = useState(0);
  // Lecture en échec (réseau, quota, 5xx) : ≠ profil absent (404), qui reste `profile = null` sans `echec`.
  const [echec, setEchec] = useState(false);
  const [echecs, setEchecs] = useState(0);
  const [traine, setTraine] = useState(false);
  // Compte dont la dernière lecture a échoué : sa relecture (retour dans l'app, réseau, Réessayer) se fait sans
  // repasser par `loading`, sinon un squelette remplace la page et vide un formulaire à moitié rempli.
  const echecPour = useRef<string | null>(null);
  const quiTraine = traine && profileLoading && !profile;
  const manque = !!user && !profile && (!profileLoading || quiTraine);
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
  useReessai(manque ? echecs : 0, () => setTentative((n) => n + 1));

  useEffect(() => {
    if (authLoading) return;
    const relecture = !!user && echecPour.current === user.uid;
    if (!relecture) setEchec(false);
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement : l'état suit la requête lancée ici
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    if (profileCache.has(user.uid)) {
      setProfile(profileCache.get(user.uid) ?? null);
      setEchec(false);
      echecPour.current = null;
      setProfileLoading(false);
      return;
    }
    if (!relecture) setProfileLoading(true);
    let vivant = true;
    // Hors ligne (A3) : pas de profil, rien en cache ; la prochaine lecture réessaie.
    const lecture = lireProfil(user.uid);
    const lent = setTimeout(() => setTraine(true), delaiProfil(user.uid));
    lecture
      .then((p) => { if (vivant) { setProfile(p); setEchec(false); setEchecs(0); echecPour.current = null; } })
      .catch(() => { if (vivant) { setProfile(null); setEchec(true); setEchecs((n) => n + 1); echecPour.current = user.uid; } })
      .finally(() => { clearTimeout(lent); if (vivant) { setTraine(false); setProfileLoading(false); } });
    return () => { vivant = false; clearTimeout(lent); };
  }, [user, authLoading, tentative]);

  return { user, profile, loading: authLoading || profileLoading, echec, traine: quiTraine, relire };
}

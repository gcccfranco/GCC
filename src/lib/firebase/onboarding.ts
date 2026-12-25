"use client";

// Visite de première connexion déjà vue (lot 8, docs/spec-nouveaux-membres.md ; visite par rôle,
// docs/spec-visite-par-role.md) : doc auto-géré onboarding/{uid} { vu, version, le }, que l'intéressé écrit
// lui-même (le profil users/{uid} est verrouillé). Même patron que notifPrefs/{uid}. REST.
// `version` : 4 = la visite avec un extrait sur chaque écran (lot VB-E, remontrée à tous le 02/11/2026) ;
// 3 = la visite avec la vidéo de bienvenue (lot VB-R) ; 2 = la visite par rôle ;
// absent = l'accueil du lot 8 ; pas de document = jamais vue.

import { fetchPostgresApi } from "./api";

/** Version de la visite que `setAccueilVu` écrit. */
export const VERSION_VISITE = 4;

/** La version de la visite déjà vue : 0 = jamais (document absent, 404), 1 = l'accueil du lot 8 (document sans
 *  `version`), sinon le champ `version`. Une autre erreur (réseau, règle pas encore publiée) = « vu » : on ne
 *  l'impose pas. */
export async function getAccueilVu(uid: string): Promise<number> {
  try {
    const res = await fetchPostgresApi(`/api_test/onboarding/${encodeURIComponent(uid)}`);
    if (!res.ok) return VERSION_VISITE;
    const doc = await res.json() as { version?: unknown };
    const version = Number(doc.version);
    return Number.isInteger(version) ? version : 1;
  } catch {
    return VERSION_VISITE;
  }
}

/** Mémorise la visite comme vue ; renvoie faux si l'écriture a échoué. */
export async function setAccueilVu(uid: string): Promise<boolean> {
  try {
    const res = await fetchPostgresApi(`/api_test/onboarding/${encodeURIComponent(uid)}`, {
      method: "PATCH",
      body: JSON.stringify({ version: VERSION_VISITE }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

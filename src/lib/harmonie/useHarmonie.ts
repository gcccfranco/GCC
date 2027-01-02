"use client";

// Harmonie (lot 9, H1) — charger le catalogue et savoir qui y a droit.
//
// Deux choses, volontairement séparées :
// - `useCatalogue` lit `public/harmonie-index.json`, construit au build ;
// - `useAccesHarmonie` dit si la personne est pianiste ou guitariste. Son
//   instrument n'est pas dans son profil : il est écrit dans les colonnes
//   Piano / Guitare des plannings, qu'il faut donc charger (Google Sheets,
//   déjà mis en cache mémoire 5 minutes par `fetchSheet`).

import { useEffect, useMemo, useRef, useState } from "react";
import { canUseHarmonie, estMusicien, ROLES_INSTRUMENT } from "@/lib/access";
import { BACK_OFFICE } from "@/lib/backOffice";
import { useAuth } from "@/lib/firebase/auth";
import { useProfile } from "@/lib/firebase/users";
import { useLectureJson } from "@/lib/harmonie/useLectureJson";
import { getRoleSansMigrer } from "@/lib/performance/roleCompte";
import { findMyServices, loadPlanningData } from "@/lib/planning/names";
import { echecsSheet } from "@/lib/planning/sheets";
import type { Fiche, HarmonieIndex, Instrument } from "@/types/harmonie";

export function useCatalogue(): { fiches: Fiche[]; parcours: HarmonieIndex["parcours"]; chargement: boolean; echec: boolean; relire: () => void } {
  const { donnees, chargement, echec, relire } = useLectureJson<HarmonieIndex>("/harmonie-index.json");
  return { fiches: donnees?.fiches ?? AUCUNE, parcours: donnees?.parcours ?? [], chargement, echec, relire };
}
const AUCUNE: Fiche[] = [];

export interface AccesHarmonie {
  piano: boolean;
  guitare: boolean;
  /** Ni pianiste, ni guitariste, ni admin : ni onglet, ni bouton. */
  peut: boolean;
  /** Joue d'un instrument (Q1 de spec-espace-musiciens) : montre l'espace Musiciens. */
  musicien: boolean;
  /** Tant que les plannings ne sont pas lus, on ne montre rien. */
  chargement: boolean;
  /** Connecté, mais son profil n'a pas pu être lu : on ne sait pas encore s'il a accès (≠ pas d'accès). */
  echec: boolean;
  /** Un planning n'a pas pu être lu : ses services manquent peut-être, « pas musicien » n'est pas sûr. */
  planningEnEchec: boolean;
  /** Le profil se fait attendre : toujours en lecture, mais un compte déjà reconnu peut entrer. */
  traine: boolean;
  relire: () => void;
}

/** Les rôles tenus au planning, gardés six heures sur l'appareil pour ce compte et ce nom : les relire demande une
 *  vingtaine d'onglets et autant de lectures Firestore, sur chaque page chargée (audit, lot 5, n° 90). */
const DUREE_ROLES_MS = 6 * 3600_000;
const cleRoles = (uid: string) => `gcc-roles-planning:${uid}`;

function rolesGardes(uid: string, nom: string): { role: string }[] | null {
  try {
    const g = JSON.parse(localStorage.getItem(cleRoles(uid)) ?? "null") as { nom: string; roles: string[]; le: number } | null;
    const age = g ? Date.now() - g.le : -1;
    return g && g.nom === nom && age >= 0 && age < DUREE_ROLES_MS ? g.roles.map((role) => ({ role })) : null;
  } catch { return null; }
}

function garderRoles(uid: string, nom: string, services: { role: string }[]): void {
  try {
    localStorage.setItem(cleRoles(uid), JSON.stringify({ nom, roles: [...new Set(services.map((s) => s.role))], le: Date.now() }));
  } catch { /* stockage refusé : on relira */ }
}

/** `relireSiNon` : un « pas musicien » gardé se revérifie (la porte de GCC Louange : quelqu'un tout juste inscrit au
 *  planning n'attend pas six heures). */
export function useAccesHarmonie({ relireSiNon = false }: { relireSiNon?: boolean } = {}): AccesHarmonie {
  const { user, profile, loading, echec, traine, relire } = useProfile();
  // Le planning ne se lit que s'il peut changer la réponse : ni pour un admin, ni pour un musicien de l'organigramme.
  const nom = BACK_OFFICE && estMusicien(user, profile, []) ? "" : profile?.planningName?.trim() ?? "";
  const uid = user?.uid ?? "";
  const [services, setServices] = useState<{ role: string }[] | null>(null);
  const [planningEnEchec, setPlanningEnEchec] = useState(false);

  useEffect(() => {
    // Sans nom de planning, il n'y a rien à lire : l'accès se joue alors sur
    // le seul statut d'admin.
    if (loading || !nom) return;
    const gardes = rolesGardes(uid, nom);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu du stockage de l'appareil, après le montage
    if (gardes && !(relireSiNon && !gardes.some((s) => ROLES_INSTRUMENT.includes(s.role)))) { setServices(gardes); return; }
    let vivant = true;
    const echecsAvant = echecsSheet();
    loadPlanningData()
      .then((data) => {
        const services = findMyServices(data, nom);
        // `perime`, `incomplet` : vrais aussi quand la lecture ratée était celle d'un autre écran, partagée ici.
        const lu = echecsSheet() === echecsAvant && !data.perime && !data.incomplet;
        // Un onglet qui n'a pas répondu ne se garde pas six heures.
        if (lu) garderRoles(uid, nom, services);
        if (vivant) { setPlanningEnEchec(!lu); setServices(services); }
      })
      .catch(() => { if (vivant) { setPlanningEnEchec(true); setServices([]); } });
    return () => { vivant = false; };
  }, [loading, nom, uid, relireSiNon]);

  return useMemo(() => {
    const acces = canUseHarmonie(user, (nom ? services : []) ?? [], profile);
    return {
      ...acces,
      peut: acces.piano || acces.guitare,
      musicien: estMusicien(user, profile, (nom ? services : []) ?? []),
      chargement: loading || (Boolean(nom) && services === null),
      echec: echec && !!user,
      planningEnEchec,
      traine,
      relire,
    };
  }, [user, profile, nom, services, loading, echec, planningEnEchec, traine, relire]);
}

/** L'instrument de la personne quand elle n'en a qu'un : celui de « Je joue » (pianiste, guitariste), sinon celui de
 *  l'organigramme (piano sans guitare, ou l'inverse). Batteur, les deux ou aucun : null. */
function instrumentDeLaPersonne(piano: boolean, guitare: boolean, uid: string | null): Instrument | null {
  const role = getRoleSansMigrer(uid);
  if (role === "pianiste") return "piano";
  if (role === "guitariste") return "guitare";
  return piano === guitare ? null : piano ? "piano" : "guitare";
}

/** Instrument montré. `preference` dit lequel à qui n'a rien choisi : « piano » (catalogue Harmonie, par défaut : le
 *  dernier instrument regardé sur cet appareil, `harmonie-instrument`, puis celui de la personne) ou « guitare »
 *  (dictionnaire d'accords). Dictionnaire (Timothée, 20/12/2026 : « quand on est pianiste et qu'on touche un accord il
 *  faut que ce soit l'accord piano et inversement pour la guitare ») : l'instrument de la personne d'abord, à chaque
 *  ouverture, même si elle a regardé l'autre la dernière fois ; le dernier regardé ne vaut que pour qui n'a pas un
 *  instrument à lui, et la guitare à défaut. Catalogue : le dernier regardé ne vaut que pour qui a les deux ; qui n'en a
 *  qu'un n'a pas de bouton pour en changer et resterait bloqué sur l'autre. */
export function useInstrument(
  acces: AccesHarmonie,
  preference: Instrument = "piano",
): [Instrument, (i: Instrument) => void] {
  const uid = useAuth().user?.uid ?? null;
  const [instrument, setInstrument] = useState<Instrument>(preference);
  // Choisi à la main pendant que le profil se lisait : son arrivée ne remet pas l'autre instrument.
  const choisi = useRef(false);
  useEffect(() => {
    if (choisi.current) return;
    let retenu: Instrument | null = null;
    try {
      const v = localStorage.getItem("harmonie-instrument");
      if (v === "piano" || v === "guitare") retenu = v;
    } catch { /* stockage refusé : on reste sur le défaut */ }
    setInstrument(
      preference === "guitare"
        ? instrumentDeLaPersonne(acces.piano, acces.guitare, uid) ?? retenu ?? "guitare"
        : (acces.guitare && acces.piano ? retenu : null) ?? (acces.guitare && !acces.piano ? "guitare" : "piano"),
    );
  }, [acces.guitare, acces.piano, preference, uid]);

  return [
    instrument,
    (i: Instrument) => {
      choisi.current = true;
      setInstrument(i);
      try { localStorage.setItem("harmonie-instrument", i); } catch { /* ignore */ }
    },
  ];
}

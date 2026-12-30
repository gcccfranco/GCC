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
import { canUseHarmonie, estMusicien } from "@/lib/access";
import { useAuth } from "@/lib/firebase/auth";
import { useProfile } from "@/lib/firebase/users";
import { useLectureJson } from "@/lib/harmonie/useLectureJson";
import { getRoleSansMigrer } from "@/lib/performance/roleCompte";
import { findMyServices, loadPlanningData } from "@/lib/planning/names";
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
  relire: () => void;
}

export function useAccesHarmonie(): AccesHarmonie {
  const { user, profile, loading, echec, relire } = useProfile();
  const nom = profile?.planningName?.trim() ?? "";
  const [services, setServices] = useState<{ role: string }[] | null>(null);

  useEffect(() => {
    // Sans nom de planning, il n'y a rien à lire : l'accès se joue alors sur
    // le seul statut d'admin.
    if (loading || !nom) return;
    let vivant = true;
    loadPlanningData()
      .then((data) => { if (vivant) setServices(findMyServices(data, nom)); })
      .catch(() => { if (vivant) setServices([]); });
    return () => { vivant = false; };
  }, [loading, nom]);

  return useMemo(() => {
    const acces = canUseHarmonie(user, (nom ? services : []) ?? [], profile);
    return {
      ...acces,
      peut: acces.piano || acces.guitare,
      musicien: estMusicien(user, profile, (nom ? services : []) ?? []),
      chargement: loading || (Boolean(nom) && services === null),
      echec: echec && !!user,
      relire,
    };
  }, [user, profile, nom, services, loading, echec, relire]);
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

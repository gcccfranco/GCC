"use client";

// Harmonie (lot 9, H1) — charger le catalogue et savoir qui y a droit.
//
// Deux choses, volontairement séparées :
// - `useCatalogue` lit `public/harmonie-index.json`, construit au build ;
// - `useAccesHarmonie` dit si la personne est pianiste ou guitariste. Son
//   instrument n'est pas dans son profil : il est écrit dans les colonnes
//   Piano / Guitare des plannings, qu'il faut donc charger (Google Sheets,
//   déjà mis en cache mémoire 5 minutes par `fetchSheet`).

import { useEffect, useMemo, useState } from "react";
import { canUseHarmonie, estMusicien } from "@/lib/access";
import { useAuth } from "@/lib/firebase/auth";
import { useProfile } from "@/lib/firebase/users";
import { getRoleSansMigrer } from "@/lib/performance/roleCompte";
import { findMyServices, loadPlanningData } from "@/lib/planning/names";
import type { Fiche, HarmonieIndex, Instrument } from "@/types/harmonie";

export function useCatalogue(): { fiches: Fiche[]; parcours: HarmonieIndex["parcours"]; chargement: boolean } {
  const [index, setIndex] = useState<HarmonieIndex | null>(null);
  const [chargement, setChargement] = useState(true);
  useEffect(() => {
    let vivant = true;
    fetch("/harmonie-index.json")
      .then((r) => r.json())
      .then((d: HarmonieIndex) => { if (vivant) setIndex(d); })
      .catch(() => { /* catalogue absent : la page le dit */ })
      .finally(() => { if (vivant) setChargement(false); });
    return () => { vivant = false; };
  }, []);
  return { fiches: index?.fiches ?? [], parcours: index?.parcours ?? [], chargement };
}

export interface AccesHarmonie {
  piano: boolean;
  guitare: boolean;
  /** Ni pianiste, ni guitariste, ni admin : ni onglet, ni bouton. */
  peut: boolean;
  /** Joue d'un instrument (Q1 de spec-espace-musiciens) : montre l'espace Musiciens. */
  musicien: boolean;
  /** Tant que les plannings ne sont pas lus, on ne montre rien. */
  chargement: boolean;
}

export function useAccesHarmonie(): AccesHarmonie {
  const { user, profile, loading } = useProfile();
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
    };
  }, [user, profile, nom, services, loading]);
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
 *  instrument à lui, et la guitare à défaut. */
export function useInstrument(
  acces: AccesHarmonie,
  preference: Instrument = "piano",
): [Instrument, (i: Instrument) => void] {
  const uid = useAuth().user?.uid ?? null;
  const [instrument, setInstrument] = useState<Instrument>(preference);
  useEffect(() => {
    let retenu: Instrument | null = null;
    try {
      const v = localStorage.getItem("harmonie-instrument");
      if (v === "piano" || v === "guitare") retenu = v;
    } catch { /* stockage refusé : on reste sur le défaut */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu du stockage après le montage (pas d'écart d'hydratation), puis réglé par la personne
    setInstrument(
      preference === "guitare"
        ? instrumentDeLaPersonne(acces.piano, acces.guitare, uid) ?? retenu ?? "guitare"
        // Catalogue : à défaut de choix retenu, on montre l'instrument de la personne.
        : retenu ?? (acces.guitare && !acces.piano ? "guitare" : "piano"),
    );
  }, [acces.guitare, acces.piano, preference, uid]);

  return [
    instrument,
    (i: Instrument) => {
      setInstrument(i);
      try { localStorage.setItem("harmonie-instrument", i); } catch { /* ignore */ }
    },
  ];
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { delaiMax } from "@/lib/delaiMax";
import { chercherParoles, plierIndex, requeteParoles, type ExtraitParoles } from "@/lib/song/paroles";

// Les paroles de tous les chants (`/paroles-index.json`), à part de la liste : lues à la première recherche assez longue
// seulement, puis gardées en mémoire et par le service worker (docs/spec-recherche-paroles.md).

type Index = ReturnType<typeof plierIndex>;
let cache: Index | null = null;
let enCours: Promise<Index> | null = null;

function chargerParoles(): Promise<Index> {
  enCours ??= fetch("/paroles-index.json", { signal: delaiMax(15_000) })
    .then((r) => {
      if (!r.ok) throw new Error(`paroles-index.json : HTTP ${r.status}`);
      return r.json() as Promise<Record<string, string>>;
    })
    .then((j) => (cache = plierIndex(j)))
    .catch((e) => {
      enCours = null; // hors ligne ou réseau muet : on réessaiera à la prochaine lettre, ou au retour du réseau
      throw e;
    });
  return enCours;
}

const RIEN: Map<string, ExtraitParoles> = new Map();

/** Les chants dont les paroles contiennent `requete`, par slug, avec l'extrait. `echec` : les paroles n'ont pas pu être
 *  lues (hors ligne, jamais cherchées sur cet appareil). `enCours` : elles se chargent. */
export function useRechercheParoles(requete: string): { extraits: Map<string, ExtraitParoles>; enCours: boolean; echec: boolean } {
  const q = requeteParoles(requete);
  const [index, setIndex] = useState<Index | null>(cache);
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    if (!q || index) return;
    let vivant = true;
    chargerParoles()
      .then((i) => { if (vivant) { setIndex(i); setEchec(false); } })
      .catch(() => { if (vivant) setEchec(true); });
    return () => { vivant = false; };
  }, [q, index, essai]);
  useEffect(() => {
    if (!echec) return;
    const reessayer = () => setEssai((n) => n + 1);
    window.addEventListener("online", reessayer);
    return () => window.removeEventListener("online", reessayer);
  }, [echec]);
  const extraits = useMemo(() => (q && index ? chercherParoles(index, q) : RIEN), [q, index]);
  return { extraits, enCours: !!q && !index && !echec, echec: !!q && !index && echec };
}

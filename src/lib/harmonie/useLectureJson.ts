"use client";

// Un fichier JSON construit au build (catalogue, sons, cours), avec son échec : une lecture ratée ne se présente pas
// comme un catalogue vide, elle se relit au retour du réseau ou par « Réessayer ».

import { useEffect, useState } from "react";

export function useLectureJson<T>(url: string, actif = true): { donnees: T | null; chargement: boolean; echec: boolean; relire: () => void } {
  const [donnees, setDonnees] = useState<T | null>(null);
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    if (!actif) return;
    let vivant = true;
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error(`${url} : ${r.status}`); return r.json(); })
      .then((d: T) => { if (vivant) { setDonnees(d); setEchec(false); } })
      .catch(() => { if (vivant) setEchec(true); });
    return () => { vivant = false; };
  }, [url, actif, essai]);
  const relire = () => setEssai((n) => n + 1);
  useEffect(() => {
    if (!echec) return;
    const auRetour = () => setEssai((n) => n + 1);
    window.addEventListener("online", auRetour);
    return () => window.removeEventListener("online", auRetour);
  }, [echec]);
  return { donnees, chargement: !donnees && !echec, echec, relire };
}

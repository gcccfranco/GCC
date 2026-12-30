"use client";

// Cours d'Harmonie (docs/spec-cours-harmonie.md) : charger la liste des
// chapitres et un chapitre, construits au build dans `public/harmonie-cours/`.

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/firebase/auth";
import { compter } from "@/lib/usage";
import { getCoursProgres, marquerChapitre, type Progres } from "@/lib/firebase/coursProgres";
import type { Chapitre, ChapitreResume, CoursIndex } from "@/types/cours";

export function useCoursIndex(): { chapitres: ChapitreResume[]; chargement: boolean } {
  const [index, setIndex] = useState<CoursIndex | null>(null);
  const [chargement, setChargement] = useState(true);
  useEffect(() => {
    let vivant = true;
    fetch("/harmonie-cours/index.json")
      .then((r) => r.json())
      .then((d: CoursIndex) => { if (vivant) setIndex(d); })
      .catch(() => { /* pas de cours : la page le dit */ })
      .finally(() => { if (vivant) setChargement(false); });
    return () => { vivant = false; };
  }, []);
  return { chapitres: index?.chapitres ?? [], chargement };
}

export function useChapitre(id: string): { chapitre: Chapitre | null; chargement: boolean } {
  const [chapitre, setChapitre] = useState<Chapitre | null>(null);
  const [chargement, setChargement] = useState(true);
  useEffect(() => {
    let vivant = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement : l'état suit la requête lancée ici
    setChargement(true);
    fetch(`/harmonie-cours/${encodeURIComponent(id)}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Chapitre | null) => { if (vivant) setChapitre(d); })
      .catch(() => { if (vivant) setChapitre(null); })
      .finally(() => { if (vivant) setChargement(false); });
    return () => { vivant = false; };
  }, [id]);
  return { chapitre, chargement };
}

const EVENEMENT_PROGRES = "gcc:cours-progres";

/** Les chapitres finis par la personne connectée, et de quoi cocher / décocher
 *  (affiché tout de suite, écrit ensuite ; si l'écriture échoue, la coche d'avant revient et `marquer` rend faux). */
export function useCoursProgres(): { fini: Progres; chargement: boolean; marquer: (id: string, fait: boolean) => Promise<boolean> } {
  const { user, loading } = useAuth();
  const [fini, setFini] = useState<Progres>({});
  const [chargement, setChargement] = useState(true);
  const uid = user?.uid;

  useEffect(() => {
    if (loading) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement : l'état suit la requête lancée ici
    if (!uid) { setChargement(false); return; }
    let vivant = true;
    getCoursProgres(uid)
      .then((p) => { if (vivant) setFini(p); })
      .catch(() => { /* rien de fini à montrer */ })
      .finally(() => { if (vivant) setChargement(false); });
    return () => { vivant = false; };
  }, [uid, loading]);

  // Plusieurs lecteurs du même progrès (l'en-tête d'Harmonie et la liste du cours, harmonie-1) : chaque
  // coche est annoncée aux autres instances, qui suivent sans relire Firestore.
  useEffect(() => {
    const suivre = (e: Event) => setFini((e as CustomEvent<Progres>).detail);
    window.addEventListener(EVENEMENT_PROGRES, suivre);
    return () => window.removeEventListener(EVENEMENT_PROGRES, suivre);
  }, []);

  const marquer = useCallback(async (id: string, fait: boolean) => {
    if (!uid) return false;
    const date = fait ? new Date().toISOString() : null;
    const annoncer = (p: Progres) => window.dispatchEvent(new CustomEvent<Progres>(EVENEMENT_PROGRES, { detail: p }));
    const poser = (valeur: string | null | undefined) => setFini((p) => {
      const suite = { ...p };
      if (valeur) suite[id] = valeur;
      else delete suite[id];
      queueMicrotask(() => annoncer(suite));
      return suite;
    });
    poser(date);
    try {
      await marquerChapitre(uid, id, date);
      if (fait) compter("cmd.harmonie.chapitre");
      return true;
    } catch {
      poser(fini[id]);
      return false;
    }
  }, [uid, fini]);

  return { fini, chargement, marquer };
}

/** Chapitres à cocher, dans l'ordre conseillé : par niveau, puis par numéro. */
export function leconsDansLOrdre(chapitres: ChapitreResume[]): ChapitreResume[] {
  return chapitres
    .filter((c) => c.niveau !== null)
    .sort((a, b) => a.niveau! - b.niveau! || (a.numero ?? 0) - (b.numero ?? 0));
}


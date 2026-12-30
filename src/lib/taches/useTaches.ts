"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listTaches, type TacheAvecFois } from "@/lib/firebase/taches";

async function charger(key: string): Promise<TacheAvecFois[]> {
  const equipes = key ? key.split(",") : [];
  return (await Promise.all(equipes.map((e) => listTaches(e)))).flat();
}

/** Au retour au premier plan, on ne relit que si la dernière lecture a plus d'une minute. */
const RELIRE_APRES_MS = 60_000;

/** Tâches (et fois cochées) des équipes données ; `reload` après une écriture, `reload(équipe)` ne
 *  relit que l'équipe touchée (une requête « fois » par tâche : ne pas relire les autres). `reload` ne lève
 *  jamais : une lecture ratée garde la liste d'avant et pose `erreur`, à montrer avec « Réessayer ». */
export function useTaches(equipes: string[]) {
  const key = equipes.join(",");
  const [items, setItems] = useState<TacheAvecFois[]>([]);
  // Les équipes dont `items` est la lecture : d'autres équipes (le profil vient d'arriver) remettent
  // `loading` le temps de les lire, et la page ne dit pas « introuvable » entre deux.
  const [lus, setLus] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const loading = lus !== key && !erreur;
  // Seule la dernière lecture demandée s'affiche : une réponse tardive n'écrase pas une plus récente.
  const derniere = useRef(0);
  const lueA = useRef(0);
  // Les équipes déjà lues en entier : avant cela, relire une seule équipe laisserait les autres absentes.
  const entiere = useRef<string | null>(null);

  const reload = useCallback(async (demandee?: string) => {
    const equipe = entiere.current === key ? demandee : undefined;
    const n = ++derniere.current;
    try {
      const frais = await (equipe ? listTaches(equipe) : charger(key));
      if (n !== derniere.current) return;
      // Dans l'ordre des équipes, comme une lecture complète.
      setItems((avant) => (equipe ? key.split(",").flatMap((e) => (e === equipe ? frais : avant.filter((x) => x.tache.equipe === e))) : frais));
      if (!equipe) { setLus(key); entiere.current = key; lueA.current = Date.now(); }
      setErreur(false);
    } catch {
      if (n === derniere.current) setErreur(true);
    }
  }, [key]);

  useEffect(() => {
    const lecture = derniere;
     
    void reload();
    const auPremierPlan = () => {
      if (key && document.visibilityState === "visible" && Date.now() - lueA.current > RELIRE_APRES_MS) void reload();
    };
    document.addEventListener("visibilitychange", auPremierPlan);
    return () => {
      lecture.current++; // la réponse d'une page quittée, ou d'autres équipes, ne compte plus
      document.removeEventListener("visibilitychange", auPremierPlan);
    };
  }, [key, reload]);

  return { items, loading, erreur, reload };
}

"use client";

// Changer l'état d'une tâche, au rond d'une ligne ou au choix de la fiche : le même geste partout (Tâches, page d'une
// équipe, fiche, évènement). Un refus ou une coupure se dit ; l'équipe suivante est prévenue dès que l'état est écrit,
// même si la relecture échoue ; un second toucher pendant l'envoi ne compte pas.

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { choisirEtat, cyclerEtat, EtatChange } from "@/lib/firebase/taches";
import { useProfile } from "@/lib/firebase/users";
import type { Ligne } from "@/lib/taches/echeances";
import { prevenirFait } from "@/lib/taches/prevenir";
import type { EtatFois } from "@/types/tache";
import { texteRetour } from "./retour";

export function useChangerEtat(reload: (equipe?: string) => Promise<void>, parNom: string) {
  const { t } = useTranslation();
  const { user } = useProfile();
  const [retour, setRetour] = useState("");
  const enCours = useRef(new Set<string>());

  /** `vers` absent : l'état suivant du cycle (À faire → En cours → Terminé → À faire). */
  async function changer(l: Ligne, vers?: EtatFois | null) {
    const { equipe, id } = l.tache;
    const cle = `${equipe}/${id}/${l.date}`;
    if (!user || enCours.current.has(cle)) return;
    enCours.current.add(cle);
    setRetour("");
    try {
      const par = { uid: user.uid, nom: parNom };
      const etat = vers === undefined
        ? await cyclerEtat(equipe, id, l.date, l.fois, par)
        : await choisirEtat(equipe, id, l.date, l.fois, vers, par);
      // On ne prévient qu'à « Terminé ».
      const prevenue = etat === "terminee" && l.tache.prevenir ? prevenirFait(equipe, id, l.date) : null;
      await reload(equipe);
      if (prevenue) setRetour(texteRetour(t, await prevenue, l.tache));
    } catch (e) {
      setRetour(t(e instanceof EtatChange ? "taches.changee" : "taches.erreur"));
      if (e instanceof EtatChange) await reload(equipe);
    } finally {
      enCours.current.delete(cle);
    }
  }

  return { changer, retour, setRetour };
}

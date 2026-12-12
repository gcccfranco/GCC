"use client";

// « L'équipe de ce service » d'une setlist : celle du planning, ou l'équipe choisie dans la setlist (PS12). Sortie de
// `ApercuSetlist` (lot AY, E3) pour servir aussi sur la page d'une setlist au téléphone.

import { useEffect, useMemo, useState } from "react";
import type { FSSetlist } from "@/types/setList";
import { loadPlanningData, type PlanningData } from "@/lib/planning/names";
import type { UserProfile } from "@/types/user";
import { equipeDuService } from "@/lib/setlist/equipeDuService";
import { equipeDeLaSetlist } from "@/lib/setlist/partage";
import { listProfiles } from "@/lib/firebase/users";
import { CarteEquipe } from "@/components/setlists/CarteEquipe";

/** L'équipe affichée d'une setlist, et d'où elle vient. */
export function useEquipeDeSetlist(setlist: FSSetlist, planning: PlanningData | null) {
  const duPlanning = useMemo(() => (planning ? equipeDuService(planning, setlist) : []), [planning, setlist]);
  // Les profils ne sont lus que si la setlist a une équipe choisie ; les `editeurs` d'une fête sont les ayants droit
  // écrits par le serveur, pas une équipe choisie.
  const aUneEquipe = !setlist.fete && !!setlist.editeurs?.length;
  const [profils, setProfils] = useState<UserProfile[]>([]);
  useEffect(() => {
    if (!aUneEquipe) return;
    let vivant = true;
    listProfiles().then((p) => vivant && setProfils(p)).catch(() => {});
    return () => { vivant = false; };
  }, [aUneEquipe]);
  const equipe = useMemo(
    () => (aUneEquipe ? equipeDeLaSetlist(duPlanning, setlist, profils) : duPlanning),
    [aUneEquipe, duPlanning, setlist, profils],
  );
  return { equipe, aUneEquipe, avecPlanning: duPlanning.length > 0 };
}

/** La carte de l'équipe, rien si l'équipe est vide. */
export function CarteEquipeDeSetlist({ equipe, aUneEquipe, avecPlanning, monNom }: ReturnType<typeof useEquipeDeSetlist> & { monNom: string }) {
  if (equipe.length === 0) return null;
  return aUneEquipe
    ? avecPlanning
      ? <CarteEquipe equipe={equipe} monNom={monNom} sousTitre="setlists.equipe.planningEtChoisie" />
      : <CarteEquipe equipe={equipe} monNom={monNom} titre="setlists.equipe.titre" sousTitre="setlists.equipe.choisie" />
    : <CarteEquipe equipe={equipe} monNom={monNom} />;
}

/** La carte, d'un tenant, le planning lu ici (page d'une setlist au téléphone, lot AY, E3). */
export function EquipeDeSetlist({ setlist, monNom }: { setlist: FSSetlist; monNom: string }) {
  const [planning, setPlanning] = useState<PlanningData | null>(null);
  useEffect(() => {
    let vivant = true;
    loadPlanningData().then((d) => vivant && setPlanning(d), () => {});
    return () => { vivant = false; };
  }, []);
  return <CarteEquipeDeSetlist {...useEquipeDeSetlist(setlist, planning)} monNom={monNom} />;
}

"use client";

// « L'équipe de ce service » d'une setlist : celle du planning, ou l'équipe choisie dans la setlist (PS12). Sortie de
// `ApercuSetlist` (lot AY, E3) pour servir aussi sur la page d'une setlist au téléphone.

import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Bandeau } from "@/components/layout/Bandeau";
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
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    if (!aUneEquipe) return;
    let vivant = true;
    listProfiles().then((p) => vivant && setProfils(p)).catch(() => vivant && setEchec(true));
    return () => { vivant = false; };
  }, [aUneEquipe, essai]);
  const relire = () => { setEchec(false); setEssai((n) => n + 1); };
  const equipe = useMemo(
    () => (aUneEquipe ? equipeDeLaSetlist(duPlanning, setlist, profils) : duPlanning),
    [aUneEquipe, duPlanning, setlist, profils],
  );
  return { duPlanning, equipe, aUneEquipe, avecPlanning: duPlanning.length > 0, echec: aUneEquipe && echec, relire };
}

/** La carte de l'équipe, rien si l'équipe est vide. */
export function CarteEquipeDeSetlist({ duPlanning, equipe, aUneEquipe, avecPlanning, echec, relire, monNom }: ReturnType<typeof useEquipeDeSetlist> & { monNom: string }) {
  const { t } = useTranslation();
  // Les personnes choisies manqueraient à la carte sans que rien le dise.
  if (echec) return (
    <div className="space-y-3">
    {avecPlanning && <CarteEquipe equipe={duPlanning} monNom={monNom} />}
    <Bandeau ton="info" role="alert">
      <p>{t("setlists.equipe.illisible")}</p>
      <button type="button" onClick={relire} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{t("common.retry")}</button>
    </Bandeau>
    </div>
  );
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

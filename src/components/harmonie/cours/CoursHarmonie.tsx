"use client";

// Cours d'Harmonie (docs/spec-cours-harmonie.md), lot U4 bis, B3 (Q6) : la liste du cours dans
// le layout de `/harmonie/cours` (`DeuxVolets`), la leçon en page. En grand : le sommaire du
// cours à gauche, la leçon à droite ; sans leçon choisie, le chapitre où l'on en est (Q3).
// Accès : celui d'Harmonie, vérifié une fois ici.

import { useMemo, useState } from "react";
import { DeuxVolets } from "@/components/layout/DeuxVolets";
import { ChapitreHarmonie } from "@/components/harmonie/cours/ChapitreHarmonie";
import { ContexteCours, SommaireCours, chapitreEnCours } from "@/components/harmonie/cours/SommaireCours";
import { useDeuxVolets } from "@/hooks/useDeuxVolets";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { useCoursIndex, useCoursProgres } from "@/lib/harmonie/useCours";
import { cn } from "@/lib/utils";
import { EchecLecture } from "@/components/layout/EchecLecture";
import { ImpasseHarmonie } from "@/components/harmonie/ImpasseHarmonie";
import { useCheminSansPrefixe, usePrefixeMusiciens } from "@/lib/musiciens/prefixe";

/** Le chapitre de l'adresse (`/harmonie/cours/les-cadences`), ou rien sur la liste. */
function chapitreDeLAdresse(chemin: string): string | undefined {
  const m = chemin.match(/^\/harmonie\/cours\/([^/]+)/);
  return m ? decodeURIComponent(m[1]) : undefined;
}

export function CoursHarmonie({ children }: { children: React.ReactNode }) {
  const prefixe = usePrefixeMusiciens();
  const acces = useAccesHarmonie();
  const deuxVolets = useDeuxVolets();
  const chemin = useCheminSansPrefixe() ?? "/harmonie/cours";
  const { chapitres, chargement, echec, relire } = useCoursIndex();
  const { fini, chargement: progresEnCours, marquer } = useCoursProgres();
  const valeur = useMemo(() => ({ chapitres, fini, marquer }), [chapitres, fini, marquer]);

  // Le chapitre de départ se fige à l'arrivée sur la liste : « J'ai fini » ne remplace pas la leçon qu'on lit.
  const [depart, setDepart] = useState<{ chemin: string; id: string } | null>(null);
  const pret = !(acces.chargement || chargement || progresEnCours);
  const calcule = pret ? chapitreEnCours(chapitres, fini) : undefined;
  if (calcule && depart?.chemin !== chemin) setDepart({ chemin, id: calcule.id });

  if (!pret) return null;
  if (!acces.peut) {
    return <ImpasseHarmonie acces={acces} />;
  }
  if (echec) {
    return <EchecLecture reessayer={relire} className="justify-center px-[var(--marge-page)] py-16" />;
  }

  const enCours = chapitres.find((c) => c.id === depart?.id) ?? calcule;
  const ouvert = chapitreDeLAdresse(chemin) ?? (deuxVolets ? enCours?.id : undefined);

  return (
    <ContexteCours.Provider value={valeur}>
      <DeuxVolets
        fond="blanc"
        racine={`${prefixe}/harmonie/cours`}
        liste={
          <div className={cn(deuxVolets ? "px-5 pt-4 pb-10" : "mx-auto max-w-2xl px-[var(--marge-page)] pb-10 md:max-w-none")}>
            <SommaireCours ouvert={ouvert} />
          </div>
        }
        premier={enCours ? <ChapitreHarmonie id={enCours.id} /> : null}
      >
        {children}
      </DeuxVolets>
    </ContexteCours.Provider>
  );
}

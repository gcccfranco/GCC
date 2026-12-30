"use client";

// Cours d'Harmonie, tranche C1 (docs/spec-cours-harmonie.md) : un chapitre, avec son
// sommaire. Le texte est celui du cours de Timothée, en français ; en interface 中文, une
// ligne le dit (C3 traduira, chapitre par chapitre).
//
// Lot U4 bis, B3 (Q6) : en grand, la leçon à droite de la liste du cours, qui porte le
// sommaire de ses parties (pas de second sommaire ici, pas de « Retour ») ; tablette debout :
// « Sommaire » ouvre la liste du cours par-dessus la leçon ; téléphone : comme avant.

import { useState } from "react";
import { Check, List } from "lucide-react";
import { Retour } from "@/components/layout/EnTetePage";
import { useTranslation } from "react-i18next";
import { Group, GroupRow } from "@/components/ui/group";
import { Button } from "@/components/ui/button";
import { AvisLangue } from "@/components/harmonie/AvisLangue";
import { LecteurCours } from "@/components/harmonie/cours/LecteurCours";
import { SCHEMAS_DU_COURS } from "@/components/harmonie/cours/schemas";
import { PanneauSommaire, useCoursCharge } from "@/components/harmonie/cours/SommaireCours";
import { useDeuxVolets } from "@/hooks/useDeuxVolets";
import { leconsDansLOrdre, useChapitre } from "@/lib/harmonie/useCours";
import { cn } from "@/lib/utils";
import { usePrefixeMusiciens } from "@/lib/musiciens/prefixe";

export function ChapitreHarmonie({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const prefixe = usePrefixeMusiciens();
  const deuxVolets = useDeuxVolets();
  const { chapitre, chargement } = useChapitre(id);
  const { chapitres, fini, marquer } = useCoursCharge();
  const [sommaire, setSommaire] = useState(false);

  const Titre = deuxVolets ? "h2" : "h1";
  if (chargement) return null;
  if (!chapitre) {
    return <p className="mx-auto max-w-2xl px-4 py-10 text-center text-muted-foreground">{t("harmonie.cours.introuvable")}</p>;
  }

  return (
    <div
      className={cn("space-y-6 pb-10", deuxVolets ? "max-w-[860px]" : "max-w-2xl px-[var(--marge-page)] pt-3 md:max-w-3xl")}
      data-chapitre={chapitre.id}
    >
      {!deuxVolets && (
        <div className="space-y-4">
          <Retour href={`${prefixe}/harmonie/cours`}>{t("harmonie.cours.retour")}</Retour>
          {/* Tablette debout : la liste du cours par-dessus la leçon (planche `harmonie-cours-tablette`). */}
          <div className="hidden md:block">
            <button
              type="button"
              onClick={() => setSommaire(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-4 text-base font-semibold text-background"
            >
              <List className="h-4 w-4" aria-hidden />
              {t("harmonie.cours.sommaire")}
            </button>
          </div>
          {sommaire && <PanneauSommaire ouvert={chapitre.id} fermer={() => setSommaire(false)} />}
        </div>
      )}

      <header>
        {/* En grand, sous l'en-tête « Harmonie » : un h2 de 24 px (agencement v18, R3) ; seule, le h1. */}
        <Titre className={deuxVolets ? "text-xl font-bold leading-tight" : "text-xl font-bold leading-tight lg:text-2xl"}>
          {chapitre.numero !== null && `${chapitre.numero}. `}
          <span lang="fr">{chapitre.titre}</span>
        </Titre>
        {chapitre.niveau !== null && (
          <p className="mt-1 text-sm text-muted-foreground">{t(`harmonie.cours.niveau${chapitre.niveau}`)}</p>
        )}
        {i18n.language.startsWith("zh") && <div className="mt-2"><AvisLangue /></div>}
      </header>

      {/* Téléphone : le sommaire de la leçon en tête ; en grand et sur tablette, il est dans la liste du cours. */}
      {!deuxVolets && chapitre.contenu.length > 1 && (
        <div className="bloc-info rounded-2xl px-4 pt-3 pb-1 md:hidden">
          <p className="text-sm font-semibold text-muted-foreground">{t("harmonie.cours.sommaire")}</p>
          <nav aria-label={t("harmonie.cours.sommaire")}>
            <ol className="divide-y divide-border text-base">
              {chapitre.contenu.map((s, i) => (
                <li key={i}>
                  <a href={`#partie-${i}`} className="flex items-center justify-between gap-3 py-2.5 active:text-muted-foreground">
                    <span lang="fr">{s.titre}</span>
                    <span aria-hidden className="text-muted-foreground/60">↓</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      )}

      <LecteurCours blocs={chapitre.intro} schemas={SCHEMAS_DU_COURS} />

      {chapitre.contenu.map((s, i) => (
        <section key={i} id={`partie-${i}`} className="scroll-mt-[calc(var(--nav-h)+4rem)] space-y-3" data-sous-partie>
          <h2 className="text-lg font-bold leading-snug" lang="fr">{s.titre}</h2>
          <LecteurCours blocs={s.blocs} schemas={SCHEMAS_DU_COURS} />
        </section>
      ))}

      {/* « J'ai fini » (C2) : sous les exercices ; le mode d'emploi et les annexes se lisent sans coche. */}
      {chapitre.niveau !== null && (
        <JaiFini
          date={fini[chapitre.id]}
          marquer={(fait) => marquer(chapitre.id, fait)}
          prochain={leconsDansLOrdre(chapitres).find((c) => c.id !== chapitre.id && !fini[c.id])}
        />
      )}
    </div>
  );
}

function JaiFini({ date, marquer, prochain }: {
  date?: string;
  marquer: (fait: boolean) => Promise<boolean>;
  prochain?: { id: string; numero: number | null; titre: string };
}) {
  const { t, i18n } = useTranslation();
  const prefixe = usePrefixeMusiciens();
  const [echec, setEchec] = useState(false);
  const cocher = async (fait: boolean) => { setEchec(false); setEchec(!(await marquer(fait))); };
  const jour = date && new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short" }).format(new Date(date));
  return (
    <div className="space-y-3 border-t border-border pt-5" data-j-ai-fini>
      {date ? (
        <p className="flex flex-wrap items-center gap-x-2 text-base">
          <Check className="h-4 w-4 text-[var(--sec-verse)]" aria-hidden />
          <span>{t("harmonie.cours.finiLe", { date: jour })}</span>
          <span className="text-muted-foreground" aria-hidden>·</span>
          <button type="button" onClick={() => void cocher(false)} className="text-muted-foreground underline underline-offset-4">
            {t("harmonie.cours.annuler")}
          </button>
        </p>
      ) : (
        <Button className="w-full" onClick={() => void cocher(true)}>{t("harmonie.cours.jaiFini")}</Button>
      )}
      {echec && <p role="alert" className="text-sm text-destructive">{t("harmonie.nonEnregistre")}</p>}
      {date && prochain && (
        <Group>
          <GroupRow href={`${prefixe}/harmonie/cours/${prochain.id}`} chevron>
            <span className="block text-sm text-muted-foreground">{t("harmonie.cours.prochain")}</span>
            <span className="block truncate font-medium">{prochain.numero}. {prochain.titre}</span>
          </GroupRow>
        </Group>
      )}
    </div>
  );
}

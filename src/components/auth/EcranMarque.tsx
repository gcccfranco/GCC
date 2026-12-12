"use client";

// Connexion et inscription (lot U4 bis, B5, docs/spec-pages-en-grand.md, Q13 ; planches `connexion-*`,
// `inscription-*`) : écran partagé dès la tablette paysage — la marque à gauche, le formulaire à
// droite — ; ailleurs, la marque en haut. Le panneau de marque dit « Réservé aux membres de
// l'église » ; l'inscription y montre ses trois étapes.

import Image from "next/image";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { NAVIGATION_2 } from "@/lib/navigation2";
import { useSetLanguage } from "@/lib/I18nProvider";

type Etape = { libelle: string; etat: "fait" | "courant" | "avenir" };

function Etapes({ etapes, onEtape }: { etapes: Etape[]; onEtape?: (i: number) => void }) {
  return (
    // En grand, l'une sous l'autre ; ailleurs, sur une ligne reliée par des traits.
    <ol className="mt-5 flex flex-wrap items-center justify-center gap-2 lg:mt-10 lg:flex-col lg:items-start lg:gap-4">
      {etapes.map((e, i) => {
        const pastille = (
          <>
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                e.etat === "fait" ? "bg-foreground text-background" : "border-2 border-foreground text-foreground",
                e.etat === "avenir" && "border-muted-foreground/50 text-muted-foreground",
              )}
            >
              {e.etat === "fait" ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn("text-base font-semibold", e.etat === "avenir" ? "text-muted-foreground" : "text-foreground")}>
              {e.libelle}
            </span>
          </>
        );
        return (
          <li
            key={e.libelle}
            data-testid="etape"
            aria-current={e.etat === "courant" ? "step" : undefined}
            className="flex items-center gap-2"
          >
            {i > 0 && <span aria-hidden className="h-0.5 w-5 bg-foreground/70 sm:w-10 lg:hidden" />}
            {e.etat === "fait" && onEtape ? (
              // On ne revient qu'en arrière : les étapes suivantes restent à valider.
              <button type="button" onClick={() => onEtape(i)} className="flex cursor-pointer items-center gap-2">
                {pastille}
              </button>
            ) : (
              <span className="flex items-center gap-2">{pastille}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function EcranMarque({
  etapes,
  onEtape,
  large,
  children,
}: {
  etapes?: Etape[];
  /** Formulaire large (inscription : la grille des services). */
  large?: boolean;
  onEtape?: (i: number) => void;
  children: React.ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const setLanguage = useSetLanguage();
  const [gcc, ...reste] = t("login.title").split(" ");
  const zh = i18n.language === "zh-CN";

  return (
    <div className="relative min-h-screen bg-background lg:grid lg:grid-cols-2">
      {NAVIGATION_2 && (
        // Navigation 2.0 (§ 2.5) : la porte d'entrée porte la langue, qui venait de la barre du haut retirée.
        <div role="group" aria-label={t("moi.language")} className="absolute right-[max(16px,env(safe-area-inset-right))] top-[calc(12px+var(--sat))] z-10 flex gap-0.5 rounded-full bg-secondary p-[3px]">
          {([["fr", "FR"], ["zh-CN", "中文"]] as const).map(([code, nom]) => (
            <button
              key={code}
              type="button"
              lang={code === "fr" ? "fr" : "zh-CN"}
              aria-pressed={(code === "zh-CN") === zh}
              onClick={() => setLanguage(code)}
              className={cn(
                "relative h-[34px] min-w-11 cursor-pointer rounded-full px-3 text-sm font-semibold transition-colors after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']",
                (code === "zh-CN") === zh ? "bg-pose text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {nom}
            </button>
          ))}
        </div>
      )}
      <div
        data-testid="panneau-marque"
        className="panneau-marque flex flex-col items-center justify-center px-4 py-6 text-center sm:py-12 lg:sticky lg:top-0 lg:h-screen"
      >
        <div className="relative h-20 w-20 sm:h-28 sm:w-28 lg:h-36 lg:w-36">
          <Image src="/logo.png" alt="" fill sizes="144px" className="object-contain" priority />
        </div>
        {NAVIGATION_2 ? (
          // Le nom de l'église (décision déléguée du 12/12 : « Grace Church », 恩典堂, capitales initiales).
          <p className="mt-4 text-2xl font-bold leading-tight tracking-tight text-foreground lg:mt-6 lg:text-[40px]">
            Grace Church <span lang="zh-CN" className="text-brand">恩典堂</span>
          </p>
        ) : (
          <p className="mt-4 text-2xl font-bold leading-tight tracking-tight text-foreground lg:mt-6 lg:text-[40px]">
            {gcc} <span className="text-brand">{reste.join(" ")}</span>
          </p>
        )}
        <p className="mt-1 text-base text-muted-foreground lg:text-lg">{t("login.reserve")}</p>
        {etapes && <Etapes etapes={etapes} onEtape={onEtape} />}
      </div>
      <div className="flex justify-center px-4 py-8 sm:py-10 lg:items-center lg:px-10">
        <div data-testid="formulaire-connexion" className={cn("w-full", large ? "max-w-[620px]" : "max-w-[380px] lg:max-w-[420px]")}>{children}</div>
      </div>
    </div>
  );
}

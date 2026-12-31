"use client";

import { useEffect, useState } from "react";
import { useMonte } from "@/hooks/useMonte";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BACK_OFFICE } from "@/lib/backOffice";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/firebase/auth";
import { useProfile } from "@/lib/firebase/users";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { useScrollDirection } from "@/hooks/useScrollDirection";
import { useReancrageFixes } from "@/hooks/useReancrageFixes";
import { entreesBarre, espaceAffiche, estEntreeActive, ongletsBackOffice, ongletsMusiciens, ONGLET_APP } from "@/lib/navigation";
import { useDernierePage, useFormeAffichee } from "@/components/layout/SelecteurEspace";
import { hrefOnglet, NAVIGATION_2, sansBarreOnglets } from "@/lib/navigation2";

/**
 * Barre d'onglets fixée en bas d'écran, sur téléphone et tablette en portrait ;
 * masquée (via `.hide-on-desktop`) sur un poste desktop (souris + grand écran)
 * et sur la tablette en paysage, qui ont la barre latérale (lot U4). Masquée en
 * plein écran (vue partition / pupitre) pour ne jamais recouvrir une
 * partition ; le mode louange (z-9999) passe par-dessus de toute façon.
 * Au Back-Office (piste A, BO2), un responsable a la sienne : cinq onglets fixes, À faire ·
 * Calendrier · Planning · Équipes · App (ceux qu'il a le droit de voir) ; Messages est une icône
 * de l'en-tête. Celle de l'App ne change pas. Chez les musiciens (EM-2) : leurs entrées puis App.
 */
export function MobileTabBar() {
  const { t } = useTranslation();
  const pathname = usePathname() || "";
  const { user, loading, probablementConnecte } = useAuth();
  // Lot CH (C1, C2) : la marque « était connecté » fait dessiner la barre du membre pendant l'attente.
  const attente = loading && probablementConnecte;
  // C6 : pendant l'attente du profil, les onglets du Back-Office que la dernière visite avait donnés.
  const forme = useFormeAffichee();
  const { loading: profilEnCours } = useProfile();
  const { chargement: accesEnCours } = useAccesHarmonie();
  const espace = espaceAffiche(pathname, { musicien: forme.musiciens.length > 0 });
  const auBackOffice = BACK_OFFICE && espace === "back-office";
  const chezLesMusiciens = espace === "musiciens";
  const permises = auBackOffice ? forme.entrees : [];
  const app = useDernierePage("app");
  const mounted = useMonte();
  const [fullscreen, setFullscreen] = useState(false);
  // Comme la navbar du haut : masquée au scroll vers le bas, réaffichée dès
  // qu'on remonte — plus d'espace de lecture pendant la navigation.
  // Navigation 2.0 (BUG-11, § 2.4) : la barre ne se cache plus au défilement.
  const scrollVisible = useScrollDirection() || NAVIGATION_2;
  // App installée : ré-ancre la barre si iOS la laisse décalée après clavier, rotation ou verrouillage.
  useReancrageFixes();

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  if (!mounted || (loading && !attente) || fullscreen) return null;
  if (NAVIGATION_2 && sansBarreOnglets(pathname)) return null;
  // Au Back-Office, on attend le profil : jamais une barre qui change sous le doigt (sauf la forme retenue, C6).
  if (auBackOffice && profilEnCours && !forme.retenue) return null;
  // Chez les musiciens, on attend aussi la lecture du planning (qui dit l'instrument), sauf forme retenue.
  if (chezLesMusiciens && (profilEnCours || accesEnCours) && !forme.retenue) return null;
  // Mêmes entrées que la barre latérale (lot U4) ; back-office coupé (lot 18) :
  // la section Évènements n'est pas en ligne.
  const tabs = chezLesMusiciens
    ? ongletsMusiciens(forme.musiciens, app)
    : permises.length > 0
    ? ongletsBackOffice(permises, app)
    : entreesBarre("app", { connecte: !!user || attente, backOffice: BACK_OFFICE });
  // Une seule destination (visiteur : « Chants ») : pas de barre, ni sa cale de 110 px (C8, audit 24/10/2026).
  if (tabs.length <= 1) return null;

  return (
    <>
      {/* Cale en flux : le contenu ne finit pas caché derrière la barre */}
      <div aria-hidden className="hide-on-desktop h-[calc(78px+var(--tabbar-bottom))] print:hidden" />
      <nav
        data-testid="barre-du-bas"
        aria-label={t("common.aria.navigationPrincipale")}
        // 5C1 : la barre flotte, en verre ; l'onglet courant est une pastille d'encre.
        className={`barre-onglets hide-on-desktop print:hidden fixed inset-x-2 bottom-[var(--tabbar-bottom)] z-40 rounded-[32px] material-bar transition-transform duration-300 min-[360px]:inset-x-3.5 sm:left-1/2 sm:right-auto sm:w-[560px] sm:max-w-[calc(100%-28px)] sm:-translate-x-1/2 ${
          scrollVisible ? "translate-y-0" : "translate-y-[calc(100%+28px+var(--sab))]"
        }`}
      >
        <div className="flex h-16 gap-0.5 p-1.5">
          {tabs.map((entree) => {
            const { href, cle, Icone, cleCourte } = entree;
            const active = estEntreeActive(entree, pathname);
            return (
              <Link
                key={href}
                href={NAVIGATION_2 && !auBackOffice && !chezLesMusiciens ? hrefOnglet(href) : href}
                aria-current={active ? "page" : undefined}
                aria-label={entree.cle === ONGLET_APP.cle ? t("backOffice.barre.appAria") : t(cle)}
                // `flex-auto` : un libellé long (« Évènements ») prend la place qu'il lui faut, même à 320 px.
                className={`flex flex-auto flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-[26px] px-1.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[.97] ${
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                <Icone className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.9} aria-hidden />
                {t(cleCourte ?? cle)}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

"use client";

import { NAVIGATION_2 } from "@/lib/navigation2";
import { SegmentsLouange } from "@/components/navigation2/Segments";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { EnTetePage } from "@/components/layout/EnTetePage";
import { BoutonStatistiques } from "@/components/songs/BoutonStatistiques";
import { SongProposalDrawer } from "@/components/songs/SongProposalDrawer";
import { useDeuxVolets } from "@/hooks/useDeuxVolets";
import { useSongsIndex } from "@/hooks/useSongsIndex";
import type { Theme } from "@/types/song";
import { SongListClient } from "./SongListClient";

/** Chants en un ou deux volets (lot U5, docs/spec-deux-volets.md, Q1, Q15, Q16).
 *  La disposition est décidée par le CSS (`.chants-volets`, globals.css), pour que la page
 *  arrive du serveur déjà à sa place : un volet = la liste sur /songs, la page du chant
 *  ailleurs ; deux volets = la liste à gauche, à droite « Choisis un chant » ou le chant.
 *  En un volet, la liste n'est montée que sur /songs, comme avant (elle se remonte au
 *  retour et rend sa position) ; en deux volets, elle reste montée d'un chant à l'autre.
 *  Agencement v18 (A5, R1 à R3, R10 de docs/spec-agencement-v18.md) : l'en-tête « Chants » est
 *  au-dessus de la liste, partout où elle paraît ; en deux volets, au-dessus des deux (il reste
 *  sur la page d'un chant, pour que la liste ne bouge pas d'un chant à l'autre), et la liste est
 *  une carte en relief à la marge de la zone (`.chants-volets`, globals.css). */
export function ChantsVolets({ themes, nombre, children }: { themes: Theme[]; nombre: number; children: React.ReactNode }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const surListe = /^\/songs\/?$/.test(pathname);
  const surStatistiques = /^\/songs\/statistiques\/?$/.test(pathname);
  const actif = surListe ? null : decodeURIComponent(pathname.replace(/^\/songs\//, "").replace(/\/$/, ""));
  const deuxVolets = useDeuxVolets();
  // Lu seulement quand la liste est montée (sur /songs, ou en deux volets).
  const { songs, erreur, reessayer } = useSongsIndex(!surStatistiques && (surListe || deuxVolets));

  // La page Statistiques (ST3) a toute la largeur : ni en-tête Chants ni liste.
  if (surStatistiques) return <>{children}</>;

  return (
    // B13 (CI-17) : dès 768 px en un volet, l'index A–Z est dans la carte (`--index-hors` à 0, comme en sombre et en deux
    // volets) et « Proposer un chant » finit au bord de la carte ; classes ici car globals.css est pris par d'autres lots.
    <div className="chants-volets md:[--index-hors:0px] md:[&>.chants-entete]:!pr-0" data-sur-liste={surListe ? "" : undefined}>
      {/* Affiché par le CSS là où la liste l'est : dès le rendu du serveur, à sa place. */}
      <div className="chants-entete">
        <EnTetePage
          fond="blanc"
          // Navigation 2.0 (§ 3.1) : l'onglet Louange, segment Chants ; le nombre de chants reste en sous-titre.
          titre={NAVIGATION_2 ? t("common.header.louange") : t("common.header.songs")}
          sousTitre={t("songs.list.sousTitre", { count: nombre })}
          compte
          segments={NAVIGATION_2 ? <SegmentsLouange /> : undefined}
          outils={<span className="max-md:hidden"><BoutonStatistiques /></span>}
          action={<SongProposalDrawer enTete />}
        />
      </div>
      <div data-volet-liste className="chants-liste">
        {(surListe || deuxVolets) && (
          // Le fondu de page, à chaque montage de la liste (retour à la liste en un volet).
          <div className="chants-liste-fond page-fade relative min-h-screen">
            <div className="chants-liste-corps relative px-[var(--marge-page)] pb-6">
              <SongListClient songs={songs ?? []} themes={themes} actif={actif} erreur={erreur} onReessayer={reessayer} />
            </div>
          </div>
        )}
      </div>
      {/* Le fondu de page à chaque chant : PageTransition ne remonte plus Chants entier. */}
      <div key={pathname} data-volet-chant className="chants-chant page-fade">
        {children}
      </div>
    </div>
  );
}

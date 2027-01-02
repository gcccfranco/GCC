"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import type { CSSProperties } from "react";
import { useEchelleFeuille } from "./FeuilleDeRoute";
import { IndiceRappel } from "./IndiceRappel";
import type { PerfPage } from "@/lib/performance/columns";
import { NEXT_PILL_RESERVE } from "@/lib/performance/pagination";
import type { PartitionLayout } from "@/lib/partitionLayoutPref";
import type { SectionOccurrence } from "@/lib/setlist/sectionSteps";

/** En deux colonnes, rien ne sort dans la marge de la page (bande de Scène, repères de Partition). */
export const MARGES_COLONNE = { "--marge-bande": "0px", "--marge-bande-g": "0px", "--marge-bande-d": "0px", "--marge-rep": "0px" } as CSSProperties;

/** Page de texte (sections, hors scan 简谱) : rappel de structure, en-tête hors
 *  échelle, corps mis à l'échelle, aperçu de la page suivante. `rappelRef` et
 *  `scaledBodyRef` sont les refs de mesure lues par PerformanceMode ;
 *  `renderBlock` rend un bloc (BlockRenderer, fermé sur l'état du mode), ou les lignes `plage` d'une section coupée ;
 *  `rappelTrame` rend la rangée de rappel (RappelRangee). */
export function PageTexte({
  page,
  rappel,
  rappelRef,
  rappelTrame,
  affichageVu,
  currentPage,
  scaledBodyRef,
  renderBlock,
  pastille,
  sansIndice = false,
  reserveHaut = 0,
}: {
  page: PerfPage;
  rappel: SectionOccurrence[] | undefined;
  rappelRef: RefObject<HTMLDivElement | null>;
  rappelTrame: ReactNode;
  affichageVu: PartitionLayout;
  currentPage: number;
  scaledBodyRef: RefObject<HTMLDivElement | null>;
  renderBlock: (i: number, plage?: [number, number]) => ReactNode;
  /** Pastille « Ensuite » : rendue à la fin de la colonne `page.suivant`, dans le flux. */
  pastille?: ReactNode;
  /** Calques de la demi-page (FS-E) : pas d'indice du rappel (il appartient à la page lue). */
  sansIndice?: boolean;
  /** A7 : hauteur (px à l'échelle 1) laissée vide en haut d'une page 2 et suivantes, sous la barre du haut. */
  reserveHaut?: number;
}) {
  const multiCol = page.cols.length > 1;
  const coupure = page.suite?.coupure;
  // Téléphone couché : deux colonnes qui se suivent (attribut lu par la variante `scene-large` : cotes compactes).
  const enSuite = !!page.suite && multiCol;
  // Vue structure : le contenu des lignes grossit avec la place libre (`--fdr-echelle` sur la colonne).
  const lignesRef = useRef<HTMLDivElement>(null);
  useEchelleFeuille(lignesRef, !!page.etire, page.naturel, page);
  return (
    <>
    <div className={page.etire ? "flex h-full flex-col" : undefined} data-page-deux-colonnes={(page.twoColumns && !page.suite) || undefined}>
      {reserveHaut > 0 && <div aria-hidden data-reserve-barre className="shrink-0" style={{ height: reserveHaut }} />}
      {rappel && (
        <div ref={rappelRef} data-rappel className="relative mb-2">
          {rappelTrame}
          {!sansIndice && (affichageVu === "played" || affichageVu === "unique") && <IndiceRappel mode={affichageVu} page={currentPage} />}
        </div>
      )}
      {/* En-tête hors échelle, en pleine largeur : vue structure et
          première page d'un chant en deux colonnes. */}
      {page.header != null && !page.suite?.sansEntete && renderBlock(page.header)}
      {/* Réduction d'une page qui déborde : transform seul (jamais `zoom` —
          arrondis de mise en page non déterministes, cf. commentaire du
          conteneur). Largeur gardée à 100 % (R9) : le texte se pose à la
          largeur où la copie l'a mesuré, sinon ses vers se coupent ailleurs. */}
      <div
        ref={scaledBodyRef}
        data-colonnes-suite={enSuite || undefined}
        className={page.etire ? "flex min-h-0 flex-1 flex-col" : undefined}
        style={
          page.etire
            ? { paddingBottom: NEXT_PILL_RESERVE }
            : page.scale !== 1
            ? {
                transform: `scale(${page.scale})`,
                transformOrigin: "top left",
                // Téléphone couché : posée plus large, d'autant que la réduction la resserre, elle remplit l'écran.
                ...(enSuite ? { ...MARGES_COLONNE, width: `${100 / page.scale}%` } : null),
              }
            : enSuite ? MARGES_COLONNE : undefined
        }
      >
        {/* Deux colonnes : gouttière de 2rem, celle de la mesure en colonne. */}
        <div className={multiCol ? `flex items-start ${page.twoColumns ? "gap-x-8" : "gap-x-4"}` : page.etire ? "flex min-h-0 flex-1 flex-col" : undefined}>
          {page.cols.map((colIdxs, ci) => (
            <div key={ci} data-col-page ref={page.etire ? lignesRef : undefined} className={multiCol ? "flex-1 min-w-0" : page.etire ? "flex min-h-0 flex-1 flex-col" : undefined}>
              {colIdxs.map((i) => renderBlock(i, coupure?.bloc === i ? (ci === 0 ? [0, coupure.fin] : [coupure.debut, Infinity]) : undefined))}
              {/* A11 : page réduite (téléphone), la pastille garde 44 px à l'écran (demi-pixel contre les arrondis). */}
              {pastille && page.suivant === ci && (
                <div
                  className={!page.etire && page.scale < 1 ? "mt-4 flex [&>*]:min-h-[var(--cible-suivant)]" : "mt-4 flex"}
                  style={!page.etire && page.scale < 1 ? ({ "--cible-suivant": `${44.5 / page.scale}px` } as CSSProperties) : undefined}
                >
                  {pastille}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
    </>
  );
}

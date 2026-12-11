"use client";

import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { CurseurPage } from "@/components/performance/CurseurPage";
import { VERRE_ILOT } from "./Ilots";

/** Barre de points de l'app Musiciens (D1) : une pilule de verre centrée en bas, la rangée de points du mode louange
 *  dedans ; absente s'il n'y a qu'une page. `barreRef` : mesurée par le lecteur (la page réserve sa hauteur). */
export function BarrePoints({
  barreRef,
  visible,
  pageCount,
  currentPage,
  reperesChants,
  goToPage,
}: {
  barreRef: RefObject<HTMLDivElement | null>;
  visible: boolean;
  pageCount: number;
  currentPage: number;
  reperesChants: { page: number; titre: string; ajout?: boolean }[];
  goToPage: (p: number, pgCount: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      ref={barreRef}
      data-barre-bas
      data-barre-points
      className={`absolute bottom-0 left-0 right-0 flex justify-center ${visible ? "" : "pointer-events-none"}`}
      style={{ paddingBottom: "calc(0.5rem + var(--sab, 0px))", paddingLeft: "calc(0.75rem + var(--sal, 0px))", paddingRight: "calc(0.75rem + var(--sar, 0px))" }}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      {pageCount > 1 && (
        <div className={`pointer-events-auto w-[min(100%,calc(var(--pages)*24px+40px))] rounded-full px-1 ${VERRE_ILOT}`} style={{ "--pages": pageCount } as React.CSSProperties}>
          <CurseurPage
            total={pageCount}
            courante={currentPage}
            reperes={reperesChants}
            libelle={t("performance.pageSlider")}
            texteValeur={t("performance.pageSliderValue", { n: currentPage + 1, total: pageCount })}
            pageVignette={(n) => t("performance.pagePoint", { n })}
            onAller={(p) => goToPage(p, pageCount)}
          />
        </div>
      )}
    </div>
  );
}

"use client";

import { CloudOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Bandeau } from "@/components/layout/Bandeau";

/**
 * Bandeau affiché quand un planning n'a pas pu être rafraîchi en ligne : les
 * données affichées viennent du fallback compilé et peuvent être périmées.
 * `illisible` : la grille de l'app n'a pas répondu ; elle s'affiche incomplète et ne se modifie pas.
 */
export function StaleBanner({ show, illisible = false, onReessayer }: { show: boolean; illisible?: boolean; onReessayer?: () => void }) {
  const { t } = useTranslation();
  if (!show && !illisible) return null;
  return (
    <Bandeau ton="alerte" icone={<CloudOff className="h-3.5 w-3.5" aria-hidden />} testId="planning-stale">
      {t(illisible ? "planning.grilleIllisible" : "planning.staleData")}
      {onReessayer && (
        <>
          {" "}
          <button type="button" onClick={onReessayer} className="font-semibold underline underline-offset-2">
            {t("common.retry")}
          </button>
        </>
      )}
    </Bandeau>
  );
}

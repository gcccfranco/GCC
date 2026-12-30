"use client";

// Une lecture ratée (hors ligne, quota, refus) se dit, avec « Réessayer » : elle ne se présente jamais comme une liste vide.

import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export function EchecLecture({ reessayer, className }: { reessayer: () => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <p role="alert" className={cn("flex flex-wrap items-center gap-x-2 text-sm text-destructive", className)}>
      {t("common.lectureImpossible")}
      <button type="button" onClick={reessayer} className="min-h-11 font-semibold underline underline-offset-2">{t("common.retry")}</button>
    </p>
  );
}

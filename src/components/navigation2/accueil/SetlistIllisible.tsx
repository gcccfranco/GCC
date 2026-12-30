"use client"

import { useTranslation } from "react-i18next"

/** Sous une carte de l'Accueil : la setlist de ce service n'a pas pu être lue, « Réessayer ». */
export function SetlistIllisible({ onRelire }: { onRelire: () => void }) {
  const { t } = useTranslation()
  return (
    <p role="status" data-testid="setlist-illisible" className="mt-3 text-sm text-muted-foreground">
      {t("nav2.setlistIllisible")}{" "}
      <button type="button" onClick={onRelire} className="font-semibold text-foreground underline underline-offset-2">{t("common.retry")}</button>
    </p>
  )
}

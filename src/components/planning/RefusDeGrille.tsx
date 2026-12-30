"use client"

import { useTranslation } from "react-i18next"
import type { MotifDuRefus } from "@/lib/planning/grilleAffichage"

/** Une écriture de planning qui n'est pas passée, et pourquoi. */
export function RefusDeGrille({ motif }: { motif: MotifDuRefus }) {
  const { t } = useTranslation()
  return (
    <p role="alert" data-testid="refus-grille" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground">
      {t(`planning.grille.${motif}`)}{" "}
      <button onClick={() => window.location.reload()} className="font-semibold underline underline-offset-2">
        {t("planning.grille.recharger")}
      </button>
    </p>
  )
}

"use client"

// Une lecture refusée ou perdue se dit, avec « Réessayer » (audit, lot 2) : jamais « introuvable » ni « aucun ».
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"

export function LectureImpossible({ texte, reessayer }: { texte: string; reessayer: () => void }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-destructive">
      <span>{texte}</span>
      <Button type="button" variant="outline" className="text-foreground" onClick={reessayer}>{t("common.retry")}</Button>
    </div>
  )
}

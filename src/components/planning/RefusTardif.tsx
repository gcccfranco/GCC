"use client"

import { useSyncExternalStore } from "react"
import { useTranslation } from "react-i18next"
import { Bandeau } from "@/components/layout/Bandeau"
import { lireRefusTardif, oublierRefusTardif, suivreRefusTardif } from "@/lib/planning/refusTardif"

/** Un enregistrement du planning refusé alors que sa grille n'est plus à l'écran : dit par-dessus la page ouverte. */
export function RefusTardif() {
  const { t, i18n } = useTranslation()
  const refus = useSyncExternalStore(suivreRefusTardif, lireRefusTardif, () => null)
  if (!refus) return null
  const { grille } = refus
  return (
    <div className="fixed left-[calc(var(--barre-laterale)+1rem)] right-4 top-[calc(var(--nav-h)+10px)] z-40 mx-auto max-w-lg print:hidden">
      <Bandeau ton="alerte" role="alert" testId="refus-tardif" onFermer={oublierRefusTardif} className="[box-shadow:var(--shadow-flottant)]">
        <span className="font-semibold">{i18n.language === "zh-CN" ? t(`acces.responsabilite.${grille.key.replace(/^(edd|campus|fidelite).+/, "$1")}`, { defaultValue: grille.label }) : grille.label} · </span>
        {refus.texte ?? `${t("planning.gestes.pasToutEnregistre")} ${t(`planning.grille.${refus.motif}`)}`}
      </Bandeau>
    </div>
  )
}

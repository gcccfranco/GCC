"use client"

import { useTranslation } from "react-i18next"
import { Bandeau } from "@/components/layout/Bandeau"
import { nbEchecs, nomPublication } from "@/lib/planning/lectures"
import { fdFullL, getAnnee, getTri } from "@/lib/planning/utils"

/** « Voir dans le planning » a demandé une date que la page ne peut pas montrer : son trimestre n'est pas publié (ou n'a
 *  pas pu être lu). La page reste sur la période en cours et le dit, tant que la personne n'en choisit pas une autre. */
export function DateNonPubliee({ date, voulue, montree, cle }: {
  date: string | null
  /** La période demandée à la page, puis celle qu'elle affiche. */
  voulue: { annee: number; tri: string }
  montree: { annee: number; tri: string }
  /** Le planning, pour savoir si sa publication a été lue. */
  cle: string
}) {
  const { t, i18n } = useTranslation()
  const est = (p: { annee: number; tri: string }) => !!date && p.annee === getAnnee(date) && p.tri === getTri(date)
  if (!date || !est(voulue) || est(montree)) return null
  const illisible = nbEchecs(nomPublication(cle, getAnnee(date))) > 0
  return (
    <Bandeau ton="info" testId="date-non-publiee">
      {t(illisible ? "planning.annee.dateIllisible" : "planning.annee.dateNonPubliee", { date: fdFullL(date, i18n.language) })}
    </Bandeau>
  )
}

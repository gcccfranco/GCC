// Lot AY, BUG-10 (docs/spec-navigation-2.md, § 7) : le nom affiché d'un service, en un seul endroit pour les pages de
// la Navigation 2.0. « Culte Franco », « Prépa. Table » et « Petit déj » comme les onglets du planning (FR et 中文) ;
// les autres (groupes, Inter, EDD, Campus) par `nomDuService`. Les clés de données (catégories, colonnes du Sheet) ne
// changent pas ; les écrans d'aujourd'hui gardent leurs libellés (rendu éteint inchangé).

import { nomDuService } from "@/lib/planning/names"

type T = (cle: string, o?: { defaultValue: string }) => string

const CLE_ONGLET: Record<string, string> = {
  "Culte Franco": "planning.tabs.culte",
  "Prépa. Table": "planning.tabs.table",
  "Petit déj": "planning.tabs.petitDej",
}

export function libelleDuService(service: string, t: T): string {
  const cle = CLE_ONGLET[service]
  return cle ? t(cle, { defaultValue: service }) : nomDuService(service, t)
}

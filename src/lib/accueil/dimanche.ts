// Lot AY (docs/spec-navigation-2.md, § 8 E1, § 5) : « Ce dimanche » de l'Accueil, une ligne par planning (Table,
// Culte, Groupes ou Inter, EDD), mon rôle à droite, l'équipe en feuille. Pur, testé sans navigateur ; le mode
// dimanche (D1) relit les mêmes lignes.

import type { PlanningData } from "@/lib/planning/names"
import { serviceCategory } from "@/lib/planning/names"
import type { ServiceDuJour } from "@/lib/planning/accueil"
import { equipeDuService, type RoleEquipe } from "@/lib/setlist/equipeDuService"
import { PLANNING_COLORS } from "@/lib/serviceColors"
import type { CleHoraire } from "./horaires"

export type CleLigne = "table" | "culte" | "groupes" | "intergroupe" | "interfranco" | "edd"

export type LigneDimanche = {
  cle: CleLigne
  /** Clé de l'heure (`HORAIRES`) : Intergroupe et Interfranco ont celle des groupes. */
  horaire: CleHoraire
  couleur: string
  /** Page du planning (« Voir dans le planning »). */
  href: string
  /** Mes rôles dans ce planning ce jour-là (« Piano », « Présidence »…), vide si je n'y sers pas. */
  mesRoles: string[]
  /** L'équipe en feuille : un bloc par service (les trois groupes, les trois classes). `titre` : clé de libellé. */
  equipes: { titre: string; roles: RoleEquipe[] }[]
}

const rempli = (v?: string) => !!v?.trim() && v.trim() !== "—"

/** La ligne de « Ce dimanche » où compte un de mes services. */
function ligneDuService(service: string): CleLigne | null {
  if (service === "Prépa. Table" || service === "Petit déj") return "table"
  const c = serviceCategory(service)
  if (c === "Culte Francophone") return "culte"
  if (c === "Intergroupe") return "intergroupe"
  if (c === "Interfranco") return "interfranco"
  if (c?.startsWith("Groupe ")) return "groupes"
  if (service.startsWith("EDD ")) return "edd"
  return null
}

/** Les lignes du dimanche `date`. `mesServices` : mes services réunis (`reunirServices`), toutes dates. */
export function lignesDuDimanche(data: PlanningData, date: string, mesServices: ServiceDuJour[]): LigneDimanche[] {
  const roles = (cle: CleLigne) => [
    ...new Set(mesServices.filter((s) => s.date === date && ligneDuService(s.service) === cle).flatMap((s) => s.roles)),
  ]
  const ligne = (rows: string[][]) => rows.find((r) => r[0] === date)

  const table = ligne(data.dejeuner)?.[1]
  const petitDej = ligne(data.petitDej)?.[1]
  const inter: "interfranco" | "intergroupe" | null = ligne(data.interfranco)
    ? "interfranco"
    : ligne(data.intergroupe) ? "intergroupe" : null

  const lignes: LigneDimanche[] = [
    {
      cle: "table",
      horaire: "table",
      couleur: PLANNING_COLORS.table,
      href: "/planning/table",
      mesRoles: roles("table"),
      equipes: [{
        titre: "planning.tabs.table",
        roles: [
          ...(rempli(table) ? [["planning.tabs.table", table!.trim()] as RoleEquipe] : []),
          ...(rempli(petitDej) ? [["planning.tabs.petitDej", petitDej!.trim()] as RoleEquipe] : []),
        ],
      }],
    },
    {
      cle: "culte",
      horaire: "culte",
      couleur: PLANNING_COLORS.culte,
      href: "/planning/culte",
      mesRoles: roles("culte"),
      equipes: [{ titre: "planning.tabs.culte", roles: equipeDuService(data, { category: "Culte Francophone", date }) }],
    },
    inter
      ? {
          cle: inter,
          horaire: "groupes",
          couleur: PLANNING_COLORS[inter],
          href: `/planning/${inter}`,
          mesRoles: roles(inter),
          equipes: [{
            titre: `planning.tabs.${inter}`,
            roles: equipeDuService(data, { category: inter === "interfranco" ? "Interfranco" : "Intergroupe", date }),
          }],
        }
      : {
          cle: "groupes",
          horaire: "groupes",
          couleur: PLANNING_COLORS.paix,
          href: "/planning/groupes",
          mesRoles: roles("groupes"),
          equipes: (["paix", "fidelite", "bonte"] as const).map((g) => ({
            titre: `planning.groupes.${g}`,
            roles: equipeDuService(data, { category: { paix: "Groupe Paix", fidelite: "Groupe Fidélité", bonte: "Groupe Bonté" }[g], date }),
          })),
        },
    {
      cle: "edd",
      horaire: "edd",
      couleur: PLANNING_COLORS.edd,
      href: "/planning/edd",
      mesRoles: roles("edd"),
      equipes: ["中班", "大班", "高班"].map((classe) => ({ titre: classe, roles: equipeDuService(data, { category: classe, date }) })),
    },
  ]
  return lignes
}

/** Le dimanche que montre l'Accueil : aujourd'hui le dimanche jusqu'à 17:00 (fin de l'EDD), sinon le prochain
 *  (décision déléguée, 12/12 : le dimanche soir, « Ce dimanche » est celui qui vient). */
export function dimancheAffiche(d: Date): string {
  const j = new Date(d)
  const jour = j.getDay()
  const ecart = jour === 0 ? (j.getHours() >= 17 ? 7 : 0) : 7 - jour
  j.setDate(j.getDate() + ecart)
  const p = (n: number) => String(n).padStart(2, "0")
  return `${j.getFullYear()}-${p(j.getMonth() + 1)}-${p(j.getDate())}`
}

export type Salutation = "bonjour" | "bonsoir" | "bonDimanche"

/** « Bon dimanche » le dimanche, « Bonsoir » dès 18:00, sinon « Bonjour » (§ 8 E1). */
export function salutation(d: Date): Salutation {
  if (d.getDay() === 0) return "bonDimanche"
  return d.getHours() >= 18 ? "bonsoir" : "bonjour"
}

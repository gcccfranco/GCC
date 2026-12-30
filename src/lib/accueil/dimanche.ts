// Lot AY (docs/spec-navigation-2.md, § 8 E1, § 5) : « Ce dimanche » de l'Accueil, une ligne par planning (Table,
// Culte, Groupes ou Inter, EDD), mon rôle à droite, l'équipe en feuille. Pur, testé sans navigateur ; le mode
// dimanche (D1) relit les mêmes lignes.

import type { PlanningData } from "@/lib/planning/names"
import { serviceCategory } from "@/lib/planning/names"
import type { ServiceDuJour } from "@/lib/planning/accueil"
import { equipeDuService, type RoleEquipe } from "@/lib/setlist/equipeDuService"
import { PLANNING_COLORS, categoryColor } from "@/lib/serviceColors"
import { tempsDeGroupe, type Variante } from "@/lib/salles/emploi"
import { groupeDef, groupeDeLaCategorie, type GroupeId } from "@/lib/groupes/table"
import type { SalleId } from "@/lib/salles/salles"
import { HORAIRES, type CleHoraire } from "./horaires"

export type CleLigne = "table" | "culte" | "groupes" | "intergroupe" | "interfranco" | "edd"

export type LigneDimanche = {
  cle: CleLigne
  /** Clé de l'heure (`HORAIRES`) : Intergroupe et Interfranco ont celle des groupes. */
  horaire: CleHoraire
  couleur: string
  /** Page du planning, placée sur ce dimanche (« Voir dans le planning », `?date=`). */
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

/** Les lignes du dimanche `date`. `mesServices` : mes services réunis (`reunirServices`), toutes dates ; `groupe` : celui
 *  dont la ligne Groupes prend la couleur, le même que l'onglet Groupes du Planning (`groupePlanning`). */
export function lignesDuDimanche(data: PlanningData, date: string, mesServices: ServiceDuJour[], groupe: "paix" | "fidelite" | "bonte" = "paix"): LigneDimanche[] {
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
      href: `/planning/table?date=${date}`,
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
      href: `/planning/culte?date=${date}`,
      mesRoles: roles("culte"),
      equipes: [{ titre: "planning.tabs.culte", roles: equipeDuService(data, { category: "Culte Francophone", date }) }],
    },
    inter
      ? {
          cle: inter,
          horaire: "groupes",
          couleur: PLANNING_COLORS[inter],
          href: `/planning/${inter}?date=${date}`,
          mesRoles: roles(inter),
          equipes: [{
            titre: `planning.tabs.${inter}`,
            roles: equipeDuService(data, { category: inter === "interfranco" ? "Interfranco" : "Intergroupe", date }),
          }],
        }
      : {
          cle: "groupes",
          horaire: "groupes",
          couleur: PLANNING_COLORS[groupe],
          href: `/planning/groupes?date=${date}`,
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
      href: `/planning/edd?date=${date}`,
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

// ─── Mode dimanche (D1, § 5) ─────────────────────────────────────────────────

/** Le mode dimanche : le dimanche, de 8:00 à 17:00, heure de l'appareil (V5). */
export function enModeDimanche(d: Date): boolean {
  return d.getDay() === 0 && d.getHours() >= 8 && d.getHours() < 17
}

export type TempsDeGroupe = {
  /** « Groupe Paix », « Intergroupe »… ; `null` : compte sans groupe (« Temps de groupe », sans salle). */
  categorie: string | null
  salle: SalleId | null
  mesRoles: string[]
  /** Amour et Joie n'ont pas de planning dans l'app : ni équipe ni rôle. */
  avecEquipe: boolean
}

/** Où va la personne de 13:00 à 14:30 (§ 5.4). Le planning l'emporte sur `groupeDe` ; Intergroupe rassemble tout le
 *  monde ; un dimanche Interfranco, Amour et Joie gardent leur groupe, dans la salle de ce jour-là, sauf qui sert à
 *  l'Interfranco. */
export function tempsDeGroupeDe(date: string, variante: Variante, groupe: GroupeId | null, mesServices: ServiceDuJour[]): TempsDeGroupe {
  const ceJour = mesServices.filter((s) => s.date === date)
  const rolesDe = (categorie: string) => [...new Set(ceJour.filter((s) => serviceCategory(s.service) === categorie).flatMap((s) => s.roles))]
  const salles = tempsDeGroupe(variante)
  const salleDe = (categorie: string) => salles.find((x) => x.categorie === categorie)?.salle ?? null
  const rassemblement = (categorie: string): TempsDeGroupe => ({ categorie, salle: salleDe(categorie), mesRoles: rolesDe(categorie), avecEquipe: true })

  if (variante === "intergroupe") return rassemblement("Intergroupe")
  if (variante === "interfranco") {
    const sien = groupe ? groupeDef(groupe) : undefined
    if (!rolesDe("Interfranco").length && sien && sien.planning === null && salleDe(sien.categorie)) {
      return { categorie: sien.categorie, salle: salleDe(sien.categorie), mesRoles: [], avecEquipe: false }
    }
    return rassemblement("Interfranco")
  }
  // Dimanche ordinaire : le groupe où je sers, sinon le mien.
  const servi = ceJour.map((s) => serviceCategory(s.service)).find((c) => c && groupeDeLaCategorie(c)?.planning)
  const def = servi ? groupeDeLaCategorie(servi) : groupe ? groupeDef(groupe) : undefined
  if (!def) return { categorie: null, salle: null, mesRoles: [], avecEquipe: false }
  const avecEquipe = def.planning !== null
  return { categorie: def.categorie, salle: salleDe(def.categorie), mesRoles: avecEquipe ? rolesDe(def.categorie) : [], avecEquipe }
}

export type Creneau = {
  cle: "table" | "culte" | "groupe" | "edd"
  debut: string
  fin: string
  couleur: string
  /** Une salle de l'église, ou un lieu (`lieu:cuisine`…) ; `null` : sans salle. */
  salle: SalleId | `lieu:${string}` | null
  /** Catégorie du temps de groupe (`categories.*`), ou `null` (« Temps de groupe ») ; vide hors groupe. */
  categorie?: string | null
  mesRoles: string[]
  /** La ligne de « Ce dimanche » dont l'équipe s'ouvre en feuille. */
  ligne?: LigneDimanche
}

/** Les créneaux de mon dimanche, dans l'ordre : la Table et l'EDD si j'y sers, le culte et le temps de groupe pour
 *  tous (décision déléguée, 12/12 : « Maintenant » ne montre pas à tous la Table de 10:00 ni l'EDD de 15:30). */
export function creneauxDuDimanche(lignes: LigneDimanche[], groupe: TempsDeGroupe): Creneau[] {
  const ligne = (cle: CleLigne) => lignes.find((l) => l.cle === cle)
  const deLaLigne = (cle: "table" | "culte" | "edd"): Creneau | null => {
    const l = ligne(cle)
    if (!l) return null
    return { cle, debut: HORAIRES[cle].debut, fin: HORAIRES[cle].fin, couleur: l.couleur, salle: HORAIRES[cle].salle, mesRoles: l.mesRoles, ligne: l }
  }
  const table = deLaLigne("table")
  const culte = deLaLigne("culte")
  const edd = deLaLigne("edd")
  const ligneGroupe = lignes.find((l) => l.cle === "groupes" || l.cle === "intergroupe" || l.cle === "interfranco")
  const creneauGroupe: Creneau = {
    cle: "groupe",
    debut: HORAIRES.groupes.debut,
    fin: HORAIRES.groupes.fin,
    couleur: groupe.categorie ? categoryColor(groupe.categorie) : PLANNING_COLORS.paix,
    salle: groupe.salle,
    categorie: groupe.categorie,
    mesRoles: groupe.mesRoles,
    ligne: groupe.avecEquipe ? ligneGroupe : undefined,
  }
  return [
    ...(table && table.mesRoles.length ? [table] : []),
    ...(culte ? [culte] : []),
    creneauGroupe,
    ...(edd && edd.mesRoles.length ? [edd] : []),
  ]
}

/** « Maintenant » : le créneau dont l'heure contient `hhmm` ; « Ensuite aujourd'hui » : ceux qui restent. */
export function momentDuDimanche(creneaux: Creneau[], hhmm: string): { maintenant: Creneau | null; ensuite: Creneau[] } {
  const maintenant = creneaux.find((c) => c.debut <= hhmm && hhmm < c.fin) ?? null
  return { maintenant, ensuite: creneaux.filter((c) => c.debut > hhmm) }
}

// Définition des plannings remplis dans l'app (lot 17, docs/spec-planning-grille.md).
//
// Module PUR : aucune dépendance Firebase ni réseau, importable par les pages
// client, par `sheets.ts` (donc par le cron) et par les tests.
//
// Les colonnes sont EN DUR (décision T7) : leur `index` est la position dans la
// ligne rendue par le lecteur du Sheet (`fetchCulte`, `fetchIntergroupe`…) —
// c'est lui qui garantit que la grille de l'app et le Google Sheet produisent
// exactement le même tableau. Un test compare les index du Culte à
// `CULTE_ROLES` (src/lib/planning/names.ts).
//
// 19/09/2026 (Timothée : « pouvoir modifier tous les plannings sur le site ») :
// les onze grilles sont définies ici, une par onglet du Sheet — les classes de
// l'EDD et les deux moments du Campus ont chacun la leur, parce qu'un document
// `dimanches/{date}` ne porte qu'une ligne.

import { PLANNING_COLORS } from "@/lib/serviceColors"
import { TRI_ORDER, triRank, triVisibilities, triVisibilitiesAnnee } from "./trimestres"
import { EDD_CLASSES, getAnnee, getTri } from "./utils"

export type ColonneGrille = {
  /** Clé du champ Firestore dans plannings/{key}/dimanches/{date}. */
  cle: string
  /** Libellé : une clé de `planning.roles.*`, déjà traduite en 中文. */
  i18n: string
  /** Position dans la ligne rendue par le lecteur du Sheet (0 = la date). */
  index: number
  /** Colonne qui ne s'affiche en lecture que si une case de la période est remplie. */
  optionnelle?: boolean
  /** Colonne remplie ailleurs, affichée sans se modifier (lot U3, Q12 : le petit
   *  déj vient des inscriptions) : jamais un bouton en « Modifier », jamais semée,
   *  importée ni comptée parmi les noms sans compte. La page peut lui donner sa propre
   *  case en modification (`casesAPart` de PlanningGrille). */
  lectureSeule?: boolean
}

export type DefinitionGrille = {
  /** Clé Firestore (plannings/{key}) et du droit `plannings` du profil. */
  key: string
  /** Libellé français court : nom des fichiers exportés, cases de l'admin. */
  label: string
  i18nTitre: string
  /** Sous-titre du bandeau : littéral (classe EDD) ou clé i18n (moment du Campus). */
  sousTitre?: string
  i18nSousTitre?: string
  i18nHoraire?: string
  couleur: string
  colonnes: ColonneGrille[]
  /** Lot U2 : « dimanches » = tous les dimanches de l'année posés d'office ;
   *  « choisies » = seulement les dates ajoutées (Interfranco, Intergroupe, Campus). */
  dates: "dimanches" | "choisies"
}

/** Première année remplie dans l'app (lot U2) : dès elle, les dimanches sont
 *  calculés et une case écrite ne recopie rien du Sheet (pas de « semer »). */
export const PREMIERE_ANNEE_APP = 2027

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** Les dimanches d'une année, AAAA-MM-JJ (52 ou 53). */
export function dimanchesDe(annee: number): string[] {
  const d = new Date(annee, 0, 1, 12)
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7))
  const out: string[] = []
  while (d.getFullYear() === annee) {
    out.push(iso(d))
    d.setDate(d.getDate() + 7)
  }
  return out
}

/**
 * Les lignes d'une année : pour un planning hebdomadaire, tous ses dimanches,
 * remplis ou vides (un document naît à la première case écrite) ; pour un
 * planning à dates choisies, seulement les dates posées. Une ligne d'une autre
 * date de l'année (hors dimanche) est gardée.
 */
export function lignesDeLAnnee(def: DefinitionGrille, annee: number, rows: string[][]): string[][] {
  const deLAnnee = rows.filter((r) => getAnnee(r[0]) === annee)
  // Avant 2027, le Sheet porte déjà ses dimanches : rien à calculer.
  if (def.dates === "choisies" || annee < PREMIERE_ANNEE_APP) return deLAnnee
  const largeur = Math.max(...def.colonnes.map((c) => c.index)) + 1
  const vide = (date: string) => [date, ...Array<string>(largeur - 1).fill("")]
  const parDate = new Map(deLAnnee.map((r) => [r[0], r]))
  for (const date of dimanchesDe(annee)) if (!parDate.has(date)) parDate.set(date, vide(date))
  return [...parDate.values()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
}

/** Les lignes d'un planning après l'écriture de cases d'une date (`valeurs` : clé de colonne → texte) : la page garde
 *  ainsi ce que la grille vient d'écrire, même grille démontée. Une date absente s'ajoute, à sa place. */
export function avecCases(def: Pick<DefinitionGrille, "colonnes">, rows: string[][], date: string, valeurs: Readonly<Record<string, string>>): string[][] {
  const largeur = Math.max(...def.colonnes.map((c) => c.index)) + 1
  const avant = rows.find((r) => r[0] === date)
  const apres = Array.from({ length: Math.max(largeur, avant?.length ?? 0) }, (_, i) => (i ? avant?.[i] ?? "" : date))
  for (const c of def.colonnes) if (c.cle in valeurs) apres[c.index] = valeurs[c.cle]
  return avant ? rows.map((r) => (r === avant ? apres : r)) : [...rows, apres].sort((a, b) => (a[0] < b[0] ? -1 : 1))
}

const col = (cle: string, i18n: string, index: number, optionnelle = false): ColonneGrille => ({
  cle, i18n: `planning.roles.${i18n}`, index, ...(optionnelle ? { optionnelle: true } : {}),
})

export const COLONNES_CULTE: ColonneGrille[] = [
  col("presidence", "presidence", 1),
  col("choriste1", "choriste1", 2),
  col("choriste2", "choriste2", 3),
  col("piano", "piano", 4),
  col("guitare", "guitare", 5),
  col("batterie", "batterie", 6),
  col("sono", "sono", 7),
  col("ppt", "ppt", 8),
  col("orateur", "orateur", 9),
  // Traduction facultative (Timothée, 31/10/2026) : on n'a pas toujours besoin d'un traducteur.
  col("traduction", "trad", 10, true),
  // Ajoutée au T4 2026 : masquée tant qu'aucune case de la période ne la porte.
  col("sainteCene", "sainteCene", 11, true),
]

export const GRILLE_CULTE: DefinitionGrille = {
  key: "culte",
  label: "Culte Franco",
  i18nTitre: "planning.pages.culte",
  i18nHoraire: "planning.horaires.culte",
  couleur: PLANNING_COLORS.culte,
  colonnes: COLONNES_CULTE,
  dates: "dimanches",
}

// Intergroupe (3 choristes) et Interfranco (2) : même structure que le Culte
// ensuite (piano … traduction), cf. `fetchIntergroupe` / `fetchInterfranco`.
export const GRILLE_INTERGROUPE: DefinitionGrille = {
  key: "intergroupe",
  label: "Intergroupe",
  i18nTitre: "planning.pages.intergroupe",
  couleur: PLANNING_COLORS.intergroupe,
  dates: "choisies",
  colonnes: [
    col("presidence", "presidence", 1), col("choriste1", "choriste1", 2), col("choriste2", "choriste2", 3),
    col("choriste3", "choriste3", 4), col("piano", "piano", 5), col("guitare", "guitare", 6),
    col("cajonBatterie", "cajonBatt", 7), col("sonoLive", "sonoLive", 8), col("ppt", "ppt", 9),
    col("orateur", "orateur", 10), col("traduction", "trad", 11, true),
  ],
}

export const GRILLE_INTERFRANCO: DefinitionGrille = {
  key: "interfranco",
  label: "Interfranco",
  i18nTitre: "planning.pages.interfranco",
  couleur: PLANNING_COLORS.interfranco,
  dates: "choisies",
  colonnes: [
    col("presidence", "presidence", 1), col("choriste1", "choriste1", 2), col("choriste2", "choriste2", 3),
    col("piano", "piano", 4), col("guitare", "guitare", 5), col("cajonBatterie", "cajonBatt", 6),
    col("sonoLive", "sonoLive", 7), col("ppt", "ppt", 8), col("orateur", "orateur", 9), col("traduction", "trad", 10, true),
  ],
}

// Groupes (quatre onglets par trimestre dans le Sheet, quatre colonnes, plus
// PERCUSSION — lot U2, P5 — que le Sheet de 2026 n'a qu'à quelques trimestres
// (Paix T4, Bonté T3 et T4) : masquée en lecture tant qu'aucune case de la
// période ne la porte, comme la Sainte cène. MÉNAGES (Bonté, jamais rempli) est écarté.
export const GRILLE_PAIX: DefinitionGrille = {
  key: "paix",
  label: "Groupe Paix",
  i18nTitre: "planning.groupes.paix",
  couleur: PLANNING_COLORS.paix,
  colonnes: [
    col("presidence", "presidence", 1), col("musiciens", "musiciens", 2), col("orateur", "orateur", 3), col("theme", "theme", 4),
    col("percussion", "percussion", 5, true),
  ],
  dates: "dimanches",
}

export const GRILLE_BONTE: DefinitionGrille = {
  key: "bonte",
  label: "Groupe Bonté",
  i18nTitre: "planning.groupes.bonte",
  couleur: PLANNING_COLORS.bonte,
  colonnes: [
    col("presidence", "presidence", 1), col("musiciens", "musiciens", 2), col("orateur", "orateur", 3), col("theme", "theme", 4),
    col("percussion", "percussion", 5, true),
  ],
  dates: "dimanches",
}

export const GRILLE_FIDELITE: DefinitionGrille = {
  key: "fidelite",
  label: "Groupe Fidélité",
  i18nTitre: "planning.groupes.fidelite",
  couleur: PLANNING_COLORS.fidelite,
  // Lot F (spec-retouches-v18.md, D24) : Guitariste et Batterie après Pianiste ; la batterie,
  // facultative comme la percussion de Paix et Bonté, se cache quand la période n'en a pas.
  colonnes: [
    col("presidence", "presidence", 1), col("orateur", "orateur", 2), col("theme", "theme", 3), col("pianiste", "pianiste", 4),
    col("guitariste", "guitariste", 5), col("batterie", "batterie", 6, true),
  ],
  dates: "dimanches",
}

/** Le planning des musiciens de Fidélité, RETIRÉ des pages (lot F, D24) : plus dans `GRILLES`,
 *  seulement lu pour reprendre ses guitares et batteries (`completerMusiciensFidelite`). */
export const GRILLE_FIDELITE_MUSICIENS: DefinitionGrille = {
  key: "fideliteMusiciens",
  label: "Groupe Fidélité musiciens",
  i18nTitre: "planning.groupes.fidelite",
  i18nSousTitre: "planning.groupes.planningMusiciens",
  couleur: PLANNING_COLORS.fidelite,
  colonnes: [col("presidence", "presidence", 1), col("piano", "piano", 2), col("guitare", "guitare", 3), col("batterie", "batterie", 4)],
  dates: "dimanches",
}

// Prépa. Table du Seigneur + petit déjeuner : deux cases par dimanche. Le petit
// déj affiche les inscriptions (lot U3, T9) ; au Back-Office, la page lui donne sa
// propre case (`PetitDejCase.tsx`, 30/10/2026).
export const GRILLE_TABLE: DefinitionGrille = {
  key: "table",
  label: "Prépa. Table",
  i18nTitre: "planning.pages.table",
  couleur: PLANNING_COLORS.table,
  colonnes: [col("equipe", "equipe", 1), { ...col("petitDej", "petitDej", 2), lectureSeule: true }],
  dates: "dimanches",
}

// EDD : une grille par classe, six colonnes (cf. `fetchEDD`) ; COURS ajouté au lot U2 (P5).
export const CLES_EDD: Record<(typeof EDD_CLASSES)[number], string> = { "中班": "eddZhongban", "大班": "eddDaban", "高班": "eddGaoban" }

export const GRILLES_EDD: DefinitionGrille[] = EDD_CLASSES.map((classe) => ({
  key: CLES_EDD[classe],
  label: `EDD ${classe}`,
  i18nTitre: "planning.pages.edd",
  sousTitre: classe,
  couleur: PLANNING_COLORS.edd,
  dates: "dimanches",
  colonnes: [
    col("presidence", "presidence", 1), col("suppleant", "suppleant", 2), col("piano", "piano", 3), col("cajon", "cajon", 4),
    col("guitare", "guitare", 5), col("cours", "cours", 6),
  ],
}))

// Campus : une grille par moment (matin, soir), la répétition en texte libre
// (« JJ/MM/AAAA HH:MM Salle », la graphie du Sheet lue par `fetchCampus`).
const COLONNES_CAMPUS: ColonneGrille[] = [
  col("presidence", "presidence", 1), col("choriste1", "choriste1", 2), col("choriste2", "choriste2", 3),
  col("piano", "piano", 4), col("guitare", "guitare", 5), col("batterie", "batterie", 6),
  col("sono", "sono", 7), col("ppt", "ppt", 8),
  col("chant1", "chant1", 9), col("chant2", "chant2", 10), col("chant3", "chant3", 11), col("chant4", "chant4", 12),
  col("repetition", "repetition", 13),
]

export const GRILLE_CAMPUS_MATIN: DefinitionGrille = {
  key: "campusMatin",
  label: "Campus matin",
  i18nTitre: "planning.pages.campus",
  i18nSousTitre: "planning.campus.morning",
  couleur: PLANNING_COLORS.campus,
  colonnes: COLONNES_CAMPUS,
  dates: "choisies",
}

export const GRILLE_CAMPUS_SOIR: DefinitionGrille = {
  key: "campusSoir",
  label: "Campus soir",
  i18nTitre: "planning.pages.campus",
  i18nSousTitre: "planning.campus.evening",
  couleur: PLANNING_COLORS.campus,
  colonnes: COLONNES_CAMPUS,
  dates: "choisies",
}

/**
 * Les années du sélecteur : l'année en cours, la précédente (archive, jamais
 * avant 2026, l'année du Sheet) et la suivante si on la voit (responsables du
 * planning, ou premier trimestre publié / première case remplie).
 */
export function anneesDuPlanning(anneeCourante: number, suivanteVisible: boolean): number[] {
  const out: number[] = []
  for (let a = Math.max(PREMIERE_ANNEE_APP - 1, anneeCourante - 1); a <= anneeCourante; a++) out.push(a)
  if (suivanteVisible) out.push(anneeCourante + 1)
  return out
}

/** Une case remplie cette année-là ? (plannings sans publication : un membre
 *  voit l'année suivante dès sa première case, comme dans le Sheet — Q4). */
export function anneeRemplie(rows: string[][], annee: number): boolean {
  return rows.some((r) => getAnnee(r[0]) === annee && r.slice(1).some((c) => (c ?? "").trim()))
}

/** Toutes les grilles, dans l'ordre des onglets du planning. */
export const GRILLES: DefinitionGrille[] = [
  GRILLE_CULTE, GRILLE_TABLE, ...GRILLES_EDD, GRILLE_CAMPUS_MATIN, GRILLE_CAMPUS_SOIR,
  GRILLE_INTERGROUPE, GRILLE_INTERFRANCO, GRILLE_PAIX, GRILLE_FIDELITE, GRILLE_BONTE,
]

/** Une grille par sa clé — celle des musiciens de Fidélité comprise : on la lit encore. */
export function grilleDe(key: string): DefinitionGrille | undefined {
  return [...GRILLES, GRILLE_FIDELITE_MUSICIENS].find((g) => g.key === key)
}

/**
 * Lot F (spec-retouches-v18.md, D25 à D27) : Présidence, Guitariste et Batterie de Fidélité,
 * dimanche par dimanche, sont ceux du planning Fidélité s'ils y sont remplis, sinon ceux du planning
 * des musiciens (`[date, présidence, piano, guitare, batterie]`) — la présidence comme avant le lot,
 * où l'équipe d'une setlist et les rappels la prenaient là quand le groupe n'en avait pas. Rien n'est
 * écrit : les anciennes données restent où elles sont. Le piano des musiciens n'est jamais repris
 * (D26) ; un dimanche des seuls musiciens donne une ligne, s'il porte l'un de ces noms. Une case
 * présente dans le document de l'app (`ecrites`, `date|clé` : `fetchCasesEcrites`) n'est jamais
 * reprise, même vide : vidée dans l'app, elle reste vide.
 */
export function completerMusiciensFidelite(
  fidelite: string[][],
  musiciens: string[][],
  ecrites: ReadonlySet<string> = new Set(),
): string[][] {
  const parDate = new Map(fidelite.map((r) => [r[0], Array.from({ length: 7 }, (_, i) => r[i] ?? "")]))
  for (const m of musiciens) {
    // [index dans Fidélité, clé de sa colonne, nom chez les musiciens]
    const repris = ([[1, "presidence", m[1]], [5, "guitariste", m[3]], [6, "batterie", m[4]]] as const)
      .map(([i, cle, nom]) => [i, cle, (nom ?? "").trim()] as const)
      .filter(([, , nom]) => nom)
    if (!repris.length) continue
    const r = parDate.get(m[0]) ?? [m[0], "", "", "", "", "", ""]
    for (const [i, cle, nom] of repris) if (!r[i].trim() && !ecrites.has(`${m[0]}|${cle}`)) r[i] = nom
    parDate.set(m[0], r)
  }
  return [...parDate.values()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
}

/**
 * Lot F (D26) : le relevé à montrer à Timothée avant la mise en ligne — les dimanches où le piano
 * du planning des musiciens (`[date, présidence, piano, …]`) n'est pas le pianiste du groupe
 * (`fidelite`, index 4), à la casse, aux accents et à la ponctuation près. Un dimanche sans piano
 * chez les musiciens n'y est pas : rien n'y disparaît.
 */
export function pianistesQuiDifferent(
  fidelite: string[][],
  musiciens: string[][],
): { date: string; groupe: string; musiciens: string }[] {
  const plie = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim()
  const groupe = new Map(fidelite.map((r) => [r[0], (r[4] ?? "").trim()]))
  return musiciens
    .map((m) => ({ date: m[0], groupe: groupe.get(m[0]) ?? "", musiciens: (m[2] ?? "").trim() }))
    .filter((d) => d.musiciens && plie(d.musiciens) !== plie(d.groupe))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/**
 * Lot U2 (Q5) : les dimanches d'Interfranco et d'Intergroupe, date → nom du
 * service. Une seule source, leur grille : déplacer la date dans sa grille
 * déplace la marque. Les deux ne prennent jamais le même dimanche ; si cela
 * arrivait, Interfranco l'emporte, comme dans « Ce dimanche ».
 */
export function dimanchesSpeciaux(interfranco: string[][], intergroupe: string[][]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const r of intergroupe) out[r[0]] = "Intergroupe"
  for (const r of interfranco) out[r[0]] = "Interfranco"
  return out
}

/**
 * La présidence d'un groupe (Paix, Bonté, Fidélité et ses musiciens, toutes en
 * colonne 1) un dimanche d'Interfranco ou d'Intergroupe : le nom du service,
 * tiré de sa grille, jamais recopié dans celle du groupe. Orateur, thème et
 * musiciens restent ceux du groupe, comme dans le Sheet de 2026. Ces deux mots
 * ne sont jamais pris pour des noms (`NON_NAMES`) : plus de président fantôme.
 */
export function marquerDimanchesSpeciaux(groupe: string[][], interfranco: string[][], intergroupe: string[][]): string[][] {
  const speciaux = dimanchesSpeciaux(interfranco, intergroupe)
  return groupe.map((r) => (speciaux[r[0]] ? [r[0], speciaux[r[0]], ...r.slice(2)] : r))
}

/** Une ligne affichée : la ligne au format du lecteur du Sheet, et son état de publication. */
export type LigneGrille = { row: string[]; nonPublie: boolean }

/**
 * Publication par trimestre appliquée LIGNE PAR LIGNE (décision D7) — la grille
 * est continue, mais la règle d'aujourd'hui ne bouge pas : un dimanche d'un
 * trimestre futur non publié est retiré pour les membres, et montré aux
 * publieurs avec la marque « Non publié ». Sans cela, supprimer les pilules de
 * trimestre publierait le trimestre suivant à toute l'église.
 *
 * `published` ne couvre que `anneeCourante` (planningReleases/{key}_{year}) ;
 * une année ultérieure se lit dans `publiesParAnnee` (lot U2) : sans trimestre
 * publié, elle reste masquée aux membres.
 */
export function lignesPubliees(
  rows: string[][],
  published: string[],
  currentTri: string,
  anneeCourante: number,
  canPublish: boolean,
  /** Lot U2 : trimestres publiés d'une année ultérieure (planningReleases/{key}_{année}).
   *  `canPublish` vaut alors « voit le brouillon » : qui remplit ou publie, et les admins. */
  publiesParAnnee: Record<number, string[]> = {}
): LigneGrille[] {
  const vis = new Map(triVisibilities(TRI_ORDER, published, currentTri, canPublish).map((v) => [v.tri, v]))
  return rows.flatMap((row) => {
    const annee = getAnnee(row[0])
    if (annee < anneeCourante) return [{ row, nonPublie: false }]
    if (annee > anneeCourante) {
      if ((publiesParAnnee[annee] ?? []).includes(getTri(row[0]))) return [{ row, nonPublie: false }]
      return canPublish ? [{ row, nonPublie: true }] : []
    }
    const v = vis.get(getTri(row[0]))
    if (!v) return [{ row, nonPublie: false }]
    return v.visible ? [{ row, nonPublie: v.unpublished }] : []
  })
}

/** Les lignes d'un planning sans publication par trimestre (Intergroupe, Table…). */
export function lignesSimples(rows: string[][]): LigneGrille[] {
  return rows.map((row) => ({ row, nonPublie: false }))
}

/**
 * Grille de l'app et Google Sheet réunis, DIMANCHE PAR DIMANCHE : un dimanche
 * écrit dans l'app remplace entièrement celui du Sheet (sinon une case effacée
 * dans l'app ressusciterait) ; les autres continuent de venir du Sheet. Grille
 * vide = le Sheet tel quel, donc le jour où la grille est pleine, le Sheet
 * n'est plus qu'une archive.
 */
export function fusionnerLignes(app: string[][], sheet: string[][]): string[][] {
  const parDate = new Map(sheet.map((r) => [r[0], r]))
  for (const r of app) parDate.set(r[0], r)
  return [...parDate.values()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
}

/**
 * Lot U2 : ce qu'une page publiée par trimestre (Culte, groupes) affiche pour
 * l'année et le trimestre choisis — années du sélecteur, pilules (cadenas sur
 * un trimestre non publié), lignes du trimestre, et si le trimestre est à
 * venir (« Publier » / « Masquer ») ou encore un brouillon (bandeau).
 */
export function vueTrimestrielle(p: {
  definition: DefinitionGrille
  rows: string[][]
  anneeCourante: number
  triCourant: string
  annee: number
  tri: string
  /** Trimestres publiés d'une année (l'année en cours et la suivante au moins). */
  publies: (annee: number) => string[]
  /** Qui remplit ou publie ce planning, et les admins (Q4). */
  voitBrouillon: boolean
}) {
  const annees = anneesDuPlanning(p.anneeCourante, p.voitBrouillon || p.publies(p.anneeCourante + 1).length > 0)
  const annee = annees.includes(p.annee) ? p.annee : p.anneeCourante
  const vis = triVisibilitiesAnnee(annee, p.anneeCourante, p.publies(annee), p.triCourant, p.voitBrouillon)
  const visibles = vis.filter((v) => v.visible).map((v) => v.tri)
  const nonPublies = vis.filter((v) => v.unpublished).map((v) => v.tri)
  // Une année qu'on ne voit pas ne donne pas son trimestre à l'année en cours (« janvier 2027 » n'ouvre pas janvier 2026).
  const tri = annee === p.annee && visibles.includes(p.tri) ? p.tri : annee === p.anneeCourante ? p.triCourant : (visibles[0] ?? "")
  const lignes = lignesPubliees(
    lignesDeLAnnee(p.definition, annee, p.rows), p.publies(p.anneeCourante), p.triCourant, p.anneeCourante,
    p.voitBrouillon, { [annee]: p.publies(annee) },
  ).filter((l) => getTri(l.row[0]) === tri)
  const aVenir = annee > p.anneeCourante || (annee === p.anneeCourante && triRank(tri) > triRank(p.triCourant))
  const brouillon = annee > p.anneeCourante && p.voitBrouillon && nonPublies.length > 0
  return { annees, annee, visibles, nonPublies, tri, lignes, aVenir, brouillon }
}

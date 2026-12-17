export const MOIS = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"]

export const EDD_PERIODES = ["P1_JanFev","P2_MarAvr","P3_MaiJun","P4_JulAou","P5_SepOct","P6_NovDec"] as const
export const EDD_CLASSES = ["中班","大班","高班"] as const

export type EddPeriode = typeof EDD_PERIODES[number]
export type EddClasse = typeof EDD_CLASSES[number]

function pad(n: number) { return String(n).padStart(2, "0") }

export function getMois(dateStr: string) { return parseInt(dateStr.split("-")[1]) }

export function getAnnee(dateStr: string) { return parseInt(dateStr.split("-")[0]) }

export function getTri(dateStr: string) {
  const m = getMois(dateStr)
  return m <= 3 ? "T1" : m <= 6 ? "T2" : m <= 9 ? "T3" : "T4"
}

export function getCurrentTri() {
  const m = new Date().getMonth() + 1
  return m <= 3 ? "T1" : m <= 6 ? "T2" : m <= 9 ? "T3" : "T4"
}

export function filterByTri(rows: string[][], tri: string, idx = 0) {
  return rows.filter(r => getTri(r[idx]) === tri)
}

/** « 4/10 » en français, « 10月4日 » en 中文 : « 4/10 » s'y lit 10 avril (D1, 17/12/2026). */
export function fdShort(dateStr: string, lang: string) {
  if (lang === "zh-CN") return fdLongL(dateStr, lang)
  const [, mm, dd] = dateStr.split("-")
  return `${parseInt(dd)}/${parseInt(mm)}`
}

/** Date courte avec jour de la semaine : « Lun. 27/7 » en français, « 7/27 周一 » en chinois (plannings-5). */
export function jourCourtL(iso: string, lang: string) {
  const [y, m, d] = iso.split("-").map(Number)
  const zh = lang === "zh-CN"
  const jour = new Date(y, m - 1, d).toLocaleDateString(zh ? "zh-CN" : "fr-FR", { weekday: "short" })
  return zh ? `${m}/${d} ${jour}` : `${jour.charAt(0).toUpperCase()}${jour.slice(1)} ${d}/${m}`
}

/** Nom du mois (1–12) localisé selon la langue de l'interface. */
export function moisName(m1: number, lang: string) {
  return new Date(2000, m1 - 1, 1).toLocaleDateString(lang === "zh-CN" ? "zh-CN" : "fr-FR", { month: "long" })
}

/** « 5 juillet » / « 7月5日 » selon la langue. */
export function fdLongL(dateStr: string, lang: string) {
  const [, mm, dd] = dateStr.split("-")
  return lang === "zh-CN"
    ? `${parseInt(mm)}月${parseInt(dd)}日`
    : `${parseInt(dd)} ${moisName(parseInt(mm), "fr")}`
}

/** « jeudi 24 décembre 2026 » / « 2026年12月24日星期四 ». */
export function fdFullL(iso: string, lang: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(lang === "zh-CN" ? "zh-CN" : "fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  })
}

export function currentSundayStr() {
  const d = new Date()
  const day = d.getDay()
  const sun = new Date(d)
  if (day !== 0) sun.setDate(d.getDate() + (7 - day))
  return `${sun.getFullYear()}-${pad(sun.getMonth()+1)}-${pad(sun.getDate())}`
}

/** Premier dimanche du mois : un dimanche tombant du 1 au 7. La date seule décide (ISO AAAA-MM-JJ,
 *  comme `row[0]` des grilles) — ni les autres lignes, ni l'année. `_allRows` n'est plus lu : gardé
 *  pour les appelants. */
export function isFirstSundayOfMonth(dateStr: string, _allRows?: string[][]): boolean {
  const jour = parseInt(dateStr.split("-")[2])
  return jour >= 1 && jour <= 7
}

export function getCurrentEddPeriode(): EddPeriode {
  const m = new Date().getMonth() + 1
  return EDD_PERIODES[m <= 2 ? 0 : m <= 4 ? 1 : m <= 6 ? 2 : m <= 8 ? 3 : m <= 10 ? 4 : 5]
}

export interface CampusSeance {
  d: string
  /** Date de la séance (ISO YYYY-MM-DD), gardée telle que lue : le libellé « 27/7 » n'a pas d'année. */
  date: string
  /** Président de la séance (colonne PRESIDENT du planning) */
  pres: string
  ch: string
  mu: string
  rg: string
  /** Date de répétition (ISO YYYY-MM-DD), "" si pas de répétition */
  ent: string
  /** Heure de répétition (ex. "17:00"), si renseignée dans le planning */
  entTime?: string
  /** Salle de répétition (ex. "Grande Salle", "Salle Bonté"), si renseignée */
  entLieu?: string
  chants: string[]
}

export interface EddDataStructure {
  [key: string]: { label: string; classes: Record<string, string[][]> }
}

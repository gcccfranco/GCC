// Journal des lectures du planning : onglets du Sheet, grilles de l'app, publication des trimestres, petit déj.
//
// Ces lecteurs rendent « vide » (ou leur dernière copie) quand une lecture échoue ; sans ce journal, une panne
// passerait pour un planning vide. Une page compare `nbEchecs` avant et après sa lecture ; le cron du matin lit
// `lecturesDuPassage` et relit ce qui a échoué. Module feuille, sans dépendance : lisible partout.

/** Échecs par source depuis le chargement, jamais remis à zéro. */
const echecsParSource = new Map<string, number>()
/** Échecs que rien n'a remplacés (ni copie en mémoire, ni dernière valeur connue). */
const sansCopie = new Map<string, number>()
const relectures = new Map<string, () => Promise<unknown>>()

// Le passage du cron.
let tentatives = 0
let echecs: string[] = []

/** Le nom d'une grille de l'app dans le journal. */
export const nomGrille = (key: string) => `grille ${key}`
/** Le nom de l'état de publication d'une année dans le journal. */
export const nomPublication = (key: string, annee: number) => `publication ${key} ${annee}`
const DE_L_APP = /^(grille|publication) /

export function noterLecture(): void {
  tentatives++
}

/** Une lecture a échoué ; `relire` la refait ; `copie` : une valeur lue plus tôt a été rendue à la place. */
export function noterEchec(source: string, relire: () => Promise<unknown>, copie = false): void {
  echecs.push(source)
  echecsParSource.set(source, (echecsParSource.get(source) ?? 0) + 1)
  if (!copie) sansCopie.set(source, (sansCopie.get(source) ?? 0) + 1)
  relectures.set(source, relire)
}

const somme = (sources: string[]) => sources.reduce((n, s) => n + (echecsParSource.get(s) ?? 0), 0)

/** Nombre de lectures ratées : de ces sources, ou de toutes. */
export const nbEchecs = (...sources: string[]): number => somme(sources.length ? sources : [...echecsParSource.keys()])

/** Nombre de lectures de l'app (grilles et publication, seule source dès 2027) ratées et sans copie à montrer. */
export const nbEchecsDeLApp = (): number => [...sansCopie].reduce((n, [s, x]) => n + (DE_L_APP.test(s) ? x : 0), 0)

export function reinitialiserPassage(): void {
  tentatives = 0
  echecs = []
}

export function lecturesDuPassage(): { tentatives: number; echecs: string[] } {
  return { tentatives, echecs: [...echecs] }
}

/** Relit une fois les sources ratées. Rend celles qui échouent encore (chacune une fois). */
export async function relireSources(sources: readonly string[]): Promise<string[]> {
  const uniques = [...new Set(sources)]
  echecs = echecs.filter((n) => !uniques.includes(n))
  await Promise.all(uniques.map((n) => relectures.get(n)?.().catch(() => {})))
  return uniques.filter((n) => echecs.includes(n))
}

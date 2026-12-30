// Registre des gardes du tableau de bord (lot LF, docs/spec-lectures-firestore.md, LF3).
// Module neutre, sans React ni Firestore : `lecture.ts` y inscrit ses gardes, et les modules
// qui écrivent (`taches`, `absences`, `planningGrille`, `evenements`, `programmes`) les vident
// sans importer `lecture.ts` (pas de cycle).
const gardes = new Set<() => void>();

/** Inscrit la fonction qui vide une garde (`() => { garde = null }`). */
export function inscrireGarde(vider: () => void): void {
  gardes.add(vider);
}

/** Vide toutes les gardes : à appeler après une écriture, réussie ou non, qui change ce que montre « À faire ». */
export function viderGardesTableau(): void {
  for (const vider of gardes) vider();
  annoncer();
}

// La version des données d'« À faire » : elle monte après une écriture, pour les nombres déjà affichés (pastilles du
// Back-Office, « À remplir »), qui se relisent alors. Deux secondes de calme d'abord, et une fois par minute au plus :
// remplir un planning écrit case par case, et chaque relecture coûte.
const CALME_MS = 2_000;
const ECART_MS = 60_000;
let version = 0;
let derniere = 0;
let minuterie: ReturnType<typeof setTimeout> | null = null;
const abonnes = new Set<() => void>();

function annoncer(): void {
  if (!abonnes.size) return;
  if (minuterie) clearTimeout(minuterie);
  minuterie = setTimeout(() => {
    minuterie = null;
    derniere = Date.now();
    version++;
    for (const prevenir of abonnes) prevenir();
  }, Math.max(CALME_MS, derniere + ECART_MS - Date.now()));
}

export const versionTableau = (): number => version;
export function abonnerTableau(prevenir: () => void): () => void {
  abonnes.add(prevenir);
  return () => { abonnes.delete(prevenir); };
}

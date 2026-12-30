import { FS_BASE, authHeader, checkRest, toFsFields } from "./setlists";
import { delaiMax } from "@/lib/delaiMax";
import { viderGardesTableau } from "@/lib/tableauDeBord/gardes";
import { oublierGrille } from "@/lib/planning/grille";
import type { DefinitionGrille } from "@/lib/planning/grilles";

// Écriture d'une case de planning (lot 17, décision D1) :
// plannings/{key}/dimanches/{AAAA-MM-JJ}, un champ par colonne. PATCH limité aux
// champs donnés (updateMask), patron de `programmes.ts` l. 84-87 : deux
// personnes qui saisissent deux colonnes du même dimanche ne s'effacent pas.
// Le document se crée s'il n'existe pas. Droits : firestore.rules
// (plannings/{key}/dimanches) et canEditPlanning (src/lib/access.ts).

/** Les écritures d'un planning se suivent (`enFile`) : sans réponse passé ce délai, celle-ci échoue et le dit, les suivantes partent. */
const DELAI_ECRITURE_MS = 20_000;

type EcritureCase = {
  definition: DefinitionGrille;
  date: string;
  /** Clé de colonne (`piano`…). */
  colonne: string;
  valeur: string;
  /** Nom affiché de l'auteur (infobulle de la case). */
  auteur: string;
  /**
   * Ligne affichée, à recopier en entier parce que ce dimanche n'existe PAS
   * encore dans la grille : tant que l'import initial (G4) n'a pas eu lieu, ses
   * autres cases viennent du Google Sheet, et un document qui ne porterait que
   * la case modifiée les ferait disparaître (la fusion se fait dimanche par
   * dimanche). Absent = le dimanche est déjà dans la grille, on ne touche qu'à
   * sa case.
   */
  semer?: string[];
};

type EcritureCases = Omit<EcritureCase, "colonne" | "valeur"> & {
  /** Clé de colonne → valeur : tout un dimanche s'écrit en un seul PATCH (lot 3, PG4). */
  valeurs: Record<string, string>;
  /** Le dimanche tel que l'appelant vient de le lire (`relireDimanches`) : écrit seulement s'il n'a pas changé depuis,
   *  sinon `DimancheChange`. */
  siInchangeDepuis?: string;
  /** L'appelant vient de lire que ce dimanche n'est pas dans la base : écrit seulement s'il n'y est toujours pas. */
  siAbsent?: boolean;
};

/** Le dimanche a été écrit par quelqu'un d'autre depuis sa lecture : rien n'est écrit. */
export class DimancheChange extends Error {}

/** Firestore refuse une écriture dont la précondition ne tient plus : 400 (`updateTime`), 404 ou 409 (`exists`). */
const PRECONDITION = [400, 404, 409, 412];

export async function ecrireCases({ definition, date, valeurs, auteur, semer, siInchangeDepuis, siAbsent }: EcritureCases): Promise<void> {
  const champs: Record<string, unknown> = {
    date,
    modifieLe: new Date().toISOString(),
    modifiePar: auteur,
    ...valeurs,
  };
  if (semer) {
    for (const c of definition.colonnes) {
      // Une colonne en lecture seule (le petit déj, lot U3) vient d'ailleurs : jamais recopiée.
      if (!(c.cle in champs) && !c.lectureSeule) champs[c.cle] = semer[c.index] ?? "";
    }
  }
  const mask = Object.keys(champs).map((k) => `updateMask.fieldPaths=${k}`).join("&");
  // Une ligne recopiée du Sheet ne se pose que sur un dimanche encore absent de la base.
  const condition = semer || siAbsent ? "&currentDocument.exists=false"
    : siInchangeDepuis ? `&currentDocument.updateTime=${encodeURIComponent(siInchangeDepuis)}` : "";
  const res = await fetch(`${FS_BASE}/plannings/${definition.key}/dimanches/${date}?${mask}${condition}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ fields: toFsFields(champs) }),
    signal: delaiMax(DELAI_ECRITURE_MS),
  });
  viderGardesTableau(); // lot LF, docs/spec-lectures-firestore.md
  if (condition && PRECONDITION.includes(res.status)) {
    // Le dimanche vient d'entrer dans la base : on n'y touche que la case demandée. Un geste, lui, le relit d'abord.
    if (semer && !siAbsent) return ecrireCases({ definition, date, valeurs, auteur });
    throw new DimancheChange();
  }
  await checkRest(res);
  oublierGrille(definition.key);
}

// Lot U2 (Q3, Q10, docs/spec-planning-2027.md) : sur un planning à dates
// choisies (Interfranco, Intergroupe, Campus), une date se pose — le document
// naît sans case (PATCH limité à la date : une date déjà là garde ses cases) —
// et se retire, ce qui efface ses cases. Droits : `allow delete` de
// plannings/{key}/dimanches (firestore.rules) et canRetirerDate (access.ts).

export async function poserDate(definition: DefinitionGrille, date: string, auteur: string): Promise<void> {
  const champs = { date, modifieLe: new Date().toISOString(), modifiePar: auteur };
  const mask = Object.keys(champs).map((k) => `updateMask.fieldPaths=${k}`).join("&");
  const res = await fetch(`${FS_BASE}/plannings/${definition.key}/dimanches/${date}?${mask}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ fields: toFsFields(champs) }),
    signal: delaiMax(DELAI_ECRITURE_MS),
  });
  viderGardesTableau(); // lot LF, docs/spec-lectures-firestore.md
  await checkRest(res);
  oublierGrille(definition.key);
}

export async function retirerDate(definition: DefinitionGrille, date: string): Promise<void> {
  const res = await fetch(`${FS_BASE}/plannings/${definition.key}/dimanches/${date}`, {
    method: "DELETE",
    headers: await authHeader(),
    signal: delaiMax(DELAI_ECRITURE_MS),
  });
  viderGardesTableau(); // lot LF, docs/spec-lectures-firestore.md
  await checkRest(res);
  oublierGrille(definition.key);
}

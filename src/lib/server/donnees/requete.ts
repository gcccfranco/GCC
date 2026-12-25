// Filtres, tri et limite d'une requête, avec le comportement de Firestore.
import type { Doc, Requete } from "@/lib/donneesTypes";

const OPS = ["==", ">", ">=", "contient"];
const objet = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v);
const simple = (v: unknown) => ["string", "number", "boolean"].includes(typeof v);

/** null = requête mal formée. */
export function lireRequete(texte: string | null): Requete | null {
  if (texte === null) return {};
  let q: unknown;
  try {
    q = JSON.parse(texte);
  } catch {
    return null;
  }
  if (!objet(q)) return null;
  const { ou, tri, limite } = q;
  if (ou !== undefined && !(Array.isArray(ou) && ou.every((f) =>
    Array.isArray(f) && f.length === 3 && typeof f[0] === "string" && OPS.includes(f[1]) && simple(f[2])))) return null;
  if (tri !== undefined && !(Array.isArray(tri) && typeof tri[0] === "string" && ["asc", "desc"].includes(tri[1]))) return null;
  if (limite !== undefined && !(Number.isInteger(limite) && (limite as number) > 0)) return null;
  return q as Requete;
}

/** Valeur d'un champ, « a.b » compris ; undefined = absent. */
function champ(d: unknown, chemin: string): unknown {
  for (const cle of chemin.split(".")) {
    if (!objet(d) || !Object.hasOwn(d, cle)) return undefined;
    d = d[cle];
  }
  return d;
}

const rang = (v: unknown) =>
  v === null ? 0 : typeof v === "boolean" ? 1 : typeof v === "number" ? 2 : typeof v === "string" ? 3 : 4;
function comparer(a: unknown, b: unknown): number {
  if (rang(a) !== rang(b)) return rang(a) - rang(b);
  return (a as string) < (b as string) ? -1 : (a as string) > (b as string) ? 1 : 0;
}

export function executer(docs: Doc[], { ou = [], tri, limite }: Requete): Doc[] {
  let resultat = docs.filter((d) =>
    ou.every(([nom, op, valeur]) => {
      const v = champ(d.donnees, nom);
      if (op === "==") return v === valeur;
      if (op === "contient") return Array.isArray(v) && v.includes(valeur);
      if (typeof v !== typeof valeur) return false;
      return op === ">" ? comparer(v, valeur) > 0 : comparer(v, valeur) >= 0;
    }),
  );
  // Sans tri demandé, Firestore trie sur le champ filtré par « > » ou « >= ».
  const borne = ou.find(([, op]) => op === ">" || op === ">=");
  const [nom, sens] = tri ?? [borne?.[0], "asc" as const];
  const parChemin = (a: Doc, b: Doc) => comparer(a.parent, b.parent) || comparer(a.id, b.id);
  if (nom) {
    resultat = resultat.filter((d) => champ(d.donnees, nom) !== undefined);
    const signe = sens === "desc" ? -1 : 1;
    resultat.sort((a, b) => signe * (comparer(champ(a.donnees, nom), champ(b.donnees, nom)) || parChemin(a, b)));
  } else {
    resultat.sort(parChemin);
  }
  return limite ? resultat.slice(0, limite) : resultat;
}

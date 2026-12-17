// « Seulement ce passage » entre deux structures du même chant (S2, docs/spec-corrections-app-installee.md) : la mienne
// et celle du culte ne se lisent pas par le même index. Un passage se reconnaît par la section du chant qu'il joue
// (copies remontées à leur origine) et par son rang parmi les répétitions de cette section. Pur, testé sans navigateur.
import { idDeSection, originOf } from "./sectionOrigins";

/** Une structure, les copies de section qu'elle joue (`sectionOrigins`) et les ids des sections de sa source. */
export type StructureLue = { structure: string[]; origines?: Record<string, string>; ids: readonly string[] };

/** Id de section d'une entrée (les entrées anciennes sont l'id seul, sans rang). */
const sectionDe = (s: StructureLue, entree: string) => (s.ids.includes(entree) ? entree : idDeSection(entree));
/** Section du chant jouée par une entrée : l'origine d'une copie, sinon la section elle-même. */
const racineDe = (s: StructureLue, entree: string) => {
  const id = sectionDe(s, entree);
  return (s.origines && originOf(s.origines, id)) ?? id;
};

/** Le passage d'`ailleurs` qui correspond au passage `index` d'`ici` : même section du chant, même rang parmi ses
 *  répétitions. `null` s'il n'y est pas joué autant de fois. `repete` : sa section y est jouée plus d'une fois. */
export function memePassage(ici: StructureLue, index: number, ailleurs: StructureLue): { index: number; sectionId: string; repete: boolean } | null {
  const entree = ici.structure[index];
  if (entree === undefined) return null;
  const visee = racineDe(ici, entree);
  const rang = ici.structure.slice(0, index).filter((e) => racineDe(ici, e) === visee).length;
  const places = ailleurs.structure.map((e, k) => ({ e, k })).filter(({ e }) => racineDe(ailleurs, e) === visee);
  if (rang >= places.length) return null;
  const sectionId = sectionDe(ailleurs, places[rang].e);
  return { index: places[rang].k, sectionId, repete: ailleurs.structure.filter((e) => sectionDe(ailleurs, e) === sectionId).length > 1 };
}

/** La structure d'un lien de setlist, lue avec ma partition : là où ma structure joue une copie à moi du même
 *  passage, l'entrée pointe vers cette copie. Sans copie à moi, la structure du lien revient telle quelle. */
export function avecMesCopies(lien: StructureLue, moi: StructureLue | null): string[] {
  if (!moi?.structure.length || !moi.origines) return lien.structure;
  return lien.structure.map((entree, k) => {
    const chezMoi = memePassage(lien, k, moi);
    if (!chezMoi) return entree;
    const copie = chezMoi.sectionId !== sectionDe(lien, entree) && originOf(moi.origines!, chezMoi.sectionId) !== null;
    return copie ? `${chezMoi.sectionId}-${k}` : entree;
  });
}

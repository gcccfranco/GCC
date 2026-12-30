import { parseChordPro } from "@/lib/chordpro/parser";
import type { ElementTrait } from "@/types/partition";

type Ancre = { section?: string; ligne?: number };

export const nbLignes = (source: string | null | undefined) => (source ?? "").split("\n").length;

/** Une ligne insérée ou supprimée dans une section : les traits des lignes d'après suivent leur ligne (n° 245 de l'audit
 *  du 30/12/2026). Le trait d'une ligne supprimée passe à sa voisine. `copie` : « Seulement ce passage » vient de copier
 *  la section `de` sous le nom `vers` ; mes traits y sont recopiés, sinon ils disparaîtraient de ce passage. */
export function decalerTraits(traits: ElementTrait[], avant: string, apres: string, copie?: { de: string; vers: string }): ElementTrait[] {
  if (!traits.length || (avant === apres && !copie)) return traits;
  const ancre = (tr: ElementTrait) => (tr as { ancre?: Ancre }).ancre;
  const tous = copie
    ? [...traits, ...traits.filter((tr) => ancre(tr)?.section === copie.de).map((tr) => ({ ...tr, ancre: { ...ancre(tr), section: copie.vers } }) as ElementTrait)]
    : traits;
  const lignes = (source: string) => new Map(parseChordPro(source).sections.map((s) => [s.id, s.lines.map(({ srcLine: _s, pinyinSrcLine: _p, jianpuSrcLine: _j, ...l }) => JSON.stringify(l))]));
  const [a, b] = [lignes(avant), lignes(apres)];
  const place = (section: string, ligne: number): number => {
    const [la, lb] = [a.get(section), b.get(section)];
    if (!la || !lb || la.length === lb.length) return ligne;
    const court = Math.min(la.length, lb.length);
    let debut = 0;
    while (debut < court && la[debut] === lb[debut]) debut++;
    let fin = 0;
    while (fin < court - debut && la[la.length - 1 - fin] === lb[lb.length - 1 - fin]) fin++;
    if (ligne < debut) return ligne;
    if (ligne >= la.length - fin) return ligne + lb.length - la.length;
    return Math.max(0, Math.min(ligne, lb.length - 1));
  };
  return tous.map((tr) => {
    const x = ancre(tr);
    if (typeof x?.section !== "string" || typeof x.ligne !== "number") return tr;
    const ligne = place(x.section, x.ligne);
    return ligne === x.ligne ? tr : ({ ...tr, ancre: { ...x, ligne } } as ElementTrait);
  });
}

import type { PartitionDeChant } from "@/lib/firebase/partitions";
import { fusionner } from "@/lib/partition/fusion";
import type { ElementTrait } from "@/types/partition";

// Ma partition, écriture (docs/spec-corrections-audit-lot-6.md, n° 203 et 204). Le document s'écrit en entier : ce qui
// part n'est donc jamais « ce que cette page affiche », mais mon changement (`avant` → `apres`) reposé sur le document
// relu à l'instant. Un trait, un partage ou une ligne faits sur un autre appareil restent. Fonction pure.

/** Texte JSON à clés triées : Firestore rend les champs d'une map dans un autre ordre. */
function canon(v: unknown): string {
  return JSON.stringify(v, (_c, x: unknown) =>
    x && typeof x === "object" && !Array.isArray(x) && !(x instanceof Date)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x) ?? "";
}
const pareil = (a: unknown, b: unknown) => canon(a ?? null) === canon(b ?? null);

/** Liste sans ordre utile (traits, uids) : ce que j'ai ajouté s'ajoute, ce que j'ai retiré part, le reste est à la base.
 *  Rejouer deux fois le même changement ne le double pas. */
export function reposerListe<T>(avant: T[], apres: T[], base: T[]): T[] {
  if (pareil(avant, base)) return apres;
  const compte = (l: T[]) => {
    const m = new Map<string, number>();
    for (const x of l) m.set(canon(x), (m.get(canon(x)) ?? 0) + 1);
    return m;
  };
  const [a, p] = [compte(avant), compte(apres)];
  const rendu = new Map<string, number>();
  const out: T[] = [];
  const poser = (x: T) => { out.push(x); rendu.set(canon(x), (rendu.get(canon(x)) ?? 0) + 1); };
  for (const x of base) {
    const k = canon(x);
    // Retiré par moi : il n'en reste que ce que j'en garde.
    if ((p.get(k) ?? 0) < (a.get(k) ?? 0) && (rendu.get(k) ?? 0) >= (p.get(k) ?? 0)) continue;
    poser(x);
  }
  for (const x of apres) {
    const k = canon(x);
    if ((p.get(k) ?? 0) > (a.get(k) ?? 0) && (rendu.get(k) ?? 0) < (p.get(k) ?? 0)) poser(x);
  }
  return out;
}

/** Les mêmes traits, dans le même ordre (relus de la base, ce ne sont plus les mêmes objets). */
export const memesTraits = (a: ElementTrait[], b: ElementTrait[]) => a === b || pareil(a, b);

/** Table (copies de sections, accords du scan) : clé par clé, la mienne si je l'ai changée, sinon celle de la base. */
function table<T>(avant: Record<string, T> | undefined, apres: Record<string, T> | undefined, base: Record<string, T> | undefined): Record<string, T> | undefined {
  if (pareil(avant, base)) return apres;
  const out: Record<string, T> = { ...base };
  for (const k of new Set([...Object.keys(avant ?? {}), ...Object.keys(apres ?? {})])) {
    if (pareil(avant?.[k], apres?.[k])) continue;
    if (apres && k in apres) out[k] = apres[k];
    else delete out[k];
  }
  return Object.keys(out).length || apres || base ? out : undefined;
}

/** Les lignes changées d'un côté ou de l'autre, réunies ; la même ligne changée des deux côtés : celle de `jePrime`. */
function texte(ancetre: string, base: string, mien: string, jePrime: boolean): string {
  return fusionner(ancetre, base, mien).morceaux
    .flatMap((mo) => (mo.conflit ? (jePrime ? mo.m : mo.c) : mo.m.length === mo.b.length && mo.m.every((l, i) => l === mo.b[i]) ? mo.c : mo.m))
    .join("\n");
}

/**
 * `avant` : ma partition telle que la page la connaissait (`null` : pas encore de partition) ; `apres` : ce que la page
 * veut écrire ; `base` : le document relu ; `le` : l'heure de mon changement. Un même champ, ou une même ligne, changé des
 * deux côtés : le plus récent des deux gagne.
 */
export function rebaser(avant: PartitionDeChant | null, apres: PartitionDeChant, base: PartitionDeChant | null, le: number): PartitionDeChant {
  if (!base) return apres;
  const a: PartitionDeChant = avant ?? { slug: apres.slug, ownerUid: apres.ownerUid, ownerName: "", base: apres.base, content: null, structure: null, key: null, traits: [], sharedWith: [], sharedTraits: false };
  const jePrime = !base.updatedAt || new Date(base.updatedAt).getTime() <= le;
  /** Champ simple. */
  const champ = <T>(x: T, y: T, z: T): T => (pareil(x, y) ? z : pareil(x, z) || jePrime ? y : z);

  // Le texte et la source sur laquelle il a été retouché vont ensemble.
  const lu = (p: PartitionDeChant) => p.content ?? p.base ?? "";
  // « Garder la mienne » (conflit) ne change que la source du dessous, pas mon texte : c'est un changement aussi.
  const jeChange = !pareil(a.content, apres.content) || !pareil(a.base, apres.base);
  const elleChange = !pareil(a.content, base.content);
  let source: Pick<PartitionDeChant, "base" | "content">;
  if (!jeChange) source = { base: base.base, content: base.content };
  else if (!elleChange) source = { base: apres.base, content: apres.content };
  else {
    const dessous = jePrime ? apres.base : base.base;
    const reuni = texte(lu(a), lu(base), lu(apres), jePrime);
    source = { base: dessous, content: reuni === dessous ? null : reuni };
  }

  const [ja, jp, jb] = [a.jianpuChords, apres.jianpuChords, base.jianpuChords];
  const jianpuChords = pareil(ja, jb) ? jp : pareil(ja, jp) ? jb : {
    changed: table<string>(ja?.changed, jp?.changed, jb?.changed) ?? {},
    added: reposerListe(ja?.added ?? [], jp?.added ?? [], jb?.added ?? []),
  };
  const sectionOrigins = table(a.sectionOrigins, apres.sectionOrigins, base.sectionOrigins);
  return {
    slug: apres.slug,
    ownerUid: apres.ownerUid,
    ownerName: apres.ownerName || base.ownerName,
    ...source,
    structure: champ(a.structure, apres.structure, base.structure),
    ...(sectionOrigins ? { sectionOrigins } : {}),
    ...(jianpuChords ? { jianpuChords } : {}),
    key: champ(a.key, apres.key, base.key),
    traits: reposerListe<ElementTrait>(a.traits, apres.traits, base.traits),
    sharedWith: reposerListe(a.sharedWith, apres.sharedWith, base.sharedWith),
    sharedTraits: champ(a.sharedTraits, apres.sharedTraits, base.sharedTraits),
  };
}

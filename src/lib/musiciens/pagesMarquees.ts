/** Pages marquées (« Marquer la page », menu du chant, T6) : par chant, le rang de la page dans le chant (0 = sa
 *  première page), pour qu'un repère survive au changement de setlist. Gardées sur le compte avec les autres réglages
 *  (`reglagesCompte.ts`). Le rang dépend de la mise en page (taille, colonnes) : c'est la page telle qu'elle a été vue. */
export const CLE_PAGES_MARQUEES = "perf-pages-marquees";

type Marques = Record<string, number[]>;

function lire(): Marques {
  try {
    const m = JSON.parse(localStorage.getItem(CLE_PAGES_MARQUEES) ?? "{}");
    return m && typeof m === "object" && !Array.isArray(m) ? m as Marques : {};
  } catch { return {}; }
}

export function pagesMarquees(slug: string): number[] {
  const p = lire()[slug];
  return Array.isArray(p) ? p.filter((n) => Number.isInteger(n) && n >= 0) : [];
}

/** Marque ou démarque la page `rang` du chant ; rend la liste à jour, triée. */
export function basculerPageMarquee(slug: string, rang: number): number[] {
  const m = lire();
  const avant = pagesMarquees(slug);
  const apres = avant.includes(rang) ? avant.filter((n) => n !== rang) : [...avant, rang].sort((a, b) => a - b);
  if (apres.length) m[slug] = apres; else delete m[slug];
  try { localStorage.setItem(CLE_PAGES_MARQUEES, JSON.stringify(m)); } catch { /* stockage refusé */ }
  return apres;
}

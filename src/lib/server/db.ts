// Point d'entrée UNIQUE vers Drizzle pour les routes API. Si ton `db` ou ton schéma sont ailleurs que
// `@/db` et `@/db/schema`, il suffit d'ajuster les imports ici et dans les fichiers `repo/*`.
import { db } from "@/db";

export { db };
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const tx = <T>(fn: (t: Tx) => Promise<T>): Promise<T> => db.transaction(fn);

/** Première ligne ou `null`. */
export const first = <T>(rows: T[]): T | null => rows[0] ?? null;

/** Jeton de version (texte ISO) d'une écriture : toujours strictement postérieur à `prev`,
 *  pour que deux écritures dans la même milliseconde ne portent jamais la même version. */
export function stamp(prev?: string | null): string {
  let t = Date.now();
  const p = prev ? Date.parse(prev) : NaN;
  if (!Number.isNaN(p) && t <= p) t = p + 1;
  return new Date(t).toISOString();
}

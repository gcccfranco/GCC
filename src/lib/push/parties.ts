// Rappels du matin : les parties annexes (scène, tâches, évènements, petit déj, sans équipe) sont isolées, pour qu'une
// lecture qui rate n'emporte pas les rappels de service (docs/spec-corrections-depot-30-12.md, point 6).

export function suivreParties() {
  const ratees: string[] = [];
  return {
    /** Les parties qui ont levé, dans l'ordre. */
    ratees,
    /** Rend `travail()` ; s'il lève, journalise, note `partie` et rend `repli`. */
    async isoler<T>(partie: string, repli: T, travail: () => Promise<T>): Promise<T> {
      try {
        return await travail();
      } catch (e) {
        console.error(`[cron] partie ratée : ${partie}`, e);
        ratees.push(partie);
        return repli;
      }
    },
  };
}

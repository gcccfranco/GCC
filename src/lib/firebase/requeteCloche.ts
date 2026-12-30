// La requête de la cloche, à part (sans Firebase) pour être essayée dans l'émulateur (scripts/test-regles.ts).

const filtre = (champ: string, op: string, value: unknown) => ({ fieldFilter: { field: { fieldPath: champ }, op, value } });

/** Les `max` dernières notifications créées après `sinceMs` : celles qui visent `uid` et celles de tous, ou (`uid`
 *  absent) toutes. Avec `uid`, demande deux index composites, à créer dans la console Firebase
 *  (docs/spec-corrections-depot-30-12.md § Index). */
export function requeteCloche(uid: string | null, sinceMs: number, max: number): Record<string, unknown> {
  const filtres: unknown[] = [];
  if (uid) {
    filtres.push({
      compositeFilter: {
        op: "OR",
        filters: [filtre("recipients", "ARRAY_CONTAINS", { stringValue: uid }), filtre("everyone", "EQUAL", { booleanValue: true })],
      },
    });
  }
  if (sinceMs > 0) filtres.push(filtre("createdAt", "GREATER_THAN", { timestampValue: new Date(sinceMs).toISOString() }));
  return {
    from: [{ collectionId: "notifications" }],
    ...(filtres.length ? { where: filtres.length > 1 ? { compositeFilter: { op: "AND", filters: filtres } } : filtres[0] } : {}),
    orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
    limit: max,
  };
}

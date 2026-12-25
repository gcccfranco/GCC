/** Identifiant d'une nouvelle ligne : même génération que `id()` dans db/schema/commun.ts. */
export const newId = (): string => crypto.randomUUID();

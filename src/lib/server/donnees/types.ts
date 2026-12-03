import type { CleCollection } from "@/db/schema/documents";
import type { Doc, Donnees } from "@/lib/donneesTypes";

export type { CleCollection, Doc, Donnees };

/** Le stockage vu par le moteur (Postgres en production, mémoire dans les tests). */
export interface Depot {
  lire(cle: CleCollection, parent: string, id: string): Promise<Doc | null>;
  /** `parent` null = tous les parents. */
  lister(cle: CleCollection, parent: string | null): Promise<Doc[]>;
  /** Crée ou remplace le document. */
  ecrire(cle: CleCollection, parent: string, id: string, donnees: Donnees): Promise<Doc>;
  supprimer(cle: CleCollection, parent: string, id: string): Promise<void>;
  /** Exécute `f` seul sur ce document, dans une transaction. */
  verrouiller<T>(cle: CleCollection, parent: string, id: string, f: (d: Depot) => Promise<T>): Promise<T>;
}

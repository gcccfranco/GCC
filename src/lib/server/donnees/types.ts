import type { Doc, Donnees } from "@/lib/donneesTypes";

export type {
  Doc,
  Donnees,
};

/** Collections conservées par le moteur générique en attente d'une architecture dédiée. */
export type CleCollection =
  | "setlists"
  | "setlists/history"
  | "setlists/versions"
  | "programmes"
  | "programmes/creneaux"
  | "reservations"
  | "evenements"
  | "evenements/inscriptions"
  | "evenements/sujets"
  | "equipes"
  | "equipes/taches"
  | "equipes/taches/fois"
  | "groupes"
  | "plannings"
  | "planningReleases"
  | "plannings/dimanches"
  | "plannings/history"
  | "petitDej"
  | "users/absences"
  | "annotations"
  | "pushSubscriptions"
  | "partitions"
  | "harmonie"
  | "harmonie/rejets"
  | "harmonie/idees"
  | "annonces"
  | "songProposals"
  | "reports"
  | "notifications"
  | "notifLog"
  | "usage"
  | "surveyResponses"
  | "notifPrefs"
  | "coursProgres"
  | "onboarding"
  | "backOffice";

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

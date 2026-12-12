// Évènements de l'église (lot 6, docs/spec-evenements.md) : calendrier public,
// fiches, inscriptions. Les annonces y sont fusionnées (type « info »).

import type { AnnonceLink, AnnonceSection } from "./annonce";
import type { SalleId } from "@/lib/salles/salles";

export const EVENEMENT_TYPES = ["sport", "loisir", "musique", "eglise", "info"] as const;
export type EvenementType = (typeof EVENEMENT_TYPES)[number];

/** Public visé : toute l'église (calendrier public), une section (membres
 *  connectés de la section) ou une équipe de l'organigramme (réunion ou évènement
 *  d'équipe, lot U6, R4 : ses membres ; `equipe:louange`, le public Louange élargi).
 *  Seul `equipe:<id>` désigne une équipe (lot 1 du chantier « équipes et groupes », EQ19). */
export type EvenementPour = "eglise" | AnnonceSection | `equipe:${string}`;

/** Lien du compte rendu d'une réunion (lot U6, docs/spec-back-office.md) :
 *  collé par une personne de la réunion (R3), lu par « Réunions précédentes » (R2). */
export interface CompteRendu {
  url: string;
  parUid: string;
  parNom: string;
  /** ISO. */
  le: string;
}

/** Un déplacement d'évènement (lot U8, docs/spec-calendrier.md) : de quel jour à
 *  quel jour (dates de début), quand (ISO) et par qui. */
export interface Deplacement {
  de: string;
  vers: string;
  le: string;
  parUid: string;
}

export const MODES_INSCRIPTIONS = ["auto", "ouvertes", "fermees"] as const;
export type ModeInscriptions = (typeof MODES_INSCRIPTIONS)[number];

export interface Evenement {
  id: string;
  titre: string;
  type: EvenementType;
  pour: EvenementPour;
  /** ISO « AAAA-MM-JJ » ; vide pour une info sans date. */
  date: string;
  /** « HH:MM » ; vide si pas d'heure. */
  heure: string;
  heureFin: string;
  /** ISO, facultatif (camp, retraite sur plusieurs jours). */
  dateFin: string;
  lieu: string;
  /** Salle de l'église (chantier AR, lot 4, SA12, AR15) : l'évènement l'occupe de `heure` à `heureFin` le jour `date`,
   *  et `lieu` en porte le nom. Absent (ou null, écrit par « Ailleurs ») = ailleurs, `lieu` en texte libre. */
  salle?: SalleId | null;
  /** Texte libre, URLs cliquables à l'affichage. */
  description: string;
  liens: AnnonceLink[];
  /** Images compressées côté navigateur, en data-URL (comme les annonces). */
  images: string[];
  /** Places (inscrits + invités) ; null = sans limite. */
  placesMax: number | null;
  /** Automatique (période, sinon jusqu'au début de l'évènement), « Ouvertes »
   *  ou « Fermées » forcées par le responsable. Absent avant le 17/09/2026 :
   *  voir `modeInscriptions` (docs/spec-inscriptions-periode.md). */
  inscriptions?: ModeInscriptions;
  /** « AAAA-MM-JJ » ou « AAAA-MM-JJTHH:MM » ; vide = dès la publication. */
  inscriptionDebut?: string;
  /** Idem ; vide = au début de l'évènement. */
  inscriptionFin?: string;
  /** Ancien interrupteur (lot 6), lu seulement pour les évènements d'avant la période. */
  inscriptionOuverte?: boolean;
  /** Les personnes sans compte peuvent s'inscrire (nom + invités). Plus écrit par le formulaire depuis le lot BA
   *  (docs/spec-inscription-invites.md § 7) ; lu tant que l'interrupteur NAVIGATION_2 est éteint. */
  sansCompte: boolean;
  /** Invités qu'un membre inscrit avec lui, chacun nommé (lot BA). Absent = 5 (la borne d'avant le lot) ;
   *  0 = membres seulement. Lu par `invitesParMembre` (src/lib/evenements/agenda.ts). */
  invitesParMembre?: number;
  /** Inscription sur un formulaire externe (Google Forms…), lot 11 : rempli,
   *  l'app n'inscrit plus personne et ne compte ni places ni inscrits.
   *  Vide = inscription dans l'app. */
  lienExterne: string;
  contact: string;
  organisateurUid: string;
  organisateurNom: string;
  /** Info épinglée en tête du calendrier. */
  epingle: boolean;
  /** ISO ; l'entrée est masquée après cette date (null = jamais). */
  expiresAt: string | null;
  /** Réunion (lot U6) : son compte rendu ; absent ou null = pas de compte rendu.
   *  Jamais écrit par le formulaire de l'évènement (EvenementValues l'exclut). */
  compteRendu?: CompteRendu | null;
  /** Dernier déplacement depuis le calendrier (lot U8, C6), écrit quand « Prévenir »
   *  est cochée (`null` sinon) ; le rappel du matin l'annonce (C7). */
  deplacement?: Deplacement | null;
  /** Réunion (sans inscriptions, avec sujets et compte rendu) ou évènement (retouches v18, lot E1) :
   *  « + Nouvelle réunion » écrit `true`, « Nouvel évènement » `false`. Absent (avant le lot E) =
   *  une réunion si le public est une équipe. Lu par `estReunion` (src/lib/access.ts). */
  reunion?: boolean;
  /** Inscrits + invités — tenu par le serveur seulement. */
  inscrits: number;
  /** Places (personnes + invités) prises sans compte — tenu par le serveur, plafonné (PLAFOND_SANS_COMPTE). */
  inscritsSansCompte?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Inscription {
  id: string;
  /** null pour une inscription sans compte. */
  uid: string | null;
  nom: string;
  /** Nombre d'invités (nommés + anciens sans nom, lot BA) ; lu par tout membre connecté. */
  invites: number;
  createdAt: string;
}

/** Un invité nommé d'un membre (lot BA, docs/spec-inscription-invites.md). */
export interface Invite {
  /** Tiré par le serveur ; sert au retrait d'un seul invité. */
  id: string;
  /** « Prénom et nom » en un seul champ (Q11). */
  nom: string;
  /** ISO, quand le membre l'a ajouté. */
  le: string;
}

/** `evenements/{id}/invites/{uid}` : les invités nommés d'un membre, même id que son inscription. Lu par ce membre et
 *  par qui gère l'évènement (firestore.rules, canSeeNomsInvites) ; écrit par le serveur seul. */
export interface InvitesDuMembre {
  /** uid du membre (id du document). */
  id: string;
  parUid: string;
  parNom: string;
  liste: Invite[];
}

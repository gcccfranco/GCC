// Quelle fonction de droits s'applique à chaque collection.
import * as d from "../droits";
import type { Contexte } from "../droits";
import type { CleCollection, Donnees } from "./types";

export type Acces = {
  /** Identifiants des parents, dans l'ordre du chemin. */
  parents: string[];
  /** "" pour une requête sur la collection. */
  id: string;
  /** Le document tel qu'il est en base ; null s'il n'existe pas. */
  avant: Donnees | null;
  /** Lire un autre document (setlist parente, programme…). */
  voir: (cle: CleCollection, parent: string, id: string) => Promise<Donnees | null>;
};

type Oui = boolean | Promise<boolean>;

export type Regle = {
  lire: (c: Contexte, a: Acces) => Oui;
  /** Droit de lancer une requête ; chaque document est ensuite filtré par `lire`. */
  lister: (c: Contexte, a: Acces) => Oui;
  /** Requête sur tous les parents à la fois (collection group). */
  groupe?: (c: Contexte) => boolean;
  creer: (c: Contexte, a: Acces, apres: Donnees) => Oui;
  modifier: (c: Contexte, a: Acces & { avant: Donnees }, apres: Donnees) => Oui;
  supprimer: (c: Contexte, a: Acces) => Oui;
};

const non = () => false;
const lectureSeule = (lire: Regle["lire"]): Regle => ({ lire, lister: lire, creer: non, modifier: non, supprimer: non });

const setlistDe = (a: Acces) => a.voir("setlists", "", a.parents[0]);
const reunionDe = (a: Acces) => a.voir("evenements", "", a.parents[0]);
const programmeDe = (a: Acces) => a.voir("programmes", "", a.parents[0]);
const tacheDe = (a: Acces) => a.voir("equipes/taches", a.parents[0], a.parents[1]);
const programmeFete = async (a: Acces, apres: Donnees) =>
  typeof apres.fete === "string" ? a.voir("programmes", "", apres.fete) : null;

/** harmonie/{chant}/rejets et .../idees */
const contribution: Regle = {
  lire: (c) => d.rejetsHarmonie.lire(c),
  lister: (c) => d.rejetsHarmonie.lire(c),
  creer: (c, _, apres) => d.rejetsHarmonie.creer(c, apres),
  modifier: (c, a, apres) => d.rejetsHarmonie.modifier(c, a.avant, apres),
  supprimer: (c, a) => a.avant !== null && d.rejetsHarmonie.supprimer(c, a.avant),
};

/** Document nommé {uid}__... : à son propriétaire seul, sans requête. */
const aSoi = (droit: typeof d.annotations): Regle => ({
  lire: (c, a) => droit.lire(c, a.id),
  lister: non,
  creer: (c, a) => droit.ecrire(c, a.id),
  modifier: (c, a) => droit.ecrire(c, a.id),
  supprimer: (c, a) => droit.ecrire(c, a.id),
});

/** Document nommé par l'uid, réservé à l'intéressé. */
const personnel = (droit: typeof d.onboarding): Regle => ({
  lire: (c, a) => droit.lire(c, a.id),
  lister: non,
  creer: (c, a) => droit.ecrire(c, a.id),
  modifier: (c, a) => droit.ecrire(c, a.id),
  supprimer: (c, a) => droit.ecrire(c, a.id),
});

export const ACCES: Record<CleCollection, Regle> = {
  setlists: {
    lire: (c) => d.setlists.lire(c),
    lister: (c) => d.setlists.lire(c),
    creer: (c, _, apres) => d.setlists.creer(c, apres),
    modifier: (c, a, apres) => d.setlists.modifier(c, a.avant, apres),
    supprimer: (c, a) => a.avant !== null && d.setlists.supprimer(c, a.avant),
  },
  "setlists/history": {
    lire: (c) => d.historiqueSetlist.lire(c),
    lister: (c) => d.historiqueSetlist.lire(c),
    creer: async (c, a, apres) => d.historiqueSetlist.creer(c, await setlistDe(a), apres),
    modifier: async (c, a, apres) => d.historiqueSetlist.modifier(c, await setlistDe(a), a.avant, apres),
    supprimer: non,
  },
  "setlists/versions": {
    lire: (c) => d.versionsChant.lire(c),
    lister: (c) => d.versionsChant.lire(c),
    creer: (c, a, apres) => d.versionsChant.ecrire(c, a.id, apres),
    modifier: (c, a, apres) => d.versionsChant.ecrire(c, a.id, apres),
    supprimer: (c, a) => d.versionsChant.supprimer(c, a.id),
  },

  programmes: {
    lire: (c) => d.programmes.lire(c),
    lister: (c) => d.programmes.lire(c),
    creer: (c) => d.programmes.ecrire(c),
    modifier: (c) => d.programmes.ecrire(c),
    supprimer: (c) => d.programmes.ecrire(c),
  },
  "programmes/creneaux": {
    lire: (c) => d.creneaux.lire(c),
    lister: (c) => d.creneaux.lire(c),
    creer: async (c, a, apres) => d.creneaux.creer(c, await programmeDe(a), apres),
    modifier: async (c, a, apres) => d.creneaux.modifier(c, await programmeDe(a), a.avant, apres),
    supprimer: (c, a) => a.avant !== null && d.creneaux.supprimer(c, a.avant),
  },
  reservations: {
    lire: (c) => d.reservations.lire(c),
    lister: (c) => d.reservations.lire(c),
    creer: async (c, a, apres) => d.reservations.creer(c, await programmeFete(a, apres), apres),
    modifier: async (c, a, apres) => d.reservations.modifier(c, await programmeFete(a, apres), a.avant, apres),
    supprimer: (c, a) => a.avant !== null && d.reservations.supprimer(c, a.avant),
  },

  evenements: {
    // Absent : seul un connecté peut le savoir.
    lire: (c, a) => (a.avant ? d.evenements.lire(c, a.avant) : c.auth !== null),
    // Sans compte, le filtre par document ne laisse que pour = "eglise".
    lister: () => true,
    creer: (c, _, apres) => d.evenements.creer(c, apres),
    modifier: (c, a, apres) => d.evenements.modifier(c, a.avant, apres),
    supprimer: (c, a) => a.avant !== null && d.evenements.supprimer(c, a.avant),
  },
  "evenements/inscriptions": lectureSeule((c) => d.inscriptionsEvenement.lire(c)),
  "evenements/sujets": {
    lire: async (c, a) => d.sujets.lire(c, await reunionDe(a)),
    lister: async (c, a) => d.sujets.lire(c, await reunionDe(a)),
    creer: async (c, a, apres) => d.sujets.creer(c, await reunionDe(a), apres),
    modifier: async (c, a, apres) => {
      const cible = typeof apres.reprisDans === "string" ? await a.voir("evenements", "", apres.reprisDans) : null;
      return d.sujets.modifier(c, await reunionDe(a), cible, a.avant, apres);
    },
    supprimer: async (c, a) => a.avant !== null && d.sujets.supprimer(c, await reunionDe(a), a.avant),
  },

  equipes: {
    lire: (c) => d.equipes.lire(c),
    lister: (c) => d.equipes.lire(c),
    creer: (c, a) => d.equipes.ecrire(c, a.id),
    modifier: (c, a) => d.equipes.ecrire(c, a.id),
    supprimer: (c, a) => d.equipes.ecrire(c, a.id),
  },
  "equipes/taches": {
    lire: (c, a) => d.taches.lire(c, a.parents[0]),
    lister: (c, a) => d.taches.lire(c, a.parents[0]),
    creer: (c, a, apres) => d.taches.creer(c, a.parents[0], apres),
    modifier: (c, a, apres) => d.taches.modifier(c, a.parents[0], apres),
    supprimer: (c, a) => d.taches.supprimer(c, a.parents[0]),
  },
  "equipes/taches/fois": {
    lire: (c, a) => d.fois.lire(c, a.parents[0]),
    lister: (c, a) => d.fois.lire(c, a.parents[0]),
    creer: async (c, a) => d.fois.ecrire(c, a.parents[0], await tacheDe(a)),
    modifier: async (c, a) => d.fois.ecrire(c, a.parents[0], await tacheDe(a)),
    supprimer: async (c, a) => d.fois.ecrire(c, a.parents[0], await tacheDe(a)),
  },
  groupes: {
    lire: (c) => d.groupes.lire(c),
    lister: (c) => d.groupes.lire(c),
    creer: (c, a, apres) => d.groupes.creer(c, a.id, apres),
    modifier: (c, a, apres) => d.groupes.modifier(c, a.id, a.avant, apres),
    supprimer: non,
  },

  plannings: lectureSeule(() => d.plannings.lire()),
  planningReleases: lectureSeule(() => d.planningReleases.lire()),
  "plannings/dimanches": {
    lire: () => d.dimanches.lire(),
    lister: () => d.dimanches.lire(),
    creer: (c, a, apres) => d.dimanches.ecrire(c, a.parents[0], a.id, apres),
    modifier: (c, a, apres) => d.dimanches.ecrire(c, a.parents[0], a.id, apres),
    supprimer: (c, a) => d.dimanches.supprimer(c, a.parents[0]),
  },
  "plannings/history": {
    lire: (c) => d.historiquePlanning.lire(c),
    lister: (c) => d.historiquePlanning.lire(c),
    creer: (c, a, apres) => d.historiquePlanning.creer(c, a.parents[0], apres),
    modifier: (c, a, apres) => d.historiquePlanning.modifier(c, a.parents[0], a.avant, apres),
    supprimer: non,
  },
  petitDej: {
    lire: () => d.petitDej.lire(),
    lister: () => d.petitDej.lire(),
    creer: (c, _, apres) => d.petitDej.creer(c, apres),
    modifier: (c, a, apres) => d.petitDej.modifier(c, a.avant, apres),
    supprimer: (c, a) => a.avant !== null && d.petitDej.supprimer(c, a.avant),
  },
  "users/absences": {
    lire: (c, a) => d.absences.lire(c, a.parents[0]),
    lister: (c, a) => d.absences.lire(c, a.parents[0]),
    groupe: (c) => d.absences.lireToutes(c),
    creer: (c, a, apres) => d.absences.ecrire(c, a.parents[0], apres),
    modifier: (c, a, apres) => d.absences.ecrire(c, a.parents[0], apres),
    supprimer: (c, a) => d.absences.supprimer(c, a.parents[0]),
  },

  annotations: aSoi(d.annotations),
  pushSubscriptions: aSoi(d.pushSubscriptions),
  partitions: {
    lire: (c, a) => d.partitions.lire(c, a.id, a.avant),
    lister: (c) => c.auth !== null,
    creer: (c, a, apres) => d.partitions.ecrire(c, a.id, apres),
    modifier: (c, a, apres) => d.partitions.ecrire(c, a.id, apres),
    supprimer: (c, a) => d.partitions.supprimer(c, a.id),
  },

  harmonie: lectureSeule((c) => d.harmonie.lire(c)),
  "harmonie/rejets": contribution,
  "harmonie/idees": contribution,

  annonces: {
    lire: (c) => d.annonces.lire(c),
    lister: (c) => d.annonces.lire(c),
    creer: (c, _, apres) => d.annonces.creer(c, apres),
    modifier: (c, a) => d.annonces.modifier(c, a.avant),
    supprimer: (c, a) => a.avant !== null && d.annonces.supprimer(c, a.avant),
  },
  songProposals: {
    lire: (c) => d.songProposals.lire(c),
    lister: (c) => d.songProposals.lire(c),
    creer: (c, _, apres) => d.songProposals.creer(c, apres),
    modifier: (c) => d.songProposals.modifier(c),
    supprimer: (c) => d.songProposals.supprimer(c),
  },
  reports: {
    lire: (c) => d.reports.lire(c),
    lister: (c) => d.reports.lire(c),
    creer: non, // /api/report
    modifier: (c) => d.reports.modifier(c),
    supprimer: (c) => d.reports.supprimer(c),
  },
  notifications: lectureSeule((c) => d.notifications.lire(c)),
  notifLog: lectureSeule(non),
  usage: {
    lire: (c) => d.usage.lire(c),
    lister: (c) => d.usage.lire(c),
    creer: (c, a) => d.usage.ecrire(c, a.id),
    modifier: (c, a) => d.usage.ecrire(c, a.id),
    supprimer: non,
  },

  surveyResponses: {
    lire: (c, a) => d.surveyResponses.lire(c, a.id),
    lister: (c) => d.surveyResponses.lire(c, ""), // admins
    creer: (c, a, apres) => d.surveyResponses.ecrire(c, a.id, apres),
    modifier: (c, a, apres) => d.surveyResponses.ecrire(c, a.id, apres),
    supprimer: (c) => d.surveyResponses.supprimer(c),
  },
  notifPrefs: {
    lire: (c) => d.notifPrefs.lire(c),
    lister: (c) => d.notifPrefs.lire(c),
    creer: (c, a) => d.notifPrefs.ecrire(c, a.id),
    modifier: (c, a) => d.notifPrefs.ecrire(c, a.id),
    supprimer: (c, a) => d.notifPrefs.ecrire(c, a.id),
  },
  coursProgres: {
    lire: (c, a) => d.coursProgres.lire(c, a.id),
    lister: (c) => d.coursProgres.lire(c, ""), // admins
    creer: (c, a) => d.coursProgres.ecrire(c, a.id),
    modifier: (c, a) => d.coursProgres.ecrire(c, a.id),
    supprimer: (c, a) => d.coursProgres.ecrire(c, a.id),
  },
  onboarding: personnel(d.onboarding),
  backOffice: personnel(d.backOffice),
};

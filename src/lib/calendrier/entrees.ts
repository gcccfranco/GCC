// Sources du calendrier du Back-Office (lot U8, tranche C2, docs/spec-calendrier.md).
// Une seule fonction pure produit la liste des entrées d'une période ; la
// grille, l'agenda, le panneau du jour et le widget la lisent. Aucun droit
// nouveau : chaque source garde sa règle (access.ts), rien à publier.
// Dates ISO « AAAA-MM-JJ » et heures « HH:MM », comparées comme du texte.

import {
  canEditCreneau,
  canEditEvenement,
  canReserverPour,
  canSeeEvenement,
  canSeeSetlist,
  equipeDuPour,
  equipesDe,
  estDeLEquipe,
  estReferentDe,
  estReunion,
  isAdminUser,
  visibleCategories,
} from "@/lib/access";
import { lienOngletSheet, type EntreeSheet } from "@/lib/evenements/sheet";
import type { FSSetlist } from "@/types/setList";
import { estLibre } from "@/lib/petitdej/lignes";
import { casesVides } from "@/lib/planning/casesVides";
import { GRILLE_CAMPUS_MATIN, GRILLE_CAMPUS_SOIR, PREMIERE_ANNEE_APP } from "@/lib/planning/grilles";
import type { ServiceEntry, SetlistSeance } from "@/lib/planning/names";
import { EDD_CLASSES } from "@/lib/planning/utils";
import { ficheEvenement } from "@/lib/navigation";
import { feteDe } from "@/lib/scene/fetes";
import { quiCategories } from "@/lib/scene/rappels";
import { PLANNING_COLORS, categoryColor, categoryLabel, serviceColor } from "@/lib/serviceColors";
import { GRILLES_DU_SERVICE, SERVICES, seancesDesServices } from "@/lib/tableauDeBord/donnees";
import { aFairePour, addDays, echeancesDe } from "@/lib/taches/echeances";
import { nomEquipe } from "@/lib/taches/messages";
import type { Evenement } from "@/types/evenement";
import type { Creneau, Programme } from "@/types/programme";
import type { LignePetitDej } from "@/types/petitDej";
import type { Fois, Tache } from "@/types/tache";
import type { NotifLang, UserProfile } from "@/types/user";
import { libelleQui } from "@/lib/fetes/qui";
import { langueSalle, lieuAffiche } from "@/lib/salles/salles";

export type SourceCalendrier = "services" | "evenements" | "taches" | "reunions" | "scene" | "petitDej" | "setlists";

/** Les sept sources, dans l'ordre où elles se suivent dans un jour. */
export const SOURCES: readonly SourceCalendrier[] = ["services", "evenements", "reunions", "scene", "taches", "petitDej", "setlists"];

/** Ordre des pastilles et de la feuille « Sources » (planche, § Écrans) : Tâches avant Réunions. */
export const ORDRE_PASTILLES: readonly SourceCalendrier[] = ["services", "evenements", "taches", "reunions", "scene", "petitDej", "setlists"];

/** Pastilles allumées d'office (Q11) : toutes sauf Setlists. */
export const SOURCES_D_OFFICE: readonly SourceCalendrier[] = SOURCES.filter((s) => s !== "setlists");

/** Couleurs de la planche, rangées avec le calendrier et non dans
 *  serviceColors.ts (Q1, questions 1 et 2) : le point ; les fonds teintés sont des jetons de `globals.css`
 *  (`--cal-*`, clair et sombre). */
export const COULEURS_CALENDRIER = {
  evenements: { point: "#e0a100" },
  taches: { point: "#8e8e93" },
  reunions: { point: "#6b4a8e" },
} as const;

export interface EntreeCalendrier {
  source: SourceCalendrier;
  /** `${source}:${id}:${date}` : une tâche répétée a une entrée par échéance. */
  cle: string;
  /** AAAA-MM-JJ ; un évènement sur plusieurs jours a une entrée par jour. */
  date: string;
  /** « HH:MM » ou "". */
  heure: string;
  heureFin: string;
  titre: string;
  /** « Présidence : … », « 20:00 · Salle 2 », « DA · échéance ». */
  detail: string;
  /** Évènements et réunions avec inscrits : « 12/40 », ou « 12 » sans limite de places. */
  compteur?: string;
  /** La phrase complète du compteur : « 12 inscrits sur 40 places ». */
  compteurAria?: string;
  /** Toutes les places sont prises : « Complet » remplace le compteur. */
  complet?: boolean;
  couleur: string;
  /** Lue dans le Sheet des évènements : lecture seule. */
  duSheet: boolean;
  /** Gardée par « Seulement moi ». */
  moi: boolean;
  /** Droits existants (Q2) et règles de Q6, par peutDeplacer. */
  deplacable: boolean;
  /** Fiche, page de l'équipe, setlist, onglet du Sheet. */
  lien: string;
  /** Services seulement : colonnes à remplir (clés `planning.roles.*`), « Cases vides : … »
   *  du panneau du jour ; absent quand rien ne manque ou que le planning n'est pas lu. */
  vides?: string[];
  /** Services seulement : la setlist publiée de ce service (même jour, même catégorie,
   *  même moment au Campus), « Setlist « Culte du 11 octobre » · 4 chants » du panneau du
   *  jour (planche bo-calendrier), même pastille Setlists éteinte. */
  setlist?: { titre: string; chants: number };
  /** Tâche répétée : elle ne se glisse pas, « Change la répétition dans la tâche » (Q6). */
  repetee?: boolean;
}

/** Profil lu par le calendrier ; `dansEquipes` vient avec les réunions
 *  d'équipe de U6 (R4), absent avant. */
export type ProfilCalendrier = UserProfile & { dansEquipes?: string[] };

type Utilisateur = { uid: string; email?: string | null };

/** Ce que la page a lu, source par source. */
export interface DonneesCalendrier {
  /** Séances du planning (`setlistSeances`) ; un trimestre non publié seulement pour qui le remplit ou le publie. */
  seances: SetlistSeance[];
  /** Mes services (`findMyServices` sur mon nom de planning). */
  mesServices: Pick<ServiceEntry, "date" | "service" | "moment">[];
  /** Entrées du Sheet des évènements (`lireSheetEvenements`). */
  sheet: EntreeSheet[];
  /** Évènements et réunions de l'app (`listEvenements`). */
  evenements: Evenement[];
  /** Ids des évènements où je suis inscrit. */
  mesInscriptions: string[];
  /** Tâches de mes équipes, avec leurs fois. */
  taches: { tache: Tache; fois: Fois[] }[];
  /** Éditions de la scène affichées (`editionsAffichees` : Pâques et Noël), chacune avec ses créneaux. */
  scene: { programme: Programme; creneaux: Creneau[] }[];
  /** Lignes du petit déj (`lirePetitDej`, U3 ; `uid` = l'inscrit par « Je m'inscris », "" pour
   *  une ligne posée pour quelqu'un) ; null = lecture en échec (rien, jamais « Libre »). */
  petitDej: Pick<LignePetitDej, "id" | "dimanche" | "nom" | "uid">[] | null;
  /** Setlists (`getSetlists`). */
  setlists: FSSetlist[];
  /** Lignes des plannings dont on montre les cases vides (`lireGrilles`), par clé de grille. */
  grilles?: Record<string, string[][]>;
}

interface ContexteCalendrier {
  user: Utilisateur;
  profile: ProfilCalendrier | null;
  lang: NotifLang;
  today: string;
  /** Le nom d'un service dans la langue de l'interface (`libelleService`). */
  service?: (categorie: string) => string;
}

// ─── Libellés ────────────────────────────────────────────────────────────────

const MOTS = {
  fr: {
    presidence: (nom: string) => `Présidence : ${nom}`,
    // Phrase complète du compteur d'inscrits (nom accessible, feuille du détail).
    inscrits: (n: number, max: number | null) =>
      max ? `${n} inscrit${n > 1 ? "s" : ""} sur ${max} places` : `${n} inscrit${n > 1 ? "s" : ""}`,
    echeance: "échéance",
    scene: "Scène",
    petitDej: "Petit déj",
    libre: "Libre",
    edd: "EDD",
    chants: (n: number) => `${n} chant${n > 1 ? "s" : ""}`,
  },
  "zh-CN": {
    presidence: (nom: string) => `司会：${nom}`,
    inscrits: (n: number, max: number | null) => (max ? `已报名 ${n} 人，共 ${max} 个名额` : `已报名 ${n} 人`),
    echeance: "截止",
    scene: "舞台",
    petitDej: "早餐",
    libre: "空闲",
    edd: "主日学",
    chants: (n: number) => `${n} 首`,
  },
} as const;

const plage = (heure: string, heureFin: string) => (heure && heureFin ? `${heure} – ${heureFin}` : heure);
const joindre = (parts: string[]) => parts.filter(Boolean).join(" · ");
const dans = (date: string, debut: string, fin: string) => !!date && date >= debut && date <= fin;

// ─── Droits ──────────────────────────────────────────────────────────────────

/** Ce qu'on demande à déplacer. « sheet » : une entrée du Sheet des évènements. */
type CibleDeplacement =
  | { source: "evenements" | "reunions"; evenement: Pick<Evenement, "pour" | "organisateurUid" | "date"> }
  | { source: "taches"; tache: Pick<Tache, "equipe" | "repetition">; date: string; fois: Fois[] }
  | { source: "scene"; creneau: Pick<Creneau, "auteurUid" | "qui" | "dimanche">; programme: Pick<Programme, "ouvert" | "quiAutorises"> }
  | { source: "services" | "sheet" | "setlists" | "petitDej" };

/** Peut-on soulever cette entrée (Q5, Q6) ? Évènement et réunion : organisateur
 *  et coordination (canEditEvenement), pas avant aujourd'hui. Tâche : unique,
 *  référent de son équipe ou admin (EQ8), pas terminée (même passée). Créneau : son auteur s'il peut
 *  réserver pour son groupe (canReserverPour), la coordination toujours, pas
 *  avant aujourd'hui. Le reste ne bouge jamais. Le jour visé (aujourd'hui au
 *  plus tôt, créneau libre de la grille) se vérifie au dépôt (C6). */
export function peutDeplacer(
  user: Utilisateur | null,
  profile: ProfilCalendrier | null,
  cible: CibleDeplacement,
  today: string,
): boolean {
  if (!user) return false;
  switch (cible.source) {
    case "evenements":
    case "reunions":
      return cible.evenement.date >= today && canEditEvenement(user, profile, cible.evenement);
    case "taches":
      return (
        !cible.tache.repetition &&
        estReferentDe(user, profile, cible.tache.equipe) &&
        !cible.fois.some((f) => f.date === cible.date && f.etat === "terminee")
      );
    case "scene":
      return (
        cible.creneau.dimanche >= today &&
        canEditCreneau(user, profile, cible.creneau) &&
        canReserverPour(user, profile, cible.programme, cible.creneau.qui)
      );
    default:
      return false;
  }
}

/** Pastilles à montrer (Q2), dans l'ordre de la planche : une source n'apparaît que si
 *  la personne a quelque chose à y voir — Tâches et Réunions : une équipe (Louange élargi,
 *  EQ14) ; un admin toujours. */
export function sourcesPermises(user: Utilisateur | null, profile: ProfilCalendrier | null): SourceCalendrier[] {
  const admin = isAdminUser(user);
  const equipes = equipesDe(profile).length > 0;
  return ORDRE_PASTILLES.filter((s) => (s === "taches" || s === "reunions" ? admin || equipes : true));
}

/** Pastilles allumées et « Seulement moi ». */
export function filtrerEntrees(
  entrees: EntreeCalendrier[],
  filtre: { sources: readonly SourceCalendrier[]; seulementMoi: boolean },
): EntreeCalendrier[] {
  return entrees.filter((e) => filtre.sources.includes(e.source) && (!filtre.seulementMoi || e.moi));
}

// ─── Sources ─────────────────────────────────────────────────────────────────

/** « AAAA-MM-JJ » : une date tapée sur cinq chiffres (le champ date de Chrome l'accepte) n'en est pas une. */
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function lienPlanning(category: string): string {
  if (category === "Culte Francophone") return "/planning/culte";
  if (category.startsWith("Groupe ")) return "/planning/groupes";
  if (category === "EDD") return "/planning/edd";
  if (category === "Campus") return "/planning/campus";
  if (category === "Intergroupe") return "/planning/intergroupe";
  if (category === "Interfranco") return "/planning/interfranco";
  return "/planning";
}

/** Catégorie d'un service de « Mes services » (« Culte Franco », « EDD 中班 »). */
function categorieDuService(service: string): string {
  if (service === "Culte Franco") return "Culte Francophone";
  if (service.startsWith("EDD ")) return "EDD";
  if (service.startsWith("Campus")) return "Campus";
  return service;
}

/** Les grilles d'une séance : celles de sa catégorie, du même moment au Campus. */
const grillesDeLaSeance = (s: SetlistSeance) =>
  (GRILLES_DU_SERVICE[s.category] ?? []).filter(
    (g) => !s.moment || g.key === (s.moment === "matin" ? GRILLE_CAMPUS_MATIN : GRILLE_CAMPUS_SOIR).key,
  );

/** « Cases vides » (calcul du widget 4 de U6) des grilles lues de ces séances, aujourd'hui et après. */
function videsDe(d: DonneesCalendrier, c: ContexteCalendrier, seances: SetlistSeance[], date: string): string[] | undefined {
  if (date < c.today || !d.grilles) return undefined;
  const cles = seances
    .flatMap(grillesDeLaSeance)
    .flatMap((g) => (d.grilles![g.key] ? casesVides(g, d.grilles![g.key], [date]) : []))
    .flatMap((v) => v.colonnes.map((col) => col.i18n));
  return cles.length ? [...new Set(cles)] : undefined;
}

/** La setlist publiée d'une séance : même jour, même catégorie, même moment au Campus, et que je vois. */
function setlistDe(d: DonneesCalendrier, c: ContexteCalendrier, s: SetlistSeance): EntreeCalendrier["setlist"] {
  const x = d.setlists.find(
    (l) => !l.isDraft && l.date === s.date && l.category === s.category && (!s.moment || !l.moment || l.moment === s.moment)
      && canSeeSetlist(c.user, c.profile, l),
  );
  return x ? { titre: x.title, chants: x.items.length } : undefined;
}

/** Dès 2027, un dimanche à venir sans aucune case remplie paraît aussi, avec ses cases vides, pour qui remplit ou publie ce
 *  planning (grilles lues) (Timothée, 31/12/2026). */
function seancesVides(d: DonneesCalendrier, c: ContexteCalendrier, debut: string, fin: string): SetlistSeance[] {
  if (!d.grilles) return [];
  const annees = [...new Set([debut, fin].map((x) => Number(x.slice(0, 4))))].filter((a) => a >= PREMIERE_ANNEE_APP);
  const cle = (s: SetlistSeance) => `${s.category}|${s.moment ?? ""}|${s.date}`;
  const connues = new Set(d.seances.map(cle));
  const lus = SERVICES.filter((s) => GRILLES_DU_SERVICE[s].some((g) => d.grilles![g.key]));
  return annees.length
    ? seancesDesServices(d.grilles, lus, annees).filter((s) => annees.includes(Number(s.date.slice(0, 4))) && s.date >= c.today && !connues.has(cle(s)))
    : [];
}

function services(d: DonneesCalendrier, c: ContexteCalendrier, debut: string, fin: string): EntreeCalendrier[] {
  const m = MOTS[c.lang];
  const classes = EDD_CLASSES as readonly string[];
  const out: EntreeCalendrier[] = [];
  const edd = new Map<string, SetlistSeance[]>();
  for (const s of [...d.seances, ...seancesVides(d, c, debut, fin)]) {
    if (!dans(s.date, debut, fin)) continue;
    if (classes.includes(s.category)) {
      edd.set(s.date, [...(edd.get(s.date) ?? []), s]);
      continue;
    }
    const id = s.moment ? `${s.category}-${s.moment}` : s.category;
    out.push({
      source: "services",
      cle: `services:${id}:${s.date}`,
      date: s.date,
      heure: "",
      heureFin: "",
      titre: (c.service ?? categoryLabel)(s.category),
      detail: s.leader ? m.presidence(s.leader) : "",
      couleur: categoryColor(s.category),
      duSheet: false,
      moi: d.mesServices.some(
        (x) => x.date === s.date && categorieDuService(x.service) === s.category && (!s.moment || !x.moment || x.moment === s.moment),
      ),
      deplacable: false,
      lien: lienPlanning(s.category),
      vides: videsDe(d, c, [s], s.date),
      setlist: setlistDe(d, c, s),
    });
  }
  // Question 6 : une seule entrée « EDD » le dimanche, les classes dans le détail.
  for (const [date, seances] of edd) {
    const rang = (s: SetlistSeance) => classes.indexOf(s.category);
    const detail = joindre([...seances].sort((a, b) => rang(a) - rang(b)).map((s) => [s.category, s.leader].filter(Boolean).join(" ")));
    out.push({
      source: "services",
      cle: `services:EDD:${date}`,
      date,
      heure: "",
      heureFin: "",
      titre: m.edd,
      detail,
      couleur: serviceColor("EDD"),
      duSheet: false,
      moi: d.mesServices.some((x) => x.date === date && categorieDuService(x.service) === "EDD"),
      deplacable: false,
      lien: lienPlanning("EDD"),
      vides: videsDe(d, c, seances, date),
    });
  }
  return out;
}

function sheet(d: DonneesCalendrier, debut: string, fin: string): EntreeCalendrier[] {
  const parJour = new Map<string, number>();
  return d.sheet
    .filter((s) => dans(s.date, debut, fin))
    .map((s) => {
      const n = parJour.get(s.date) ?? 0;
      parJour.set(s.date, n + 1);
      return {
        source: "evenements" as const,
        cle: `evenements:sheet-${n}:${s.date}`,
        date: s.date,
        heure: s.heure,
        heureFin: s.heureFin,
        titre: s.titre,
        detail: joindre([plage(s.heure, s.heureFin) || s.horaire, s.lieu, s.responsable]),
        couleur: COULEURS_CALENDRIER.evenements.point,
        duSheet: true,
        // Q3 : les noms du Sheet sont du texte libre, reliés à aucun compte.
        moi: false,
        deplacable: false,
        lien: lienOngletSheet(s.date),
      };
    });
}

function evenements(d: DonneesCalendrier, c: ContexteCalendrier, debut: string, fin: string): EntreeCalendrier[] {
  const m = MOTS[c.lang];
  // Ses équipes, Louange élargi (EQ14) : « à moi » pour une réunion, et visibilité.
  const mesEquipes = equipesDe(c.profile);
  const out: EntreeCalendrier[] = [];
  for (const e of d.evenements) {
    if (!ISO.test(e.date)) continue; // une info sans date n'est pas au calendrier ; une date mal formée non plus
    const reunion = estReunion(e);
    const equipe = equipeDuPour(e.pour);
    const visible = canSeeEvenement(c.user, c.profile, e) || (equipe !== null && mesEquipes.includes(equipe));
    if (!visible) continue;
    const source = reunion ? "reunions" : "evenements";
    const moi =
      e.organisateurUid === c.user.uid ||
      (reunion ? equipe !== null && mesEquipes.includes(equipe) : d.mesInscriptions.includes(e.id));
    // Le compteur d'inscrits n'est plus dans le détail : il a sa place à droite du titre (bo-evenements-8).
    const avecCompteur = !e.lienExterne && e.inscrits > 0;
    const compteur = avecCompteur ? (e.placesMax ? `${e.inscrits}/${e.placesMax}` : String(e.inscrits)) : undefined;
    const compteurAria = avecCompteur ? m.inscrits(e.inscrits, e.placesMax) : undefined;
    const complet = avecCompteur && !!e.placesMax && e.inscrits >= e.placesMax;
    const detail = joindre([plage(e.heure, e.heureFin), lieuAffiche(e, langueSalle(c.lang))]);
    const deplacable = peutDeplacer(c.user, c.profile, { source, evenement: e }, c.today);
    // Une fin mal formée ne compte pas ; on ne parcourt que les jours de la fenêtre.
    const dernier = ISO.test(e.dateFin) && e.dateFin > e.date ? e.dateFin : e.date;
    const de = e.date > debut ? e.date : debut;
    const jusqua = dernier < fin ? dernier : fin;
    for (let jour = de; jour <= jusqua; jour = addDays(jour, 1)) {
      const premier = jour === e.date;
      out.push({
        source,
        cle: `${source}:${e.id}:${jour}`,
        date: jour,
        // Sur plusieurs jours, l'heure ne vaut que pour le premier.
        heure: premier ? e.heure : "",
        heureFin: premier && dernier === e.date ? e.heureFin : "",
        titre: e.titre,
        detail,
        ...(compteur ? { compteur, compteurAria, complet } : {}),
        couleur: (reunion ? COULEURS_CALENDRIER.reunions : COULEURS_CALENDRIER.evenements).point,
        duSheet: false,
        moi,
        deplacable,
        // Lot G (G2) : la fiche d'une réunion est au Back-Office.
        lien: ficheEvenement(e),
      });
    }
  }
  return out;
}

function scene(d: DonneesCalendrier, c: ContexteCalendrier, debut: string, fin: string): EntreeCalendrier[] {
  const m = MOTS[c.lang];
  // Lot AO (AO-F) : `visibleCategories` rend les clés de `serviceRoles` (interrupteur coupé) ou ce que l'organigramme ouvre.
  const mesCategories = c.profile ? visibleCategories(c.profile) : [];
  // Un brouillon n'est jamais affiché (U1) ; chaque créneau mène à l'onglet de sa fête.
  return d.scene.filter(({ programme }) => programme.ouvert !== false).flatMap(({ programme, creneaux }) => creneaux
    .filter((x) => dans(x.dimanche, debut, fin))
    .map((x) => ({
      source: "scene" as const,
      cle: `scene:${x.id}:${x.dimanche}`,
      date: x.dimanche,
      heure: x.debut,
      heureFin: x.fin,
      titre: `${m.scene} · ${[x.quoi, x.qui.map((q) => libelleQui(q, c.lang === "zh-CN" ? "zh" : "fr")).join(", ")].filter(Boolean).join(" ")}`,
      detail: joindre([plage(x.debut, x.fin), x.note]),
      couleur: PLANNING_COLORS.scene,
      duSheet: false,
      moi: x.auteurUid === c.user.uid || quiCategories(x.qui).some((q) => mesCategories.includes(q)),
      deplacable: peutDeplacer(c.user, c.profile, { source: "scene", creneau: x, programme }, c.today),
      lien: `/evenements/scene/${feteDe(programme) ?? ""}`,
    })));
}

function taches(d: DonneesCalendrier, c: ContexteCalendrier, debut: string, fin: string): EntreeCalendrier[] {
  const out: EntreeCalendrier[] = [];
  for (const { tache: t, fois } of d.taches) {
    if (!estDeLEquipe(c.user, c.profile, t.equipe)) continue;
    for (const date of echeancesDe(t, debut, fin)) {
      const laFois = fois.find((f) => f.date === date) ?? null;
      out.push({
        source: "taches",
        cle: `taches:${t.id}:${date}`,
        date,
        heure: "",
        heureFin: "",
        titre: t.titre,
        detail: joindre([nomEquipe(t.equipe, c.lang, true), t.responsableNom || MOTS[c.lang].echeance]),
        couleur: COULEURS_CALENDRIER.taches.point,
        duSheet: false,
        // « Mes tâches » (aFairePour, EQ14) : à moi, ou sans responsable dans une équipe dont je suis
        // référent, pas terminée.
        moi: aFairePour([{ tache: t, date, fois: laFois }], c.user, c.profile).length > 0,
        deplacable: peutDeplacer(c.user, c.profile, { source: "taches", tache: t, date, fois }, c.today),
        lien: `/taches/${t.equipe}`,
        repetee: t.repetition ? true : undefined,
      });
    }
  }
  return out;
}

function petitDej(d: DonneesCalendrier, c: ContexteCalendrier, debut: string, fin: string): EntreeCalendrier[] {
  if (!d.petitDej) return []; // lecture en échec : rien, jamais « Libre »
  const m = MOTS[c.lang];
  const entree = (id: string, date: string, detail: string, moi: boolean): EntreeCalendrier => ({
    source: "petitDej",
    cle: `petitDej:${id}:${date}`,
    date,
    heure: "",
    heureFin: "",
    titre: m.petitDej,
    detail,
    couleur: serviceColor("Petit déj"),
    duSheet: false,
    moi,
    deplacable: false,
    lien: "/planning/table",
  });
  const lignes = d.petitDej.filter((l) => dans(l.dimanche, debut, fin));
  const out = lignes.map((l) => entree(l.id, l.dimanche, l.nom, !!l.uid && l.uid === c.user.uid));
  // « Libre » : un dimanche à venir sans ligne (estLibre de U3).
  const premier = addDays(debut, (7 - new Date(`${debut}T00:00:00Z`).getUTCDay()) % 7);
  for (let dim = premier; dim <= fin; dim = addDays(dim, 7)) {
    if (dim >= c.today && estLibre(d.petitDej, dim)) out.push(entree("libre", dim, m.libre, false));
  }
  return out;
}

function setlists(d: DonneesCalendrier, c: ContexteCalendrier, debut: string, fin: string): EntreeCalendrier[] {
  const m = MOTS[c.lang];
  return d.setlists
    .filter((s) => !s.isDraft && dans(s.date, debut, fin) && canSeeSetlist(c.user, c.profile, s))
    .map((s) => ({
      source: "setlists" as const,
      cle: `setlists:${s.id}:${s.date}`,
      date: s.date,
      heure: "",
      heureFin: "",
      titre: s.title,
      detail: joindre([(c.service ?? categoryLabel)(s.category), m.chants(s.items.length)]),
      couleur: categoryColor(s.category),
      duSheet: false,
      moi: !!s.ownerId && s.ownerId === c.user.uid,
      deplacable: false,
      lien: `/setlists/${s.id}`,
    }));
}

/** Toutes les entrées de `debut` à `fin` (inclus) que la personne a le droit
 *  de voir, triées par jour, puis Services, Évènements, Réunions, Scène,
 *  Tâches, Petit déj, Setlists, puis l'heure. Les pastilles et « Seulement
 *  moi » se posent ensuite (filtrerEntrees). */
export function entreesCalendrier(
  debut: string,
  fin: string,
  donnees: DonneesCalendrier,
  contexte: ContexteCalendrier,
): EntreeCalendrier[] {
  const toutes = [
    ...services(donnees, contexte, debut, fin),
    ...sheet(donnees, debut, fin),
    ...evenements(donnees, contexte, debut, fin),
    ...scene(donnees, contexte, debut, fin),
    ...taches(donnees, contexte, debut, fin),
    ...petitDej(donnees, contexte, debut, fin),
    ...setlists(donnees, contexte, debut, fin),
  ];
  const rang = (e: EntreeCalendrier) => SOURCES.indexOf(e.source);
  return toutes.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      rang(a) - rang(b) ||
      a.heure.localeCompare(b.heure) ||
      a.titre.localeCompare(b.titre, "fr"),
  );
}

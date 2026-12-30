// Lecture des sources de Salles (docs/spec-salles.md, § Modèle, lot 2) : les services du planning (pour la variante du
// dimanche, AR13) et les éditions affichées des fêtes (jour J ; leurs créneaux de scène sont des réservations depuis le lot 5), comme le
// Calendrier (`src/lib/calendrier/charger.ts`). Une source en panne n'empêche pas l'autre : `rates` la nomme. Firestore
// en REST seulement. Lot 4 : les évènements et réunions qui portent une salle (AR15), lus comme le Calendrier ; la
// vérification d'un formulaire d'évènement (SA12) lit les occupations d'un seul jour (`occupationsPourEvenement`).

import { listEvenements } from "@/lib/firebase/evenements";
import { listProgrammes } from "@/lib/firebase/programmes";
import { listReservations, type Reservation } from "@/lib/firebase/reservations";
import { addDays } from "@/lib/taches/echeances";
import { loadPlanningData, type PlanningData } from "@/lib/planning/names";
import { editionsAffichees } from "@/lib/scene/fetes";
import type { Evenement } from "@/types/evenement";
import { occupationsDu, type EvenementSalle, type Occupation, type SourcesSalles } from "./occupations";

/** Les services qui changent la variante d'un dimanche : les dates d'Intergroupe et d'Interfranco du planning. */
export function servicesDeVariante(planning: Pick<PlanningData, "intergroupe" | "interfranco">): SourcesSalles["services"] {
  return [
    ...planning.intergroupe.filter((r) => r[0]).map((r) => ({ date: r[0], service: "Intergroupe" })),
    ...planning.interfranco.filter((r) => r[0]).map((r) => ({ date: r[0], service: "Interfranco" })),
  ];
}

/** Jours lus après aujourd'hui : treize de la bande, six de plus pour la semaine du volet. */
const JOURS_LUS = 13 + 6;

/** La page a-t-elle lu ce jour ? Au-delà, la feuille « Réserver » le lit elle-même (audit, n° 5). */
export const jourLu = (date: string, today: string) => date >= today && date <= addDays(today, JOURS_LUS);

/** Les réservations que la page peut montrer. */
export function chargerReservations(today: string): Promise<Reservation[]> {
  return listReservations(today, addDays(today, JOURS_LUS));
}

/** Les évènements qui portent une salle ; `voir` : la personne peut-elle le voir (sinon il occupe sans être nommé). */
async function chargerEvenements(voir: (e: Evenement) => boolean): Promise<EvenementSalle[]> {
  return (await listEvenements(false)).filter((e) => e.salle).map((e) => ({
    id: e.id, titre: e.titre, date: e.date, heure: e.heure, heureFin: e.heureFin, salle: e.salle, organisateurNom: e.organisateurNom,
    ...(voir(e) ? {} : { prive: true }),
  }));
}

/** Les éditions affichées des fêtes (jour J, page d'un créneau). Lot 5 (AR20) : leurs créneaux de scène sont des
 *  réservations, lues avec les autres ; plus de lecture à part. */
async function chargerScene(today: string): Promise<SourcesSalles["scene"]> {
  return editionsAffichees(await listProgrammes(), today).map(({ programme }) => ({ programme: programme! }));
}

/** `rates` : les sources que cette lecture n'a pas pu lire (vides dans `sources`). */
export async function chargerSalles(today: string, voir: (e: Evenement) => boolean = () => true): Promise<{ sources: SourcesSalles; rates: (keyof SourcesSalles)[] }> {
  const rates: (keyof SourcesSalles)[] = [];
  const rate = (source: keyof SourcesSalles) => () => { rates.push(source); return []; };
  const [services, scene, reservations, evenements] = await Promise.all([
    loadPlanningData().then(servicesDeVariante).catch(rate("services")),
    chargerScene(today).catch(rate("scene")),
    chargerReservations(today).catch(rate("reservations")),
    chargerEvenements(voir).catch(rate("evenements")),
  ]);
  return { sources: { services, scene, reservations, evenements }, rates };
}

/** Ce qui occupe les salles un jour, relu avant d'écrire (réservations, évènements, fêtes) : une seule de ces lectures
 *  en échec rejette, rien ne s'enregistre sans elle. Le planning (la variante du dimanche), lu dans le Sheet, a ses
 *  propres données de secours. */
export async function relireJour(date: string, today: string, voir: (e: Evenement) => boolean): Promise<SourcesSalles> {
  const [services, scene, reservations, evenements] = await Promise.all([
    loadPlanningData().then(servicesDeVariante).catch(() => []),
    chargerScene(today),
    listReservations(date, date),
    chargerEvenements(voir),
  ]);
  return { services, scene, reservations, evenements };
}

/** SA12 : les occupations du jour d'un évènement, relues avant de l'écrire. */
export async function occupationsPourEvenement(date: string, today: string, voir: (e: Evenement) => boolean): Promise<Occupation[]> {
  return occupationsDu(date, await relireJour(date, today, voir));
}

/** Lot 5 (AR22) : ce que la page d'une fête lit pour dire quand la Scène est libre pendant sa saison, `du` à `au` :
 *  l'emploi du temps fixe (variante du dimanche), les réservations de Salles et des autres fêtes, les évènements. Les
 *  réservations de la fête elle-même (`fete`) se lisent à part (`listCreneaux`). Une source en panne compte pour
 *  rien, et `echec` le dit : l'écran montre peut-être trop de place, le refus à l'enregistrement relit le jour. */
export async function chargerAutresScene(du: string, au: string, today: string, fete: string, voir: (e: Evenement) => boolean): Promise<{ sources: SourcesSalles; echec: boolean }> {
  let echec = false;
  const rien = () => { echec = true; return []; };
  const [services, scene, reservations, evenements] = await Promise.all([
    loadPlanningData().then(servicesDeVariante).catch(rien),
    chargerScene(today).catch(rien),
    listReservations(du, au).catch(rien),
    chargerEvenements(voir).catch(rien),
  ]);
  return { sources: { services, scene, reservations: reservations.filter((r) => r.fete !== fete), evenements }, echec };
}

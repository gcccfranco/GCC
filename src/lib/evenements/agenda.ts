// Calculs purs du calendrier des évènements : tri, groupes par mois, passés,
// places restantes. Dates ISO comparées comme du texte.

import type { Evenement, ModeInscriptions } from "@/types/evenement";
import { avantBascule } from "@/lib/evenements/bascule";
import type { Edition, Fete } from "@/lib/scene/fetes";
import { lienOngletSheet, type EntreeSheet } from "@/lib/evenements/sheet";

export const isInfo = (e: Pick<Evenement, "type" | "date">) => e.type === "info" || !e.date;

/** Date de fin effective (dateFin si donnée, sinon la date). */
const finDe = (e: Pick<Evenement, "date" | "dateFin">) => e.dateFin || e.date;

/** Passé = terminé avant aujourd'hui. Une info sans date n'est jamais passée. */
export function isPast(e: Pick<Evenement, "type" | "date" | "dateFin">, today: string): boolean {
  return !isInfo(e) && finDe(e) < today;
}

/** Une info expirée disparaît (comme les annonces). */
export function isExpired(e: Pick<Evenement, "expiresAt">, today: string): boolean {
  return !!e.expiresAt && e.expiresAt < today;
}

/** L'évènement a commencé (les inscriptions ferment d'elles-mêmes). */
export function aCommence(e: Pick<Evenement, "type" | "date" | "heure">, nowIso: string): boolean {
  if (isInfo(e)) return false;
  return `${e.date}T${e.heure || "00:00"}` <= nowIso;
}

/** Invités qu'un membre peut inscrire avec lui (lot BA) : le réglage de l'évènement, 5 s'il est absent. */
export const INVITES_PAR_DEFAUT = 5;
export const INVITES_MAX = 10;
/** Un nom d'invité (lot BA, Q11) : « Prénom et nom » en un champ, 2 à 60 caractères, espaces rognés. */
export const NOM_INVITE_MIN = 2;
export const NOM_INVITE_MAX = 60;
/** Retrait d'un seul invité : son `id` dans la liste, ou SANS_NOM pour un des anciens invités comptés sans nom. */
export const SANS_NOM = "sansNom";
export function invitesParMembre(e: Pick<Evenement, "invitesParMembre">): number {
  const n = e.invitesParMembre;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 ? Math.min(n, INVITES_MAX) : INVITES_PAR_DEFAUT;
}

/** Places restantes (inscrits + invités déjà comptés) ; null = sans limite. */
export function placesRestantes(e: Pick<Evenement, "placesMax" | "inscrits">): number | null {
  return e.placesMax === null ? null : Math.max(0, e.placesMax - e.inscrits);
}

export const byDate = (a: Pick<Evenement, "date" | "heure">, b: Pick<Evenement, "date" | "heure">) =>
  `${a.date} ${a.heure}`.localeCompare(`${b.date} ${b.heure}`);

/** Lot AS, T6 (RS7) : les évènements épinglés, datés, non finis, non expirés, triés par date ; l'appelant en prend trois. */
export const epinglesEnGrand = (evenements: Evenement[], today: string): Evenement[] =>
  evenements.filter((e) => e.epingle && !isInfo(e) && !isPast(e, today) && !isExpired(e, today)).sort(byDate);

function monthLabel(yyyyMm: string, lang: string): string {
  const [y, m] = yyyyMm.split("-").map(Number);
  if (lang === "zh-CN") return `${y}年${m}月`;
  const s = new Date(y, m - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

interface MonthGroup<E extends Pick<Evenement, "date" | "heure">> {
  key: string;
  label: string;
  evenements: E[];
}

/** Évènements datés, triés, groupés par mois (les infos sans date sont ignorées). */
export function groupByMonth<E extends Pick<Evenement, "date" | "heure" | "type">>(evenements: E[], lang: string): MonthGroup<E>[] {
  const groups: MonthGroup<E>[] = [];
  for (const e of [...evenements].filter((x) => !isInfo(x)).sort(byDate)) {
    const key = e.date.slice(0, 7);
    let g = groups.find((x) => x.key === key);
    if (!g) { g = { key, label: monthLabel(key, lang), evenements: [] }; groups.push(g); }
    g.evenements.push(e);
  }
  return groups;
}

/** Date ISO à `days` jours avant aujourd'hui (fenêtre des passés : 3 mois ≈ 92 jours). */
export function daysAgo(today: string, days: number): string {
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - days * 86_400_000).toISOString().slice(0, 10);
}

/** Une entrée du Sheet telle que l'agenda public la montre : `responsable` et `lien` (l'onglet
 *  du mois, pour s'inscrire sur le tableau) sont vides sans compte, et pour une entrée passée ;
 *  `lien` aussi sans responsable (le Sheet n'a de bloc « INSCRIPTIONS » que sous un responsable). */
export type EntreeSheetPublique = EntreeSheet & { lien: string };

type ElementAgenda =
  | { source: "app"; date: string; heure: string; fin: string; evenement: Evenement }
  | { source: "sheet"; date: string; heure: string; fin: string; entree: EntreeSheetPublique };

/** Une fête passée (AS10, RS6) : seulement dans « Passés ». */
type ElementFete = { source: "fete"; date: string; heure: ""; fin: string; fete: Fete; annee: number; lien: string };

interface AgendaPublic {
  aVenir: { key: string; label: string; elements: ElementAgenda[] }[];
  /** Les trois derniers mois, plus récents d'abord. */
  passes: (ElementAgenda | ElementFete)[];
}

/** L'agenda public (lot U9, B2, docs/spec-evenements-2027.md Q2) : les évènements datés de l'app
 *  (déjà filtrés par ce que le lecteur peut voir) et, avant la bascule, les entrées du Sheet ;
 *  à venir par mois, passés derrière le lien. Rien de nominatif sans compte. */
export function agendaPublic(app: Evenement[], sheet: EntreeSheet[], connecte: boolean, today: string, lang: string, fetes: Edition[] = []): AgendaPublic {
  const elements: ElementAgenda[] = [
    ...app.filter((e) => !isInfo(e)).map((e) => ({ source: "app" as const, date: e.date, heure: e.heure, fin: finDe(e), evenement: e })),
    ...sheet.filter((s) => avantBascule(s.date)).map((s) => {
      const visible = connecte && s.date >= today;
      return {
        source: "sheet" as const, date: s.date, heure: s.heure, fin: s.date,
        entree: { ...s, responsable: visible ? s.responsable : "", lien: visible && s.responsable ? lienOngletSheet(s.date) : "" },
      };
    }),
  ];
  const aVenir: AgendaPublic["aVenir"] = [];
  for (const x of elements.filter((x) => x.fin >= today).sort(byDate)) {
    const key = x.date.slice(0, 7);
    let g = aVenir.find((y) => y.key === key);
    if (!g) { g = { key, label: monthLabel(key, lang), elements: [] }; aVenir.push(g); }
    g.elements.push(x);
  }
  const since = daysAgo(today, 92);
  const deFete: ElementFete[] = fetes.map((e) => ({
    source: "fete", date: e.programme!.jourJ, heure: "", fin: e.programme!.jourJ, fete: e.fete, annee: e.annee, lien: `/evenements/scene/${e.fete}`,
  }));
  const passes = [...elements, ...deFete].filter((x) => x.fin < today && x.fin >= since).sort((a, b) => b.date.localeCompare(a.date));
  return { aVenir, passes };
}

export type RefusInscription = "externe" | "fermee" | "pasEncore" | "terminee" | "commencee" | "complet";

/** Mode des inscriptions (docs/spec-inscriptions-periode.md). Un évènement
 *  d'avant le 17/09/2026 n'a que l'interrupteur `inscriptionOuverte`. */
export function modeInscriptions(e: Pick<Evenement, "inscriptions" | "inscriptionOuverte">): ModeInscriptions {
  return e.inscriptions ?? (e.inscriptionOuverte ? "auto" : "fermees");
}

/** Borne d'une période d'inscription, comparable à `nowIsoParis()` : sans heure,
 *  l'ouverture se fait à 00:00 et la fin à 23:59. */
export function borneInscription(valeur: string, sansHeure: "00:00" | "23:59"): string {
  return valeur.includes("T") ? valeur : `${valeur}T${sansHeure}`;
}

/** Pourquoi une inscription (1 personne + `invites`) serait refusée, ou null si
 *  elle passe. Même règle côté client (boutons) et côté serveur (transaction).
 *  Un lien externe (lot 11) l'emporte sur tout : l'app n'inscrit plus personne,
 *  ni fermeture, ni places, ni période ne sont évaluées. Sinon : « Fermées » par
 *  le responsable l'emporte ; les places tiennent toujours, même « Ouvertes »
 *  forcées ; en automatique : ouverture, fin, sinon début de l'évènement. */
export function refusInscription(
  e: Pick<Evenement, "type" | "date" | "heure" | "lienExterne" | "inscriptions" | "inscriptionOuverte" | "inscriptionDebut" | "inscriptionFin" | "placesMax" | "inscrits">,
  invites: number,
  nowIso: string,
): RefusInscription | null {
  if (e.lienExterne) return "externe";
  const mode = modeInscriptions(e);
  if (isInfo(e) || mode === "fermees") return "fermee";
  if (e.placesMax !== null && e.inscrits + 1 + invites > e.placesMax) return "complet";
  if (mode === "ouvertes") return null;
  if (e.inscriptionDebut && nowIso < borneInscription(e.inscriptionDebut, "00:00")) return "pasEncore";
  if (e.inscriptionFin) return nowIso > borneInscription(e.inscriptionFin, "23:59") ? "terminee" : null;
  return aCommence(e, nowIso) ? "commencee" : null;
}

/** Maintenant, en heure de Paris, « AAAA-MM-JJTHH:MM » (serveur comme navigateur). */
export function nowIsoParis(d = new Date()): string {
  const s = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(d);
  return s.replace(" ", "T");
}

import "./helpers/cleFirebase";
import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { fsDoc, presidentGroupe, signInAs, type FakeProfile } from "./helpers/fakeSession";
import {
  editionCourante, editionProche, editionsAffichees, editionsDe, etatEdition, FETES, feteDe, anneeDe, idEdition,
  jourJParDefaut, libelleEdition, paques, reglagesRepris,
} from "../src/lib/scene/fetes";
import * as dimanches from "../src/lib/scene/dimanches";
import { chargerCalendrier } from "../src/lib/calendrier/charger";
import { planDeplacement } from "../src/lib/calendrier/deplacer";
import { entreesCalendrier, type DonneesCalendrier, type EntreeCalendrier, type ProfilCalendrier } from "../src/lib/calendrier/entrees";
import { compteJours, erreursSaison, FAMILLES, lignesDuJour, saisonDe, semainesDe } from "../src/lib/scene/saison";
import { semaineCourte } from "../src/app/evenements/scene/libelles";
import { creerEdition } from "../src/lib/firebase/programmes";
import { libelleQui } from "../src/lib/fetes/qui";
import zhCN from "../src/locales/zh-CN.json";
import { enTete, estGrandEcran, estTelephone, interdireDialoguesNatifs, ongletsRail, repondreDansLeSite, verifierAgencement, verifierPleineLargeur, verifierSansDebordement } from "./helpers/agencement";
import { fermerFeuille, reglageSaison, resumeSaison, versToutesLesReservations } from "./helpers/saisonScene";
import type { Creneau, Programme } from "../src/types/programme";
import { creneauxEnReservations } from "./helpers/creneauxScene";
import { simulerAnnulation, annulerAvecMotif } from "./helpers/annulation";

// Réservation de la scène — Pâques · Noël (docs/spec-scene-paques-noel.md).
// Deux onglets fixes ; une édition par fête et par année, `programmes/{fete}-{annee}`.

/** Un programme d'avant ce lot : ni `fete` ni `annee`, identifiant quelconque. */
const prog = (over: Partial<Programme> = {}): Programme => ({
  id: "x7Kq2", nom: "Noël", jourJ: "2026-12-24", debut: "2026-10-01", passages: [],
  createdBy: "uid-alice", updatedAt: "2026-09-14T20:00:00Z", ...over,
});

// ─── P1 : la règle des fêtes (fonctions pures) ──────────────────────────────

test("fêtes : Pâques puis Noël, dans l'ordre des onglets", () => {
  expect(FETES).toEqual(["paques", "noel"]);
});

test("Pâques : calcul grégorien — 2025-04-20, 2026-04-05, 2027-03-28, 2028-04-16", () => {
  expect([2025, 2026, 2027, 2028].map(paques)).toEqual(["2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16"]);
});

test("jour J par défaut : Noël le 24 décembre, Pâques calculé", () => {
  expect(jourJParDefaut("noel", 2026)).toBe("2026-12-24");
  expect(jourJParDefaut("paques", 2027)).toBe("2027-03-28");
});

test("identifiant d'une édition : `noel-2026`, `paques-2027`", () => {
  expect(idEdition("noel", 2026)).toBe("noel-2026");
  expect(idEdition("paques", 2027)).toBe("paques-2027");
});

test("fête et année : le champ s'il est là, même contre le mois du jour J", () => {
  const p = prog({ fete: "paques", annee: 2027, jourJ: "2026-12-24" });
  expect(feteDe(p)).toBe("paques");
  expect(anneeDe(p)).toBe(2027);
});

test("ancien document : déduit du jour J — 24/12/2026 → Noël 2026, 04/04/2027 → Pâques 2027, 14/06/2026 → aucune fête", () => {
  expect([feteDe(prog()), anneeDe(prog())]).toEqual(["noel", 2026]);
  const avril = prog({ jourJ: "2027-04-04" });
  expect([feteDe(avril), anneeDe(avril)]).toEqual(["paques", 2027]);
  const mars = prog({ jourJ: "2027-03-28" });
  expect(feteDe(mars)).toBe("paques");
  const juin = prog({ jourJ: "2026-06-14" });
  expect([feteDe(juin), anneeDe(juin)]).toEqual([null, null]);
});

test("éditions d'une fête : par année décroissante, l'autre fête et les hors-fête écartés", () => {
  const programmes = [
    prog({ id: "noel-2025", jourJ: "2025-12-24" }),
    prog({ id: "ete", jourJ: "2026-06-14" }),
    prog({ id: "paques-2027", fete: "paques", annee: 2027, jourJ: "2027-03-28" }),
    prog({ id: "noel-2027", fete: "noel", annee: 2027, jourJ: "2027-12-24" }),
    prog({ id: "x7Kq2" }),
  ];
  expect(editionsDe("noel", programmes).map((p) => p.id)).toEqual(["noel-2027", "x7Kq2", "noel-2025"]);
  expect(editionsDe("paques", programmes).map((p) => p.id)).toEqual(["paques-2027"]);
});

test("deux documents pour Noël 2026 : `noel-2026` gagne, dans un ordre comme dans l'autre", () => {
  const ancien = prog({ id: "x7Kq2" });
  const canonique = prog({ id: "noel-2026", fete: "noel", annee: 2026, debut: "2026-10-05" });
  expect(editionsDe("noel", [ancien, canonique]).map((p) => p.id)).toEqual(["noel-2026"]);
  expect(editionsDe("noel", [canonique, ancien]).map((p) => p.id)).toEqual(["noel-2026"]);
  expect(editionCourante("noel", [ancien, canonique], "2026-10-09").programme?.id).toBe("noel-2026");
});

test("édition courante de Noël : 09/10/2026 → 2026 ; 28/12/2026 → 2026 ; 01/01/2027 → 2027", () => {
  const programmes = [prog()];
  expect(editionCourante("noel", programmes, "2026-10-09")).toEqual({ fete: "noel", annee: 2026, programme: programmes[0] });
  expect(editionCourante("noel", programmes, "2026-12-28")).toEqual({ fete: "noel", annee: 2026, programme: programmes[0] });
  expect(editionCourante("noel", programmes, "2026-12-31").annee).toBe(2026);
  expect(editionCourante("noel", programmes, "2027-01-01")).toEqual({ fete: "noel", annee: 2027, programme: null });
});

test("édition courante de Noël : jour J avancé au 20/12 → 2027 dès le 28/12", () => {
  const programmes = [prog({ jourJ: "2026-12-20" })];
  expect(editionCourante("noel", programmes, "2026-12-27").annee).toBe(2026);
  expect(editionCourante("noel", programmes, "2026-12-28")).toEqual({ fete: "noel", annee: 2027, programme: null });
});

test("édition courante de Pâques au 09/10/2026 → 2027, sans aucun document", () => {
  expect(editionCourante("paques", [], "2026-10-09")).toEqual({ fete: "paques", annee: 2027, programme: null });
  const p27 = prog({ id: "paques-2027", fete: "paques", annee: 2027, jourJ: "2027-03-28", debut: "2027-02-01" });
  expect(editionCourante("paques", [prog(), p27], "2026-10-09").programme?.id).toBe("paques-2027");
});

test("état : les six états de Noël 2026, chacun sur sa date (fermeture absente = dimanche 20/12)", () => {
  const ed = (programme: Programme | null) => ({ fete: "noel" as const, annee: 2026, programme });
  expect(etatEdition(ed(null), "2026-10-09")).toBe("aucune");
  expect(etatEdition(ed(prog({ ouvert: false })), "2026-10-09")).toBe("brouillon");
  expect(etatEdition(ed(prog({ ouvert: true })), "2026-09-30")).toBe("bientot");
  expect(etatEdition(ed(prog({ ouvert: true })), "2026-10-01")).toBe("ouvertes");
  expect(etatEdition(ed(prog({ ouvert: true })), "2026-12-20")).toBe("ouvertes");
  expect(etatEdition(ed(prog({ ouvert: true })), "2026-12-21")).toBe("fermees");
  expect(etatEdition(ed(prog({ ouvert: true })), "2026-12-24")).toBe("fermees");
  expect(etatEdition(ed(prog({ ouvert: true })), "2026-12-25")).toBe("passee");
  expect(etatEdition(ed(prog({ ouvert: true })), "2026-12-31")).toBe("passee");
});

test("état : la fermeture de la saison (`fin`) l'emporte sur le dernier dimanche", () => {
  const ed = { fete: "noel" as const, annee: 2026, programme: prog({ fin: "2026-12-13" }) };
  expect(etatEdition(ed, "2026-12-13")).toBe("ouvertes");
  expect(etatEdition(ed, "2026-12-14")).toBe("fermees");
});

test("état : un document sans `ouvert` compte comme lancé", () => {
  const ed = { fete: "noel" as const, annee: 2026, programme: prog() };
  expect(etatEdition(ed, "2026-10-09")).toBe("ouvertes");
});

test("éditions affichées : ni un brouillon ni une fête sans document", () => {
  const brouillon = prog({ id: "paques-2027", fete: "paques", annee: 2027, jourJ: "2027-03-28", debut: "2027-02-01", ouvert: false });
  expect(editionsAffichees([prog(), brouillon], "2026-10-09")).toEqual([{ fete: "noel", annee: 2026, programme: prog() }]);
  expect(editionsAffichees([prog()], "2026-10-09").map((e) => e.fete)).toEqual(["noel"]);
  expect(editionsAffichees([], "2026-10-09")).toEqual([]);
  const lancee = { ...brouillon, ouvert: true };
  expect(editionsAffichees([prog(), lancee], "2026-10-09").map((e) => e.fete)).toEqual(["paques", "noel"]);
});

test("éditions affichées : Noël passé reste affiché jusqu'à J + 7, puis disparaît", () => {
  expect(editionsAffichees([prog()], "2026-12-31").map((e) => e.annee)).toEqual([2026]);
  expect(editionsAffichees([prog()], "2027-01-01")).toEqual([]);
});

test("réglages repris : Noël 2026 → Noël 2027 ouvert le 01/10/2027, mêmes plages, brouillon, ordre vide", () => {
  const trois = [...FAMILLES[0].qui, ...FAMILLES[1].qui, ...FAMILLES[2].qui];
  const plages = [{ jour: 6, debut: "10:00", fin: "12:00" }, { jour: 0, debut: "14:00", fin: "19:00" }];
  const noel2026 = prog({
    fin: "2026-12-20", plages, quiAutorises: trois, ouvert: true,
    passages: [{ quoi: "Chant", qui: ["Gp Paix"], titre: "Hymne" }],
  });
  expect(reglagesRepris(noel2026, "noel", 2027)).toEqual({
    nom: "Noël 2027", fete: "noel", annee: 2027, jourJ: "2027-12-24", debut: "2027-10-01",
    plages, quiAutorises: trois, passages: [], ouvert: false,
  });
});

test("réglages repris : l'écart d'ouverture suit le jour J (Pâques 2026 ouvert 8 semaines avant → Pâques 2027 aussi)", () => {
  const p26 = prog({ id: "paques-2026", fete: "paques", annee: 2026, nom: "Pâques", jourJ: "2026-04-05", debut: "2026-02-08" });
  const r = reglagesRepris(p26, "paques", 2027);
  expect(r.jourJ).toBe("2027-03-28");
  expect(r.debut).toBe("2027-01-31");
  // Un ancien document sans saison donne les défauts de U1.
  expect(r.plages).toEqual([{ jour: 0, debut: "14:00", fin: "19:00" }]);
  expect(r.quiAutorises).toEqual([]);
});

test("réglages repris : sans précédent → Pâques 2027 ouvert le lundi 01/02/2027, dimanche 14:00–19:00, tout membre", () => {
  expect(reglagesRepris(null, "paques", 2027)).toEqual({
    nom: "Pâques 2027", fete: "paques", annee: 2027, jourJ: "2027-03-28", debut: "2027-02-01",
    plages: [{ jour: 0, debut: "14:00", fin: "19:00" }], quiAutorises: [], passages: [], ouvert: false,
  });
  // Noël 2026 tombe un jeudi : semaine du lundi 21/12, sept semaines avant → lundi 2 novembre.
  expect(reglagesRepris(null, "noel", 2026).debut).toBe("2026-11-02");
});

test("titre d'une édition : calculé, dans la langue", () => {
  expect(libelleEdition("noel", 2026, "fr")).toBe("Noël 2026");
  expect(libelleEdition("paques", 2027, "fr")).toBe("Pâques 2027");
  expect(libelleEdition("noel", 2026, "zh")).toBe("圣诞节 2026");
  expect(libelleEdition("paques", 2027, "zh")).toBe("复活节 2027");
});

// ─── P2 : la grille (fonctions pures) ───────────────────────────────────────

/** Noël 2026 de la « Réussite » : du 01/10 au 20/12, samedi 10:00–12:00 et dimanche 14:00–19:00. */
const NOEL26 = saisonDe({
  ...prog(), fin: "2026-12-20",
  plages: [{ jour: 6, debut: "10:00", fin: "12:00" }, { jour: 0, debut: "14:00", fin: "19:00" }],
});

const resa = (dimanche: string, debut: string, fin: string) => ({ id: `${dimanche}-${debut}`, dimanche, debut, fin });

test("lignes : 17:00–18:30 un dimanche de la saison → les fenêtres libres 14:00–17:00 et 18:30–19:00 autour de la réservation", () => {
  const c = resa("2026-10-11", "17:00", "18:30");
  const lignes = lignesDuJour(NOEL26, "2026-10-11", [c]);
  expect(lignes.map((l) => `${l.type} ${l.debut}-${l.fin}`)).toEqual(["libre 14:00-17:00", "reserve 17:00-18:30", "libre 18:30-19:00"]);
  expect(lignes[1]).toMatchObject({ horsGrille: false, creneau: c });
  // une réservation qui déborde des plages est « hors des plages » ; un jour sans plage n'a aucune fenêtre libre
  expect(lignesDuJour(NOEL26, "2026-10-11", [resa("2026-10-11", "18:30", "20:00")]).find((l) => l.type === "reserve")).toMatchObject({ horsGrille: true });
  expect(lignesDuJour(NOEL26, "2026-10-13", [resa("2026-10-13", "15:00", "16:00")]).map((l) => l.type)).toEqual(["reserve"]);
});

test("semaines : samedi et dimanche du 01/10 au 20/12/2026 → 12 semaines du lundi au dimanche, la première « 3 – 4 oct. »", () => {
  const semaines = semainesDe(NOEL26, "2026-12-24", []);
  expect(semaines).toHaveLength(12);
  expect(semaines[0]).toEqual({ lundi: "2026-09-28", jours: ["2026-10-03", "2026-10-04"], cases: [false, false], libres: 2 });
  expect(semaines.at(-1)).toMatchObject({ lundi: "2026-12-14", jours: ["2026-12-19", "2026-12-20"] });
  expect(semaineCourte(semaines[0].jours, "fr")).toBe("3 – 4 oct.");
  expect(semaineCourte(["2026-10-31", "2026-11-01"], "fr")).toBe("31 oct. – 1er nov.");
  expect(semaineCourte(semaines[0].jours, "zh-CN")).toBe("10月3日 – 4日");
  expect(semaineCourte(["2026-10-31", "2026-11-01"], "zh-CN")).toBe("10月31日 – 11月1日");
});

test("semaines : une case par jour réservable, pleine = plus rien de libre ; un mardi ne compte pas", () => {
  const creneaux = [
    resa("2026-10-10", "10:00", "12:00"), resa("2026-10-11", "16:00", "17:00"),
    resa("2026-10-13", "15:00", "16:00"), // un mardi : hors des jours, ne compte pas
  ];
  const s = semainesDe(NOEL26, "2026-12-24", creneaux)[1];
  expect(s.lundi).toBe("2026-10-05");
  expect(s.cases).toEqual([true, false]);
  expect(s.libres).toBe(1);
});

test("semaines : une semaine pleine n'a plus de jour libre (« complet »)", () => {
  const pleine = [resa("2026-10-17", "10:00", "12:00"), resa("2026-10-18", "14:00", "19:00")];
  const s = semainesDe(NOEL26, "2026-12-24", pleine)[2];
  expect(s.cases.every(Boolean)).toBe(true);
  expect(s.libres).toBe(0);
});

test("compte : Pâques 2027 du 01/02, samedi 10–12 et dimanche 14–19 → 7 semaines, 14 jours ; dimanche seul → 7 jours", () => {
  const paques27 = saisonDe({
    debut: "2027-02-01", jourJ: "2027-03-28",
    plages: [{ jour: 6, debut: "10:00", fin: "12:00" }, { jour: 0, debut: "14:00", fin: "19:00" }],
  });
  expect(compteJours(paques27, "2027-03-28")).toEqual({ semaines: 7, jours: 14 });
  const dimanche = saisonDe({ debut: "2027-02-01", jourJ: "2027-03-28" });
  expect(compteJours(dimanche, "2027-03-28")).toEqual({ semaines: 7, jours: 7 });
});

test("erreurs : Pâques 2027 ouvert le 01/12/2026 croise Noël 2026 (fermé le 20/12) → `autreFete` ; ouvert le 01/02/2027 → aucune erreur", () => {
  const noel = { debut: NOEL26.debut, fin: NOEL26.fin };
  const paques27 = saisonDe({ debut: "2026-12-01", jourJ: "2027-03-28" });
  expect(erreursSaison(paques27, "2027-03-28", noel)).toEqual(["autreFete"]);
  expect(erreursSaison(paques27, "2027-03-28")).toEqual([]);
  expect(erreursSaison({ ...paques27, debut: "2027-02-01" }, "2027-03-28", noel)).toEqual([]);
  // Le croisement vaut dans les deux sens : Noël 2026 contre un Pâques 2027 ouvert le 01/12.
  expect(erreursSaison(NOEL26, "2026-12-24", { debut: "2026-12-01", fin: "2027-03-21" })).toEqual(["autreFete"]);
});

// ─── P3 : les lecteurs (calendrier, déplacer, widget, cron, création) ───────

// Tous passent à `editionsAffichees` : les éditions courantes des deux fêtes,
// sans brouillon ni fête sans document ; `currentProgramme` disparaît.

/** Noël 2026, ancien document (identifiant quelconque, ni `fete` ni `annee`), samedi 10–12 et dimanche 14–19. */
const NOEL_ANCIEN = prog({
  id: "x7Kq2", plages: [{ jour: 6, debut: "10:00", fin: "12:00" }, { jour: 0, debut: "14:00", fin: "19:00" }],
});
/** Pâques 2027, lancé (réservations le 01/02/2027), dimanche seul. */
const PAQUES_LANCE = prog({ id: "paques-2027", nom: "Pâques 2027", fete: "paques", annee: 2027, jourJ: "2027-03-28", debut: "2027-02-01", ouvert: true });
/** Noël 2026 en brouillon : n'apparaît nulle part. */
const NOEL_BROUILLON = prog({ id: "noel-2026", fete: "noel", annee: 2026, ouvert: false });

const resaDe = (id: string, dimanche: string, debut: string, fin: string): Creneau => ({
  id, dimanche, debut, fin, quoi: "Chant", qui: ["Gp Amour"], note: "", auteurUid: "u-autre", auteurNom: "Autre",
  createdAt: "2026-09-01T10:00:00Z", updatedAt: "2026-09-01T10:00:00Z",
});

const donneesVides = (): DonneesCalendrier => ({
  seances: [], mesServices: [], sheet: [], evenements: [], mesInscriptions: [], taches: [], scene: [], petitDej: [], setlists: [],
});
const CTX = {
  user: { uid: "u-moi", email: "moi@example.org" },
  profile: { uid: "u-moi", email: "moi@example.org", firstName: "Alix", lastName: "P.", serviceRoles: {} } as unknown as ProfilCalendrier,
  lang: "fr" as const,
  today: "2026-10-09",
};

test("édition la plus proche : le jour J le plus près d'aujourd'hui, avant ou après", () => {
  const editions = editionsAffichees([NOEL_ANCIEN, PAQUES_LANCE], "2026-10-09");
  expect(editions.map((e) => e.fete)).toEqual(["paques", "noel"]);
  expect(editionProche(editions, "2026-10-09")?.fete).toBe("noel");
  // Le 28/12, Noël (passé de 4 jours) reste plus proche que Pâques (dans trois mois).
  expect(editionProche(editionsAffichees([NOEL_ANCIEN, PAQUES_LANCE], "2026-12-28"), "2026-12-28")?.fete).toBe("noel");
  expect(editionProche(editionsAffichees([NOEL_ANCIEN, PAQUES_LANCE], "2027-01-02"), "2027-01-02")?.fete).toBe("paques");
  expect(editionProche([], "2026-10-09")).toBeNull();
});

test("calendrier : les créneaux de Noël 2026 et de Pâques 2027 dans la même liste, chacun vers sa fête ; un brouillon n'y est pas", () => {
  const d = donneesVides();
  d.scene = [
    { programme: NOEL_ANCIEN, creneaux: [resaDe("n1", "2026-10-11", "14:00", "15:00")] },
    { programme: PAQUES_LANCE, creneaux: [resaDe("p1", "2027-02-07", "15:00", "16:00")] },
    { programme: { ...NOEL_BROUILLON, id: "brouillon", jourJ: "2027-12-24", annee: 2027 }, creneaux: [resaDe("b1", "2026-10-18", "14:00", "15:00")] },
  ];
  const scene = entreesCalendrier("2026-10-01", "2027-03-31", d, CTX).filter((e) => e.source === "scene");
  expect(scene.map((e) => [e.cle, e.lien])).toEqual([
    ["scene:n1:2026-10-11", "/evenements/scene/noel"],
    ["scene:p1:2027-02-07", "/evenements/scene/paques"],
  ]);
});

test("calendrier : une seule lecture rend les éditions affichées des deux fêtes avec leurs créneaux, sans brouillon", async () => {
  const docs: Record<string, Record<string, unknown>> = creneauxEnReservations({
    "programmes/x7Kq2": { nom: "Noël", jourJ: "2026-12-24", debut: "2026-10-01", visible: false, passages: [], createdBy: "", updatedAt: "" },
    "programmes/paques-2027": { nom: "Pâques 2027", fete: "paques", annee: 2027, jourJ: "2027-03-28", debut: "2027-02-01", ouvert: true, passages: [], createdBy: "", updatedAt: "" },
    "programmes/noel-2027": { nom: "Noël 2027", fete: "noel", annee: 2027, jourJ: "2027-12-24", debut: "2027-10-01", ouvert: false, passages: [], createdBy: "", updatedAt: "" },
    "programmes/x7Kq2/creneaux/n1": { ...resaDe("n1", "2026-10-11", "14:00", "15:00") },
    "programmes/paques-2027/creneaux/p1": { ...resaDe("p1", "2027-02-07", "15:00", "16:00") },
    "programmes/noel-2027/creneaux/b1": { ...resaDe("b1", "2027-10-03", "14:00", "15:00") },
  });
  const avant = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const u = String(url);
    if (!u.endsWith(":runQuery")) return new Response("{}", { status: 404 });
    const parent = decodeURIComponent(u.split("/documents")[1] ?? "").replace(/^\//, "").replace(/:runQuery$/, "");
    const q = (JSON.parse(String(init?.body)) as { structuredQuery: { from: { collectionId: string }[]; where?: { fieldFilter?: { field: { fieldPath: string }; value: { stringValue?: string } } } } }).structuredQuery;
    const from = q.from[0].collectionId;
    const collection = parent ? `${parent}/${from}` : from;
    // Lot 5 (AR20) : les créneaux d'une fête se lisent par `fete ==` dans reservations.
    const egal = q.where?.fieldFilter;
    const rows = Object.entries(docs)
      .filter(([p]) => p.startsWith(`${collection}/`) && !p.slice(collection.length + 1).includes("/"))
      .filter(([p]) => !egal || docs[p][egal.field.fieldPath] === egal.value.stringValue)
      .sort(([a], [b]) => String(docs[a].jourJ ?? "").localeCompare(String(docs[b].jourJ ?? "")))
      .map(([p, data]) => ({ document: fsDoc(p, data) }));
    return new Response(JSON.stringify(rows), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  try {
    const { base } = await chargerCalendrier({ uid: "u-moi" }, null, "2026-10-09", { pourLeWidget: true });
    expect(base.scene.map((e) => [e.programme.id, e.creneaux.map((c) => c.id)])).toEqual([
      ["paques-2027", ["p1"]],
      ["x7Kq2", ["n1"]],
    ]);
  } finally {
    globalThis.fetch = avant;
  }
});

test("déplacer : un créneau de Pâques reste dans Pâques (ses plages, son programme), un créneau de Noël dans Noël", () => {
  const scene = [
    { programme: NOEL_ANCIEN, creneaux: [resaDe("n1", "2026-10-11", "14:00", "15:00")] },
    { programme: PAQUES_LANCE, creneaux: [resaDe("p1", "2027-02-07", "15:00", "16:00")] },
  ];
  const entree = (id: string, date: string): EntreeCalendrier => ({
    source: "scene", cle: `scene:${id}:${date}`, date, heure: "", heureFin: "", titre: "", detail: "", couleur: "", duSheet: false, moi: false, deplacable: true, lien: "",
  });
  const horloge = { today: "2026-10-09", maintenant: "10:00" };
  const donnees = { evenements: [], taches: [], scene };
  expect(planDeplacement(entree("p1", "2027-02-07"), "2027-02-14", donnees, horloge))
    .toMatchObject({ type: "creneau", programmeId: "paques-2027", parDefaut: { jour: "2027-02-14", debut: "15:00" } });
  // Un samedi : réservable à Noël (samedi 10–12), pas à Pâques (dimanche seul).
  expect(planDeplacement(entree("p1", "2027-02-07"), "2027-02-13", donnees, horloge)).toEqual({ type: "refus", refus: "sceneFermee" });
  expect(planDeplacement(entree("n1", "2026-10-11"), "2026-10-17", donnees, horloge))
    .toMatchObject({ type: "creneau", programmeId: "x7Kq2", places: [{ jour: "2026-10-17", debut: "10:00", fin: "11:00" }] });
});

test("création d'une édition : `POST programmes?documentId=noel-2027` ; déjà créée (409) → le changement s'applique au document existant", async () => {
  const appels: { url: string; method: string; body: string }[] = [];
  let reponse = 200;
  const avant = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    appels.push({ url: String(url), method: init?.method ?? "GET", body: String(init?.body ?? "") });
    if (init?.method === "POST" && reponse === 409) {
      return new Response(JSON.stringify({ error: { code: 409, status: "ALREADY_EXISTS" } }), { status: 409 });
    }
    return new Response(JSON.stringify({ name: "projects/gcclouange/databases/(default)/documents/programmes/noel-2027", fields: {} }), { status: 200 });
  }) as typeof fetch;
  try {
    const data = { ...reglagesRepris(null, "noel", 2027), createdBy: "uid-alice", updatedAt: "2026-12-28T10:00:00Z" };
    expect(await creerEdition("noel", 2027, data, { fin: "2027-12-19" })).toBe("noel-2027");
    expect(appels).toHaveLength(1);
    expect(appels[0].method).toBe("POST");
    expect(appels[0].url).toMatch(/\/documents\/programmes\?documentId=noel-2027$/);
    expect(appels[0].body).toContain('"fete":{"stringValue":"noel"}');
    expect(appels[0].body).toContain('"annee":{"integerValue":"2027"}');
    expect(appels[0].body).toContain('"fin":{"stringValue":"2027-12-19"}');

    appels.length = 0;
    reponse = 409;
    expect(await creerEdition("noel", 2027, data, { fin: "2027-12-19" })).toBe("noel-2027");
    expect(appels.map((a) => a.method)).toEqual(["POST", "PATCH"]);
    expect(appels[1].url).toMatch(/\/documents\/programmes\/noel-2027\?updateMask\.fieldPaths=fin&updateMask\.fieldPaths=updatedAt$/);
  } finally {
    globalThis.fetch = avant;
  }
});

test("`currentProgramme` a disparu ; le cron des rappels lit les éditions affichées", () => {
  expect("currentProgramme" in dimanches).toBe(false);
  const cron = readFileSync("src/app/api/cron/reminders/route.ts", "utf8");
  expect(cron).toMatch(/editionsAffichees\(/);
  expect(cron).not.toMatch(/currentProgramme/);
});

// Le widget « Scène » du tableau de bord a disparu (piste A, BO-B) : la scène d'Alice (pôle Événement) se lit dans À faire,
// où un évènement à elle dont un passage n'a personne donne une ligne « Attribuer » qui mène à la page Scène.
const DOCS_SCENE: Record<string, Record<string, unknown>> = {
  // Une ancienne disposition « Scène » enregistrée : elle n'a plus d'effet.
  "backOffice/uid-alice": { tableauDeBord: [{ id: "scene", taille: "m", reglages: {} }], versionTableau: 2, majLe: "2026-10-01" },
  "programmes/x7Kq2": { nom: "Noël", jourJ: "2026-12-24", debut: "2026-10-01", visible: false, passages: [], createdBy: "uid-alice", updatedAt: "" },
  "programmes/x7Kq2/creneaux/n1": { ...resaDe("n1", "2026-10-11", "14:00", "15:00"), quoi: "Sketch", qui: ["Franco"] },
  // Le dimanche 11 octobre : un passage sans personne, pour l'évènement qu'Alice organise.
  "programmes/x7Kq2/creneaux/n2": { ...resaDe("n2", "2026-10-11", "16:00", "17:00"), quoi: "Danse", qui: [] },
  "programmes/paques-2027": { nom: "Pâques 2027", fete: "paques", annee: 2027, jourJ: "2027-03-28", debut: "2027-02-01", ouvert: true, passages: [], createdBy: "uid-alice", updatedAt: "" },
  "programmes/paques-2027/creneaux/p1": { ...resaDe("p1", "2027-02-07", "15:00", "16:00"), quoi: "Danse", qui: [] },
  "programmes/noel-2027": { nom: "Noël 2027", fete: "noel", annee: 2027, jourJ: "2027-12-24", debut: "2027-10-01", ouvert: false, passages: [], createdBy: "uid-alice", updatedAt: "" },
  "evenements/soiree": {
    titre: "Veillée d'automne", type: "loisir", pour: "eglise", date: "2026-10-11", heure: "14:00", placesMax: null, inscrits: 0,
    inscriptions: "fermees", organisateurUid: "uid-alice",
  },
};
const ALICE_EVT: FakeProfile = { uid: "uid-alice", email: "alice@example.com", firstName: "Alice", lastName: "Q.", dansEquipes: ["evenementiel", "edd"], referentDe: ["evenementiel", "edd"], responsabilites: ["orga"] /* lot RS : la coordination vient du Comité Orga */ }; // lot AO : Coordination = référent EDD

async function aFaire(page: Page, docs: Record<string, Record<string, unknown>>) {
  await page.clock.setFixedTime(new Date("2026-10-09T10:00:00"));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await signInAs(page, ALICE_EVT, creneauxEnReservations(docs), "/back-office");
  await expect(page.getByRole("heading", { level: 1, name: "À faire" })).toBeVisible();
  return page.getByTestId("ligne-a-faire").filter({ hasText: "Scène :" });
}

test("À faire (ex-widget Scène) : un passage sans personne d'un évènement d'Alice donne « Attribuer », vers la page Scène", async ({ page }) => {
  const scene = await aFaire(page, DOCS_SCENE);
  await expect(scene).toHaveCount(1);
  await expect(scene).toContainText("Scène : Veillée d'automne");
  await expect(scene).toContainText("1 passage sans personne, dès le 11 octobre");
  await expect(scene.getByRole("link", { name: /^Attribuer/ })).toHaveAttribute("href", /\/back-office\/evenements\/scene\/?$/);
  // Le widget et sa grille ne sont plus là.
  await expect(page.getByTestId("grille-widgets")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Scène", exact: true })).toHaveCount(0);
});

test("À faire (ex-widget Scène) : plus de réglages de programme ; seules les éditions affichées comptent, la Pâques 2027 n'ayant rien à voir avec un évènement d'octobre", async ({ page }) => {
  const scene = await aFaire(page, DOCS_SCENE);
  await expect(scene).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Personnaliser" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Réglages du widget" })).toHaveCount(0);
  await expect(page.getByText("Pâques 2027")).toHaveCount(0);
});

test("À faire (ex-widget Scène) : un brouillon seul n'est pas lu, donc aucune ligne « Scène »", async ({ page }) => {
  const scene = await aFaire(page, {
    "backOffice/uid-alice": DOCS_SCENE["backOffice/uid-alice"],
    "evenements/soiree": DOCS_SCENE["evenements/soiree"],
    "programmes/noel-2026": { nom: "Noël 2026", fete: "noel", annee: 2026, jourJ: "2026-12-24", debut: "2026-10-01", ouvert: false, passages: [], createdBy: "uid-alice", updatedAt: "" },
    "programmes/noel-2026/creneaux/b1": { ...resaDe("b1", "2026-10-11", "14:00", "15:00"), qui: [] },
  });
  await expect(scene).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Rien à faire pour l'instant." })).toBeVisible();
});

// ─── P4 : App — onglets de fête, en-tête, états sans grille ─────────────────
// Horloge au vendredi 09/10/2026 (la « Réussite » de la spec) sauf mention.

const PASSAGES_NOEL = [
  { quoi: "Séance louange", qui: ["Franco"], titre: "Ouverture" },
  { quoi: "Chant", qui: ["EDD 小班"], titre: "Jésus est né" },
  { quoi: "Sketch", qui: ["Gp Paix"], titre: "La nuit de Bethléem" },
];
/** L'ancien Noël, sans `fete` ni `annee` ni `ouvert` : lu comme Noël 2026, lancé (Q2). */
const DOC_NOEL_ANCIEN = {
  nom: "Noël", jourJ: "2026-12-24", debut: "2026-10-01", visible: false, passages: PASSAGES_NOEL,
  plages: [{ jour: 6, debut: "10:00", fin: "12:00" }, { jour: 0, debut: "14:00", fin: "19:00" }],
  createdBy: "uid-alice", updatedAt: "2026-09-14T20:00:00Z",
};
const DOC_PAQUES_2026 = {
  nom: "Pâques 2026", fete: "paques", annee: 2026, jourJ: "2026-04-05", debut: "2026-02-09", ouvert: true,
  passages: ["Ouverture", "Le tombeau vide", "Il est vivant", "Au matin", "Louange de clôture"].map((titre) => ({ quoi: "Chant", qui: ["Franco"], titre })),
  createdBy: "uid-alice", updatedAt: "2026-04-01T10:00:00Z",
};
/** Une Pâques d'avant ce lot (identifiant au hasard, ni `fete` ni `annee`). */
const DOC_PAQUES_2025 = {
  nom: "Pâques", jourJ: "2025-04-20", debut: "2025-02-24", visible: false,
  passages: Array.from({ length: 7 }, (_, i) => ({ quoi: "Chant", qui: ["Franco"], titre: `Numéro ${i + 1} de 2025` })),
  createdBy: "uid-alice", updatedAt: "2025-04-01T10:00:00Z",
};
const DOC_PAQUES_2027_BROUILLON = {
  nom: "Pâques 2027", fete: "paques", annee: 2027, jourJ: "2027-03-28", debut: "2027-02-01", ouvert: false, passages: [],
  plages: [{ jour: 6, debut: "10:00", fin: "12:00" }, { jour: 0, debut: "14:00", fin: "19:00" }],
  createdBy: "uid-alice", updatedAt: "2026-10-05T10:00:00Z",
};
const JO_MEMBRE: FakeProfile = { uid: "uid-jo", email: "jo@example.com", firstName: "Jo", lastName: "L." };

async function ouvrirFete(page: Page, chemin: string, docs: Record<string, Record<string, unknown>> = {}, jour = "2026-10-09", qui: FakeProfile = JO_MEMBRE) {
  interdireDialoguesNatifs(page);
  await page.clock.setFixedTime(new Date(`${jour}T10:00:00`));
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  return signInAs(page, qui, creneauxEnReservations(docs), chemin);
}
const enTeteFete = (page: Page) => page.getByRole("heading", { level: 1 });
const historique = (page: Page) => page.evaluate(() => history.length);

test("P4 — rail « Évènements · Salles » (AS8) pour un membre sans aucun programme", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/paques");
  await expect(ongletsRail(page).getByRole("link")).toHaveText(["Évènements", "Salles"]);
  await expect(ongletsRail(page).getByRole("link", { name: "Évènements" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Pâques/);
  await expect(enTete(page)).not.toContainText("Évènements, salles et fêtes");
  await verifierAgencement(page);
});

test("P4 — en chinois : 复活节 et 圣诞节 dans le rail, le titre de l'édition aussi", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirFete(page, "/evenements/scene/noel", { "programmes/x7Kq2": DOC_NOEL_ANCIEN });
  await expect(ongletsRail(page).getByRole("link")).toHaveText(["活动", "场地"]);
  await expect(enTeteFete(page)).toHaveText("圣诞节 2026");
});

test("P4 — `/evenements/scene` mène à Noël le 09/10/2026 ; `/evenements/scene/ete` n'existe pas", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene", { "programmes/x7Kq2": DOC_NOEL_ANCIEN });
  await expect(page).toHaveURL(/\/evenements\/scene\/noel\/?$/);
  await expect(enTeteFete(page)).toHaveText("Noël 2026");
  const reponse = await page.goto("/evenements/scene/ete");
  expect(reponse?.status()).toBe(404);
});

test("P4 — Pâques sans document : « … ne sont pas encore ouvertes », jour J calculé, aucune grille, rien d'écrit", async ({ page }) => {
  const db = await ouvrirFete(page, "/evenements/scene/paques");
  await expect(enTeteFete(page)).toHaveText("Pâques 2027");
  await expect(page.getByText("Jour J : dimanche 28 mars 2027")).toBeVisible();
  await expect(page.getByText("Les réservations de Pâques 2027 ne sont pas encore ouvertes.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Réserver/ })).toHaveCount(0);
  await expect(page.getByText("Comment réserver ?")).toBeVisible();
  expect(db.writes.filter((w) => /^(programmes|reservations)/.test(w.path))).toHaveLength(0);
});

test("P4 — brouillon ouvert au 01/02 : « Les réservations ouvriront le lundi 1er février », sans grille", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/paques", { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON });
  await expect(page.getByText("Les réservations ouvriront le lundi 1er février")).toBeVisible();
  await expect(page.getByText("Les entraînements pour Pâques auront lieu le samedi et le dimanche, jusqu'au dimanche 21 mars. Cet onglet montrera alors les créneaux libres.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Réserver/ })).toHaveCount(0);
});

test("P4 — années passées : titre, jour J, nombre de numéros ; l'ordre de la dernière année à lire, une autre par `?annee=`", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/paques", { "programmes/paques-2026": DOC_PAQUES_2026, "programmes/a1b2": DOC_PAQUES_2025 });
  const annees = page.getByRole("region", { name: "Les années passées" });
  await expect(annees.getByRole("button")).toHaveText([/Pâques 2026\s*dimanche 5 avril · 5 numéros/, /Pâques 2025\s*dimanche 20 avril · 7 numéros/]);
  await expect(page.getByRole("heading", { name: "Pâques 2026 · ordre de passage" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(5);
  const avant = await historique(page);
  await annees.getByRole("button", { name: /Pâques 2025/ }).click();
  await expect(page).toHaveURL(/[?&]annee=2025/);
  await expect(page.getByRole("heading", { name: "Pâques 2025 · ordre de passage" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(7);
  expect(await historique(page)).toBe(avant);
});

test("P4 — Noël 2026, ancien document : titre calculé, jour J, fin des réservations ; plus de volet « Programme Noël »", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", { "programmes/x7Kq2": DOC_NOEL_ANCIEN });
  await expect(enTeteFete(page)).toHaveText("Noël 2026");
  await expect(page.getByText("Jour J : jeudi 24 décembre · réservations jusqu'au dimanche 20 décembre")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Réserver \d/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Programme Noël" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Entraînements", exact: true })).toHaveCount(0);
  await verifierAgencement(page);
});

test("P4 — ordre de passage : une seule entrée, en bas, en lecture même pour la coordination ; `?vue=ordre` sans entrée d'historique", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-10-09", ALICE_EVT);
  const entree = page.getByRole("button", { name: /Ordre de passage du jour J/ });
  await expect(entree).toHaveCount(1);
  await expect(entree).toContainText("jeudi 24 décembre · 3 passages et leurs chants");
  expect((await entree.boundingBox())!.y).toBeGreaterThan((await enTeteFete(page).boundingBox())!.y);
  await expect(page.getByRole("link", { name: "Gérer dans le Back-Office" })).toBeVisible();
  const avant = await historique(page);
  await entree.click();
  await expect(page).toHaveURL(/[?&]vue=ordre/);
  const liste = page.getByRole("list", { name: "Ordre de Passage jour J" });
  await expect(liste.getByRole("listitem")).toHaveCount(3);
  await expect(liste.getByRole("button", { name: "Déplacer" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ajouter un passage" })).toHaveCount(0);
  expect(await historique(page)).toBe(avant);
  for (const libelle of ["Nouveau programme", "Masquer", "Afficher", "Modifier le programme", "Fermer"]) {
    await expect(page.getByRole("button", { name: libelle, exact: true })).toHaveCount(0);
  }
});

test("P4 — ordre de passage sur téléphone : en page, avec un retour vers la fête", async ({ page }) => {
  test.skip(!estTelephone(test.info()), "propre au téléphone");
  await ouvrirFete(page, "/evenements/scene/noel?vue=ordre", { "programmes/x7Kq2": DOC_NOEL_ANCIEN });
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /^Réserver/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Noël 2026", exact: true }).click();
  await expect(page).not.toHaveURL(/vue=ordre/);
  await expect(page.getByRole("button", { name: /^Réserver \d/ }).first()).toBeVisible();
});

test("P4 — une colonne (téléphone, tablette) : l'ordre de passage en carte tout en bas, sous les entraînements", async ({ page }) => {
  test.skip(estGrandEcran(test.info()), "propre au téléphone et à la tablette debout");
  await ouvrirFete(page, "/evenements/scene/noel", { "programmes/x7Kq2": DOC_NOEL_ANCIEN });
  const entree = page.getByRole("button", { name: /Ordre de passage du jour J/ });
  const dernier = page.getByRole("button", { name: /^Réserver \d/ }).last();
  await expect(dernier).toBeAttached();
  const yDernier = await dernier.evaluate((e) => e.getBoundingClientRect().bottom + window.scrollY);
  const yEntree = await entree.evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  expect(yEntree).toBeGreaterThan(yDernier);
});

test("P4 — réservations fermées (21/12/2026) : l'ordre de passage, plus d'entraînements", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-12-21");
  await expect(page.getByText("Les réservations sont fermées.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /^Réserver/ })).toHaveCount(0);
});

test("P4 — 28/12/2026 : le remerciement et l'ordre de passage ; 01/01/2027 : Noël 2027 pas encore ouvert, Noël 2026 dans les années passées", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-12-28");
  await expect(page.getByRole("region", { name: "Noël 2026, c'est passé — merci à tous !" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /^Réserver/ })).toHaveCount(0);

  await page.clock.setFixedTime(new Date("2027-01-01T10:00:00"));
  await page.reload();
  await expect(enTeteFete(page)).toHaveText("Noël 2027");
  await expect(page.getByText("Les réservations de Noël 2027 ne sont pas encore ouvertes.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Les années passées" }).getByRole("button")).toHaveText([/Noël 2026\s*jeudi 24 décembre · 3 numéros/]);
});

test("P4 — deux volets sur ordinateur, ordinateur-1440 et tablette couchée ; une colonne sur téléphone et tablette ; rien ne déborde", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/paques", { "programmes/paques-2026": DOC_PAQUES_2026 });
  await expect(page.getByText("Les réservations de Pâques 2027 ne sont pas encore ouvertes.")).toBeVisible();
  await expect(page.locator("[data-deux-volets]")).toHaveCount(estGrandEcran(test.info()) ? 1 : 0);
  await verifierAgencement(page);
});

test("P4 — captures à regarder (planches v18-scene-a-sans-saison-* et v18-scene-a-membres-*), PW_CAPTURES=<dossier>", async ({ page }) => {
  const dir = process.env.PW_CAPTURES;
  test.skip(!dir, "captures seulement avec PW_CAPTURES");
  await ouvrirFete(page, "/evenements/scene/paques", { "programmes/paques-2026": DOC_PAQUES_2026, "programmes/a1b2": DOC_PAQUES_2025, "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON, "programmes/x7Kq2": DOC_NOEL_ANCIEN });
  await expect(page.getByText("Les réservations ouvriront le lundi 1er février")).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p4-paques-${test.info().project.name}.png`, fullPage: true });
  await page.goto("/evenements/scene/noel");
  await expect(page.getByRole("button", { name: /^Réserver \d/ }).first()).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p4-noel-${test.info().project.name}.png` });
});

// ─── P5 : App — une semaine à la fois, « Mes réservations » en tête ─────────
// Horloge au vendredi 09/10/2026 ; Jo a deux réservations (planche `v18-scene-a-membres-*`).

const A_JO = { auteurUid: "uid-jo", auteurNom: "Jo L." };
const RESAS_P5: Record<string, Record<string, unknown>> = {
  "programmes/x7Kq2/creneaux/f": { ...resaDe("f", "2026-10-10", "10:00", "11:00"), quoi: "Séance louange", qui: ["Franco"], auteurUid: "uid-lea", auteurNom: "Léa M." },
  "programmes/x7Kq2/creneaux/s": { ...resaDe("s", "2026-10-11", "17:00", "18:00"), quoi: "Sketch", qui: ["Gp Amour"], ...A_JO },
  "programmes/x7Kq2/creneaux/l": { ...resaDe("l", "2026-10-11", "18:30", "20:00"), quoi: "Chant", qui: ["EDD 中班"], auteurUid: "uid-alice", auteurNom: "Alice Q." },
  "programmes/x7Kq2/creneaux/d": { ...resaDe("d", "2026-10-17", "11:00", "12:00"), quoi: "Danse", qui: ["Gp Amour"], ...A_JO },
};
const DOCS_P5 = { "programmes/x7Kq2": DOC_NOEL_ANCIEN, ...RESAS_P5 };
const LEA_MEMBRE: FakeProfile = { uid: "uid-lea", email: "lea@example.com", firstName: "Léa", lastName: "M." };

const mesReservations = (page: Page) => page.getByRole("region", { name: "Mes réservations" });
const listeSemaines = (page: Page) => page.getByRole("list", { name: "Semaines" });
const semaineChoisie = (page: Page) => listeSemaines(page).locator('[aria-current="true"]');
const jour = (page: Page, nom: string) => page.getByRole("region", { name: nom, exact: true });

test("P5 — « Mes réservations » en tête avec le compte, puis la semaine du 10 au 11 octobre par défaut", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  const mes = mesReservations(page);
  await expect(mes.getByTestId("compte")).toHaveText("2");
  await expect(mes.getByRole("listitem")).toHaveText([
    /11\s*oct\.\s*Sketch · Gp Amour\s*dim\. 11 oct\. · 17:00 – 18:00/,
    /17\s*oct\.\s*Danse · Gp Amour\s*sam\. 17 oct\. · 11:00 – 12:00/,
  ]);
  expect((await mes.boundingBox())!.y).toBeLessThan((await listeSemaines(page).boundingBox())!.y);
  await expect(semaineChoisie(page)).toHaveText(/^10 – 11 oct\./);
  await expect(jour(page, "Samedi 10 octobre").getByTestId("libre-du-jour")).toHaveText("Libre 11:00 – 12:00");
  await expect(jour(page, "Dimanche 11 octobre").getByTestId("libre-du-jour")).toHaveText(/^Libre /);
  await expect(jour(page, "Samedi 17 octobre")).toHaveCount(0);
  await expect(jour(page, "Samedi 3 octobre")).toHaveCount(0);
  // Une réservation qui déborde des plages : une ligne, à son heure, avec sa fin ; pas de « Pris ».
  await expect(jour(page, "Dimanche 11 octobre").locator('[data-ligne="reserve"]')).toHaveText([
    /17:00\s*→ 18:00\s*Sketch · Gp Amour/,
    /18:30\s*→ 20:00\s*Chant · EDD 中班/,
  ]);
  await expect(page.getByText("Pris", { exact: true })).toHaveCount(0);
  if (estGrandEcran(test.info())) {
    await expect(page.getByRole("heading", { level: 2, name: "Semaine du 10 au 11 octobre" })).toBeVisible();
    await expect(page.getByText("2 jours avec de la place", { exact: true })).toBeVisible();
  }
  await verifierAgencement(page);
});

test("P5 — sans réservation à moi, pas de « Mes réservations »", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", { "programmes/x7Kq2": DOC_NOEL_ANCIEN, "programmes/x7Kq2/creneaux/s": RESAS_P5["programmes/x7Kq2/creneaux/s"] }, "2026-10-09", LEA_MEMBRE);
  await expect(semaineChoisie(page)).toHaveText(/^10 – 11 oct\./);
  await expect(mesReservations(page)).toHaveCount(0);
});

test("P5 — la liste des semaines : jours, jours avec de la place, une case par jour (pleine = plus rien de libre) ; « Semaines passées (1) »", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  const semaines = listeSemaines(page).getByRole("button");
  await expect(semaines).toHaveCount(11);
  // Deux volets : les jours et les places en toutes lettres ; une colonne : le détail court sous la date (evenements-app-7).
  const grand = estGrandEcran(test.info());
  await expect(semaines.first()).toHaveText(grand ? /^10 – 11 oct\.\s*sam\. et dim\. · 2 jours avec de la place/ : /^10 – 11 oct\.\s*2 libres/);
  await expect(semaines.nth(1)).toHaveText(grand ? /^17 – 18 oct\.\s*sam\. et dim\. · 2 jours avec de la place/ : /^17 – 18 oct\.\s*2 libres/);
  if (!grand) await expect(semaines.first().getByText(/libres?|complet/).first()).toBeVisible();
  await expect(semaines.nth(3)).toHaveText(/^31 oct\. – 1er nov\./);
  await expect(semaines.first().locator("[data-case]")).toHaveCount(2);
  await expect(semaines.first().locator('[data-case="pris"]')).toHaveCount(0);
  await expect(semaines.last()).toHaveText(/^19 – 20 déc\./);
  // Le libellé change à l'ouverture (« Masquer… ») : on tient le bouton par son état, pas par son nom.
  const passees = page.locator("button[aria-expanded]").filter({ hasText: /Semaines passées|Masquer les semaines passées/ });
  await expect(passees).toHaveText(/Semaines passées \(1\)/);
  await expect(passees).toHaveAttribute("aria-expanded", "false");
  await expect(listeSemaines(page).getByRole("button", { name: /^3 – 4 oct\./ })).toHaveCount(0);
  await passees.click();
  await expect(passees).toHaveAttribute("aria-expanded", "true");
  // Un vrai bouton qui déplie (evenements-app-9) : plus de soulignement, 44 px de haut, un libellé « Masquer… » une fois ouvert.
  await expect(page.getByRole("button", { name: "Masquer les semaines passées" })).toBeVisible();
  expect(await passees.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
  expect((await passees.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(semaines).toHaveCount(12);
  await expect(semaines.first()).toHaveText(/^3 – 4 oct\./);
});

test("P5 — une semaine pleine dit « complet »", async ({ page }) => {
  const court = { ...DOC_NOEL_ANCIEN, plages: [{ jour: 0, debut: "14:00", fin: "15:00" }] };
  await ouvrirFete(page, "/evenements/scene/noel", {
    "programmes/x7Kq2": court,
    "programmes/x7Kq2/creneaux/a": { ...resaDe("a", "2026-10-11", "14:00", "15:00"), auteurUid: "uid-lea", auteurNom: "Léa M." },
  });
  await expect(semaineChoisie(page)).toHaveText(estGrandEcran(test.info()) ? /^11 oct\.\s*dim\. · complet/ : /^11 oct\.\s*complet/);
  await expect(jour(page, "Dimanche 11 octobre")).toContainText("complet");
});

test("P5 — changer de semaine : la liste et ‹ › changent la semaine et l'adresse (`?semaine=`), sans entrée d'historique", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await expect(semaineChoisie(page)).toHaveText(/^10 – 11 oct\./);
  const avant = await historique(page);
  await listeSemaines(page).getByRole("button", { name: /^17 – 18 oct\./ }).click();
  await expect(page).toHaveURL(/[?&]semaine=2026-10-12/);
  await expect(semaineChoisie(page)).toHaveText(/^17 – 18 oct\./);
  await expect(jour(page, "Samedi 17 octobre")).toContainText("Danse · Gp Amour");
  await expect(jour(page, "Samedi 10 octobre")).toHaveCount(0);
  if (estGrandEcran(test.info())) {
    await page.getByRole("button", { name: "Semaine suivante" }).click();
    await expect(page).toHaveURL(/[?&]semaine=2026-10-19/);
    await expect(jour(page, "Samedi 24 octobre")).toBeVisible();
    await page.getByRole("button", { name: "Semaine précédente" }).click();
    await page.getByRole("button", { name: "Semaine précédente" }).click();
    await expect(page).toHaveURL(/[?&]semaine=2026-10-05/);
    await expect(jour(page, "Samedi 10 octobre")).toBeVisible();
  }
  expect(await historique(page)).toBe(avant);
  await page.goto("/evenements/scene/noel?semaine=2026-11-02");
  await expect(semaineChoisie(page)).toHaveText(/^7 – 8 nov\./);
  await expect(jour(page, "Samedi 7 novembre")).toBeVisible();
});

test("P5 — toucher une de mes réservations choisit sa semaine", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await mesReservations(page).getByRole("button", { name: /^17 oct\. Danse · Gp Amour/ }).click();
  await expect(page).toHaveURL(/[?&]semaine=2026-10-12/);
  await expect(semaineChoisie(page)).toHaveText(/^17 – 18 oct\./);
  await expect(jour(page, "Samedi 17 octobre").getByRole("listitem").filter({ hasText: "Danse · Gp Amour" })).toBeVisible();
});

test("P5 — deux volets (ordinateur, ordinateur-1440, tablette couchée) : les semaines à gauche, la semaine choisie à droite", async ({ page }) => {
  test.skip(!estGrandEcran(test.info()), "propre aux grands écrans");
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await expect(page.locator('[data-volet="liste"]').getByRole("list", { name: "Semaines" })).toBeVisible();
  await expect(page.locator('[data-volet="liste"]').getByRole("region", { name: "Mes réservations" })).toBeVisible();
  await expect(page.locator('[data-volet="detail"]').getByRole("region", { name: "Dimanche 11 octobre", exact: true })).toBeVisible();
  await verifierSansDebordement(page);
});

test("P5 — une colonne (téléphone, tablette) : les semaines en pastilles qui défilent en largeur, la page non ; page courte", async ({ page }) => {
  test.skip(estGrandEcran(test.info()), "propre au téléphone et à la tablette debout");
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await expect(semaineChoisie(page)).toHaveText(/^10 – 11 oct\./);
  const [large, visible] = await listeSemaines(page).evaluate((e) => [e.scrollWidth, e.clientWidth]);
  expect(large).toBeGreaterThan(visible);
  await verifierSansDebordement(page);
  // Les pastilles viennent avant les jours de la semaine choisie.
  expect((await listeSemaines(page).boundingBox())!.y).toBeLessThan((await jour(page, "Samedi 10 octobre").boundingBox())!.y);
  if (estTelephone(test.info())) {
    // L'audit mesurait 7 458 px sur téléphone (un bloc par jour réservable à venir).
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(3000);
  }
});

test("P5 — en chinois : 我的预约, les semaines et leurs places", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await expect(mesReservations(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "我的预约" })).toBeVisible();
  await expect(page.getByRole("list", { name: "周次" }).locator('[aria-current="true"]')).toHaveText(estGrandEcran(test.info()) ? /^10月10日 – 11日\s*周六和周日 · 2 天有空/ : /^10月10日 – 11日\s*余 2/);
  await expect(page.getByRole("button", { name: "过去的周（1）" })).toBeVisible();
  await page.getByRole("button", { name: "过去的周（1）" }).click();
  await expect(page.getByRole("button", { name: "收起过去的周" })).toHaveAttribute("aria-expanded", "true");
  if (estGrandEcran(test.info())) await expect(page.getByRole("heading", { level: 2, name: "10月10日至11日这一周" })).toBeVisible();
});

test("P5 — captures à regarder (planche v18-scene-a-membres-*), PW_CAPTURES=<dossier>", async ({ page }) => {
  const dir = process.env.PW_CAPTURES;
  test.skip(!dir, "captures seulement avec PW_CAPTURES");
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await expect(semaineChoisie(page)).toHaveText(/^10 – 11 oct\./);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${dir}/p5-noel-${test.info().project.name}.png`, fullPage: true });
});

// ─── P6 : App — réserver, déplacer, modifier, retirer ───────────────────────
// Même horloge et mêmes réservations que P5 (planches `v18-scene-a-membres-*`, `v18-scene-a-feuille-telephone`).

const ligneDe = (page: Page, nom: string, texte: string) => jour(page, nom).getByRole("listitem").filter({ hasText: texte });
const plus = (zone: Locator) => zone.getByRole("button", { name: /^Plus d'actions/ });

test("P6 — Réserver : Grande salle et « Oui, pour Noël » d'avance, « Réserver » inactif ; Chant et Gp Paix → le POST porte le jour, les heures et l'auteur ; la fenêtre se ferme", async ({ page }) => {
  const db = await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await jour(page, "Dimanche 11 octobre").getByRole("button", { name: "Réserver 14:30 – 15:00" }).click();
  const f = page.getByRole("dialog");
  await expect(f.getByLabel("Date")).toHaveValue("2026-10-11");
  await expect(f.getByLabel("De", { exact: true })).toHaveValue("14:30");
  await expect(f.getByLabel("À", { exact: true })).toHaveValue("15:00");
  // La feuille unique : la Grande salle et « Oui, pour Noël » d'avance, aucun « Pour quoi » coché.
  await expect(f.getByRole("radio", { checked: true })).toHaveCount(2);
  await expect(f.getByRole("radio", { name: "Oui, pour Noël" })).toBeChecked();
  await expect(f.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(f.getByLabel("Note · facultatif")).toBeVisible();
  const attente = f.getByRole("button", { name: "Réserver", exact: true });
  await expect(attente).toBeDisabled();
  await f.getByRole("radio", { name: "Chant" }).check();
  await expect(attente).toBeDisabled();
  await f.getByRole("checkbox", { name: "Gp Paix" }).check();
  await expect(attente).toBeEnabled();
  await attente.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const cree = db.writes.find((w) => w.method === "POST" && w.path.startsWith("reservations/"));
  expect(cree?.data).toMatchObject({ date: "2026-10-11", debut: "14:30", fin: "15:00", quoi: "Chant", qui: ["Gp Paix"], salle: "grande", fete: "x7Kq2", auteurUid: "uid-jo", auteurNom: "Jo L." });
  await expect(ligneDe(page, "Dimanche 11 octobre", "Chant · Gp Paix")).toContainText("à moi");
  await expect(jour(page, "Dimanche 11 octobre").getByRole("button", { name: "Réserver 14:30 – 15:00" })).toHaveCount(0);
});

test("P6 — Réserver : les douze valeurs et « Des personnes… » d'emblée, sans « + N » (décision 34, CF3) ; 敬拜团, Jeunes et Chorale ne sont plus proposés", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await jour(page, "Dimanche 11 octobre").getByRole("button", { name: "Réserver 14:30 – 15:00" }).click();
  const f = page.getByRole("dialog");
  await expect(f.getByRole("checkbox")).toHaveCount(13);
  await expect(f.getByRole("button", { name: /^\+ \d/ })).toHaveCount(0);
  for (const retire of ["Jeunes", "Chorale", "敬拜团"]) await expect(f.getByRole("checkbox", { name: retire })).toHaveCount(0);
  await f.getByRole("checkbox", { name: "Gp Amour" }).check();
  await f.getByRole("radio", { name: "Sketch" }).check();
  await expect(f.getByRole("button", { name: "Réserver", exact: true })).toBeEnabled();
});

// Spec chants des fêtes, « Retiré » (CF3, décision 34) : une valeur sortie de la liste (Jeunes) encore portée par
// un passage ou une réservation reste cochée, grisée et marquée « retiré » ; elle n'est plus proposée à un nouveau.
test("Retiré — ordre de passage : « Jeunes » reste coché et grisé « retiré » ; absent d'un nouveau passage", async ({ page }) => {
  const doc = { ...DOC_NOEL_ANCIEN, passages: [{ quoi: "Chant", qui: ["Jeunes", "Gp Paix"], titre: "Ancien numéro" }] };
  await ouvrirFete(page, `${BO}/noel?vue=ordre`, { "programmes/x7Kq2": doc }, "2026-10-09", ALICE_EVT);
  await page.getByRole("listitem").filter({ hasText: "Ancien numéro" }).getByRole("button", { name: "Modifier" }).click();
  const jeunes = page.getByRole("checkbox", { name: "Jeunes · retiré" });
  await expect(jeunes).toBeChecked();
  await expect(jeunes.locator("xpath=ancestor::label")).toHaveClass(/opacity-60/);
  await expect(page.getByRole("checkbox", { name: "Gp Paix" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /retiré/ })).toHaveCount(1);
  await jeunes.click();
  await expect(page.getByRole("checkbox", { name: /Jeunes/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Annuler" }).click();
  await page.getByRole("button", { name: "Ajouter un passage" }).click();
  await expect(page.getByRole("checkbox", { name: /Jeunes/ })).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(13);
});

test("Retiré — « Modifier » une réservation qui porte « Jeunes » : coché, grisé, « retiré »", async ({ page }) => {
  const docs = { ...DOCS_P5, "programmes/x7Kq2/creneaux/s": { ...RESAS_P5["programmes/x7Kq2/creneaux/s"], qui: ["Jeunes"] } };
  await ouvrirFete(page, "/evenements/scene/noel", docs);
  await plus(ligneDe(page, "Dimanche 11 octobre", "Sketch · Jeunes")).click();
  await page.getByRole("menuitem", { name: "Modifier" }).click();
  const f = page.getByRole("dialog");
  const jeunes = f.getByRole("checkbox", { name: "Jeunes · retiré" });
  await expect(jeunes).toBeChecked();
  await expect(jeunes.locator("xpath=ancestor::label")).toHaveClass(/opacity-60/);
  await expect(f.getByRole("checkbox")).toHaveCount(14);
  await expect(f.getByRole("checkbox", { name: /retiré/ })).toHaveCount(1);
});

test("Retiré — en 中文 : la marque « 已移除 »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  const doc = { ...DOC_NOEL_ANCIEN, passages: [{ quoi: "Chant", qui: ["Chorale"], titre: "Ancien numéro" }] };
  await ouvrirFete(page, `${BO}/noel?vue=ordre`, { "programmes/x7Kq2": doc }, "2026-10-09", ALICE_EVT);
  await page.getByRole("listitem").filter({ hasText: "Ancien numéro" }).getByRole("button", { name: "修改" }).click();
  await expect(page.getByRole("checkbox", { name: "Chorale · 已移除" })).toBeChecked();
});

test("P6 — ma réservation : « à moi » à la place de mon nom et « ⋯ » (Déplacer, Modifier, Retirer), dans la semaine et dans « Mes réservations » ; plus de boutons sous la ligne", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  const sketch = ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour");
  await expect(sketch).toContainText("à moi");
  await expect(sketch).not.toContainText("Jo L.");
  await expect(sketch.getByRole("button", { name: "Modifier" })).toHaveCount(0);
  await expect(sketch.getByRole("button", { name: "Retirer" })).toHaveCount(0);
  await plus(sketch).click();
  await expect(page.getByRole("menuitem")).toHaveText([/^Déplacer/, /^Modifier/, /^Retirer/]);
  await page.keyboard.press("Escape");
  await expect(plus(mesReservations(page))).toHaveCount(2);
  // La réservation d'un autre : son auteur, sans « ⋯ ».
  const franco = ligneDe(page, "Samedi 10 octobre", "Séance louange · Culte Francophone");
  await expect(franco).toContainText("Léa M.");
  await expect(plus(franco)).toHaveCount(0);
  await expect(plus(ligneDe(page, "Dimanche 11 octobre", "Chant · EDD 中班"))).toHaveCount(0);
  await verifierAgencement(page);
});

test("P6 — un autre membre n'a ni « ⋯ » ni « à moi » sur ma réservation", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5, "2026-10-09", LEA_MEMBRE);
  const sketch = ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour");
  await expect(sketch).toContainText("Jo L.");
  await expect(sketch).not.toContainText("à moi");
  await expect(plus(sketch)).toHaveCount(0);
  await expect(ligneDe(page, "Samedi 10 octobre", "Séance louange · Culte Francophone")).toContainText("à moi");
});

test("P6 — la coordination a « ⋯ » sur toutes les réservations", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5, "2026-10-09", ALICE_EVT);
  await expect(plus(jour(page, "Samedi 10 octobre"))).toHaveCount(1);
  await expect(plus(jour(page, "Dimanche 11 octobre"))).toHaveCount(2);
  await expect(ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour")).toContainText("Jo L.");
  await expect(ligneDe(page, "Dimanche 11 octobre", "Chant · EDD 中班")).toContainText("à moi");
});

test("P6 — « ⋯ » › Déplacer : la même feuille « de / à », date et heures comprises, ni quoi ni qui touchés ; la réservation s'écrit ailleurs et sa fenêtre se rouvre", async ({ page }) => {
  const db = await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await plus(ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour")).click();
  await page.getByRole("menuitem", { name: "Déplacer" }).click();
  const f = page.getByRole("dialog");
  await expect(f.getByRole("heading", { name: "Modifier la réservation" })).toBeVisible();
  await expect(f.getByLabel("Date")).toHaveValue("2026-10-11");
  await expect(f.getByLabel("De", { exact: true })).toHaveValue("17:00");
  await expect(f.getByLabel("À", { exact: true })).toHaveValue("18:00");
  await f.getByLabel("Date").fill("2026-10-17");
  await f.getByLabel("De", { exact: true }).fill("10:00");
  await f.getByLabel("À", { exact: true }).fill("11:00");
  await f.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(db.doc("reservations/s")).toMatchObject({ date: "2026-10-17", debut: "10:00", fin: "11:00", quoi: "Sketch", qui: ["Gp Amour"] });
  await expect(ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour")).toHaveCount(0);
  await expect(jour(page, "Dimanche 11 octobre").getByRole("button", { name: "Réserver 17:00 – 18:30" })).toBeVisible();
});

test("P6 — « ⋯ » › Modifier : Quoi, Qui, Note ; les heures restent", async ({ page }) => {
  const db = await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await plus(ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour")).click();
  await page.getByRole("menuitem", { name: "Modifier" }).click();
  const f = page.getByRole("dialog");
  await expect(f.getByRole("heading", { name: "Modifier la réservation" })).toBeVisible();
  await expect(f.getByLabel("Date")).toHaveValue("2026-10-11");
  await expect(f.getByLabel("De", { exact: true })).toHaveValue("17:00");
  await expect(f.getByRole("radio", { name: "Sketch" })).toBeChecked();
  // « Gp Amour », au-delà des neuf premiers, est choisi : la liste est dépliée.
  await expect(f.getByRole("checkbox", { name: "Gp Amour" })).toBeChecked();
  await f.getByRole("radio", { name: "Danse" }).check();
  await f.getByLabel("Note · facultatif").fill("Avec la sono");
  await f.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(db.doc("reservations/s")).toMatchObject({ date: "2026-10-11", debut: "17:00", fin: "18:00", quoi: "Danse", qui: ["Gp Amour"], note: "Avec la sono" });
  await expect(ligneDe(page, "Dimanche 11 octobre", "Danse · Gp Amour")).toContainText("Avec la sono");
});

test("P6 — « ⋯ » › Retirer : la confirmation de l'app, aucune fenêtre du navigateur ; « Annuler » ne retire rien, « Retirer » envoie le DELETE", async ({ page }) => {
  const db = await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  const sketch = ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour");
  // Lot AS, AS9 : le titre de l'édition passe au-dessus des volets ; sur 720 px de haut, la ligne est centrée pour que le menu tienne.
  await sketch.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await plus(sketch).click();
  await page.getByRole("menuitem", { name: "Retirer" }).click();
  const confirmation = page.getByRole("alertdialog");
  await expect(confirmation).toContainText("Retirer ce créneau ?");
  await expect(confirmation).toContainText("Sketch · Gp Amour, dimanche 11 octobre · 17:00 – 18:00 : la scène redevient libre.");
  await confirmation.getByRole("button", { name: "Annuler" }).click();
  await expect(confirmation).toHaveCount(0);
  expect(db.writes.filter((w) => w.method === "DELETE")).toHaveLength(0);
  await expect(sketch).toBeVisible();
  // Depuis « Mes réservations », cette fois.
  await plus(mesReservations(page).getByRole("listitem").filter({ hasText: "Sketch · Gp Amour" })).click();
  await page.getByRole("menuitem", { name: "Retirer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(jour(page, "Dimanche 11 octobre").getByRole("button", { name: "Réserver 17:00 – 18:30" })).toBeVisible();
  expect(db.writes.filter((w) => w.method === "DELETE").map((w) => w.path)).toEqual(["reservations/s"]);
  await expect(mesReservations(page).getByTestId("compte")).toHaveText("1");
});

test("P6 — en chinois : « 我的 », le menu et la feuille", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  const sketch = page.getByRole("region", { name: "10月11日星期日", exact: true }).getByRole("listitem").filter({ hasText: "Sketch · 仁爱团契" });
  await expect(sketch).toContainText("我的");
  await sketch.getByRole("button", { name: /^更多操作/ }).click();
  await expect(page.getByRole("menuitem")).toHaveText([/^调整/, /^修改/, /^删除/]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "预约 14:30 – 15:00" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "预订", exact: true })).toBeDisabled();
});

test("P6 — captures à regarder (planches v18-scene-a-membres-* et v18-scene-a-feuille-telephone), PW_CAPTURES=<dossier>", async ({ page }) => {
  const dir = process.env.PW_CAPTURES;
  test.skip(!dir, "captures seulement avec PW_CAPTURES");
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await plus(mesReservations(page)).first().click();
  await expect(page.getByRole("menuitem")).toHaveCount(3);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p6-menu-${test.info().project.name}.png` });
  await page.keyboard.press("Escape");
  await jour(page, "Dimanche 11 octobre").getByRole("button", { name: "Réserver 14:00 – 15:00" }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${dir}/p6-feuille-${test.info().project.name}.png` });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await plus(ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour")).click();
  await page.getByRole("menuitem", { name: "Déplacer" }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${dir}/p6-deplacer-${test.info().project.name}.png` });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p6-semaine-${test.info().project.name}.png`, fullPage: true });
});

// ─── P7 : Back-Office — l'onglet de la fête et la saison ────────────────────
// Alice (coordination) au Back-Office › Évènements › Pâques ou Noël ; horloge au 09/10/2026 sauf mention.

const BO = "/back-office/evenements/scene";
const MO_ANNONCES: FakeProfile = { uid: "uid-mo", email: "mo@example.com", firstName: "Mo", lastName: "R.", ...presidentGroupe("paix") }; // lot AO : l'ancien droit d'annonces d'une section = président de son groupe
const carteSaison = (page: Page) => page.getByRole("region", { name: "Mettre en place la saison" });
const apercuMembres = (page: Page) => page.getByRole("region", { name: "Aperçu des membres" });
const colonneFete = (page: Page) => page.getByRole("region", { name: "Cette fête" });
const ecrituresProgrammes = (db: { writes: { method: string; path: string; data: Record<string, unknown> }[] }) =>
  db.writes.filter((w) => w.path.startsWith("programmes"));

test("P7 — coordination : rail « Pâques · Noël » au Back-Office, sans « Scène » ni Réunions", async ({ page }) => {
  await ouvrirFete(page, `${BO}/paques`, {}, "2026-10-09", ALICE_EVT);
  // Piste A (BO8) : la liste des évènements est dans le Calendrier ; la scène des fêtes garde son rail Pâques · Noël.
  await expect(ongletsRail(page).getByRole("link")).toHaveText(["Pâques", "Noël"]);
  await expect(ongletsRail(page).getByRole("link", { name: "Pâques" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Scène des fêtes");
  await expect(page.getByRole("link", { name: /Nouvel évènement/ })).toHaveCount(0);
  await verifierAgencement(page);
});

test("P7 — un membre qui publie des annonces, hors coordination, n'a ni Pâques ni Noël au Back-Office", async ({ page }) => {
  await ouvrirFete(page, "/back-office/evenements", {}, "2026-10-09", MO_ANNONCES);
  // Piste A (BO8) : /back-office/evenements mène à l'Agenda du Calendrier.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Calendrier");
  await expect(page.getByRole("link", { name: "Pâques", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Noël", exact: true })).toHaveCount(0);
  await page.goto(`${BO}/noel`);
  await expect(page.getByText("Réservé à la coordination.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lancer les réservations", exact: true })).toHaveCount(0);
});

test("P7 — `/back-office/evenements/scene` mène à Noël le 09/10/2026 ; une autre fête n'existe pas", async ({ page }) => {
  await ouvrirFete(page, BO, { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-10-09", ALICE_EVT);
  await expect(page).toHaveURL(/\/back-office\/evenements\/scene\/noel\/?$/);
  await expect(colonneFete(page).getByRole("heading", { level: 2 })).toHaveText("Noël 2026");
  const reponse = await page.goto(`${BO}/ete`);
  expect(reponse?.status()).toBe(404);
});

test("P7 — Pâques sans document : vue Saison en brouillon, jour J 28/03/2027, ouverture 01/02/2027 ; ouvrir l'onglet n'écrit rien", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/paques`, {}, "2026-10-09", ALICE_EVT);
  const colonne = colonneFete(page);
  await expect(colonne.getByRole("heading", { level: 2 })).toHaveText("Pâques 2027");
  await expect(colonne.getByTestId("etat-edition")).toHaveText("Brouillon");
  await expect(colonne.getByText("Jour J : dimanche 28 mars 2027")).toBeVisible();
  // Sur une colonne (P9), la saison est sous la fête, sans entrée à choisir.
  if (estGrandEcran(test.info())) await expect(colonne.getByRole("button", { name: /^Saison/ })).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("heading", { name: "Saison de Pâques 2027" })).toBeVisible();
  await expect(page.getByText("Enregistré à chaque changement · seuls la coordination et les admins le voient")).toBeVisible();
  let carte = await reglageSaison(page, "Jour J");
  await expect(carte.getByLabel("Choisir le jour J")).toHaveValue("2027-03-28");
  await expect(carte.getByText("dimanche 28 mars 2027", { exact: true })).toBeVisible();
  await expect(carte.getByText("Calculé pour Pâques ; modifiable.")).toBeVisible();
  carte = await reglageSaison(page, "Réservations");
  await expect(carte.getByLabel("Ouverture des réservations")).toHaveValue("2027-02-01");
  await expect(carte.getByText("Premier jour réservable : dimanche 7 février. Fin : le dernier dimanche avant le jour J.")).toBeVisible();
  carte = await reglageSaison(page, "Jours et plages");
  await expect(carte.getByRole("button", { name: "dim. 14:00 – 19:00" })).toBeVisible();
  await fermerFeuille(page);
  await expect(page.getByRole("button", { name: "Lancer les réservations", exact: true })).toBeEnabled();
  await page.waitForTimeout(500);
  expect(ecrituresProgrammes(db)).toHaveLength(0);
});

test("P7 — premier réglage : changer le jour J crée `programmes/paques-2027` (POST, documentId), en brouillon ; Jo voit « ouvriront le lundi 1er février »", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/paques`, {}, "2026-10-09", ALICE_EVT);
  const carte = await reglageSaison(page, "Jour J");
  await carte.getByLabel("Choisir le jour J").fill("2027-04-04");
  await expect.poll(() => ecrituresProgrammes(db).length).toBe(1);
  const cree = ecrituresProgrammes(db)[0];
  expect(cree.method).toBe("POST");
  expect(cree.path).toBe("programmes/paques-2027");
  expect(cree.data).toMatchObject({ fete: "paques", annee: 2027, ouvert: false, jourJ: "2027-04-04", debut: "2027-02-01", createdBy: "uid-alice" });
  expect(cree.data).not.toHaveProperty("duree");
  await expect(carte.getByText("dimanche 4 avril 2027", { exact: true })).toBeVisible();
  // Ce que voit l'App (la coordination y voit ce que voient les membres).
  await page.goto("/evenements/scene/paques");
  await expect(page.getByText("Les réservations ouvriront le lundi 1er février")).toBeVisible();
});

test("P7 — un autre coordinateur a créé l'édition entre-temps (409) : on relit et le changement s'écrit en PATCH", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/paques`, {}, "2026-10-09", ALICE_EVT);
  await expect(page.getByRole("heading", { name: "Saison de Pâques 2027" })).toBeVisible();
  db.set("programmes/paques-2027", DOC_PAQUES_2027_BROUILLON);
  await (await reglageSaison(page, "Jour J")).getByLabel("Choisir le jour J").fill("2027-04-04");
  await expect.poll(() => ecrituresProgrammes(db).length).toBe(1);
  expect(ecrituresProgrammes(db)[0].method).toBe("PATCH");
  expect(Object.keys(ecrituresProgrammes(db)[0].data).sort()).toEqual(["jourJ", "modifiePar", "updatedAt"]);
  expect(db.doc("programmes/paques-2027")).toMatchObject({ jourJ: "2027-04-04", plages: DOC_PAQUES_2027_BROUILLON.plages });
  // Relu : la saison de l'autre coordinateur s'affiche.
  await expect((await reglageSaison(page, "Jours et plages")).getByRole("button", { name: "sam. 10:00 – 12:00" })).toBeVisible();
});

test("P7 — Pâques ouvert le 01/12/2026 croise Noël 2026 (jusqu'au 20/12) : l'erreur sous « Réservations », rien n'est écrit, « Lancer » inactif", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/paques`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN, "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  const carte = await reglageSaison(page, "Réservations");
  await carte.getByLabel("Ouverture des réservations").fill("2026-12-01");
  const reservations = carte.getByRole("group", { name: "Réservations" });
  await expect(reservations.getByRole("alert")).toHaveText("Les réservations de Noël 2026 courent jusqu'au dimanche 20 décembre : commence après.");
  // Sur téléphone, la feuille cache « Lancer » (voir P9).
  if (!estTelephone(test.info())) await expect(page.getByRole("button", { name: "Lancer les réservations", exact: true })).toBeDisabled();
  await page.waitForTimeout(500);
  expect(ecrituresProgrammes(db)).toHaveLength(0);
  await carte.getByLabel("Ouverture des réservations").fill("2027-02-01");
  await expect(reservations.getByRole("alert")).toHaveCount(0);
  await fermerFeuille(page);
  await expect(page.getByRole("button", { name: "Lancer les réservations", exact: true })).toBeEnabled();
});

test("P7 — « Lancer les réservations » : un PATCH de `ouvert` seul ; « Fermer les réservations » ; les fenêtres libres dans l'App après l'ouverture", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  await page.getByRole("button", { name: "Lancer les réservations", exact: true }).click();
  await expect(page.getByRole("button", { name: "Fermer les réservations", exact: true })).toBeVisible();
  const ecrites = ecrituresProgrammes(db);
  expect(ecrites).toHaveLength(1);
  expect(ecrites[0]).toMatchObject({ method: "PATCH", path: "programmes/paques-2027" });
  expect(Object.keys(ecrites[0].data).sort()).toEqual(["modifiePar", "ouvert", "updatedAt"]);
  expect(ecrites[0].data.ouvert).toBe(true);
  // Lancée, la saison reste réglable.
  await expect((await reglageSaison(page, "Réservations")).getByLabel("Ouverture des réservations")).toBeEnabled();
  await fermerFeuille(page);
  // Sur une colonne (P9), la saison lancée s'est ouverte en page : retour à la fête.
  if (!estGrandEcran(test.info())) await page.getByRole("link", { name: "Pâques 2027", exact: true }).click();
  await expect(colonneFete(page).getByTestId("etat-edition")).toHaveText("Lancée");
  await page.clock.setFixedTime(new Date("2027-02-08T10:00:00"));
  await page.goto("/evenements/scene/paques");
  await expect(page.getByRole("button", { name: /^Réserver \d/ }).first()).toBeVisible();
});

test("P7 — aperçu des membres sur une semaine : « Semaine du 6 au 7 février », ‹ ›, le samedi en lignes, le dimanche et le total en une phrase", async ({ page }) => {
  await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  const apercu = apercuMembres(page);
  await expect(apercu.getByText("Semaine du 6 au 7 février")).toBeVisible();
  await expect(apercu.getByRole("region", { name: "Samedi 6 février" }).getByRole("listitem")).toHaveText([/10:00\s*→ 12:00\s*Libre/]);
  await expect(apercu.getByText("Dimanche 7 février : de 14:00 à 19:00. 7 semaines, 14 jours réservables en tout.")).toBeVisible();
  await expect(apercu.getByRole("button", { name: "Semaine précédente" })).toBeDisabled();
  await apercu.getByRole("button", { name: "Semaine suivante" }).click();
  await expect(apercu.getByText("Semaine du 13 au 14 février")).toBeVisible();
  await expect((await reglageSaison(page, "Réservations")).getByText("Premier jour réservable : samedi 6 février. Fin : le dernier dimanche avant le jour J.")).toBeVisible();
  await expect((await reglageSaison(page, "Jours et plages")).getByRole("button", { name: "dim. 14:00 – 19:00" })).toBeVisible();
});

test("P7 — jour J dans la saison : le changer écrit `jourJ` seul ; la fermeture par défaut suit", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  await expect((await reglageSaison(page, "Réservations")).getByText("au dimanche 21 mars", { exact: true })).toBeVisible();
  const carte = await reglageSaison(page, "Jour J");
  await carte.getByLabel("Choisir le jour J").fill("2027-04-04");
  await expect(carte.getByText("dimanche 4 avril 2027", { exact: true })).toBeVisible();
  await expect(carte.getByText("Calculé pour Pâques ; modifiable.")).toHaveCount(0);
  await expect.poll(() => ecrituresProgrammes(db).length).toBe(1);
  await expect((await reglageSaison(page, "Réservations")).getByText("au dimanche 28 mars", { exact: true })).toBeVisible();
  expect(Object.keys(ecrituresProgrammes(db)[0].data).sort()).toEqual(["jourJ", "modifiePar", "updatedAt"]);
  expect(ecrituresProgrammes(db)[0].data.jourJ).toBe("2027-04-04");
});

test("P7 — colonne de la fête : menu des années, état, « Cette fête », années passées en brouillon, ordre de passage", async ({ page }) => {
  await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2026": DOC_PAQUES_2026, "programmes/a1b2": DOC_PAQUES_2025 }, "2026-10-09", ALICE_EVT);
  const colonne = colonneFete(page);
  await expect(colonne.getByText("Rien n'est visible des membres tant que la saison est en brouillon. Ils voient « Les réservations de Pâques 2027 ne sont pas encore ouvertes. ».")).toBeVisible();
  // Sur une colonne (P9), les années passées sont sous la saison ; l'ordre de passage est la troisième ligne de « Cette fête » (bo-evenements-13).
  const annees = page.getByRole("region", { name: "Les années passées" });
  await expect(annees.getByRole("button")).toHaveText([/Pâques 2026\s*dimanche 5 avril · 5 numéros/, /Pâques 2025\s*dimanche 20 avril · 7 numéros/]);
  const ordre = page.getByRole("button", { name: /Ordre de passage du jour J/ });
  await expect(ordre).toContainText("dimanche 28 mars · aucun numéro pour l'instant");
  // Deux volets : la troisième ligne de « Cette fête », au-dessus des années passées ; sur une colonne, la carte tout en bas.
  const dansLaColonne = (await colonne.getByRole("button", { name: /Ordre de passage du jour J/ }).count()) === 1;
  const [yOrdre, yAnnees] = [(await ordre.boundingBox())!.y, (await annees.boundingBox())!.y];
  if (dansLaColonne) expect(yOrdre).toBeLessThan(yAnnees);
  else expect(yOrdre).toBeGreaterThan(yAnnees);
  // Le menu des années : toutes les éditions de la fête, la plus récente d'abord.
  const avant = await historique(page);
  await colonne.getByRole("button", { name: "Pâques 2027" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Pâques 2027", "Pâques 2026", "Pâques 2025"]);
  await page.getByRole("menuitem", { name: "Pâques 2026" }).click();
  await expect(page).toHaveURL(/[?&]annee=2026/);
  expect(await historique(page)).toBe(avant);
  await expect(colonne.getByRole("heading", { level: 2 })).toHaveText("Pâques 2026");
  await expect(colonne.getByTestId("etat-edition")).toHaveText("Terminé");
  // Après le jour J : l'ordre de passage à droite, en lecture.
  await expect(page.getByRole("heading", { name: "Pâques 2026 · ordre de passage" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Ajouter un passage" })).toHaveCount(0);
});

test("P7 — Noël 2026 ancien document, ouvert : « Ouvertes », la saison en résumé, la vue Saison ; plus rien de l'ancien écran", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-10-09", ALICE_EVT);
  const colonne = colonneFete(page);
  await expect(colonne.getByTestId("etat-edition")).toHaveText("Ouvertes");
  await expect(colonne.getByText("Jour J : jeudi 24 décembre · réservations jusqu'au dimanche 20 décembre")).toBeVisible();
  await expect(colonne.getByRole("button", { name: /^Saison/ })).toContainText("sam. 10–12, dim. 14–19 · tout membre");
  // P8 : lancée, la fête s'ouvre sur « Toutes les réservations » ; la saison est à un toucher.
  await colonne.getByRole("button", { name: /^Saison/ }).click();
  await expect(page.getByRole("heading", { name: "Saison de Noël 2026" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fermer les réservations", exact: true })).toBeVisible();
  for (const libelle of ["Nouveau programme", "Masquer", "Afficher", "Modifier le programme", "Fermer", "Préparer la saison", "Modifier la saison"]) {
    await expect(page.getByRole("button", { name: libelle, exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole("region", { name: "Programmes masqués" })).toHaveCount(0);
  await expect(page.locator("[data-deux-volets]")).toHaveCount(estGrandEcran(test.info()) ? 1 : 0);
  await verifierAgencement(page);
});

test("P7 — ordre de passage au Back-Office : modifiable jusqu'au jour J ; retirer passe par la confirmation du site", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/noel?vue=ordre`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-10-09", ALICE_EVT);
  const liste = page.getByRole("list", { name: "Ordre de Passage jour J" });
  await expect(liste.getByRole("listitem")).toHaveCount(3);
  // Sur une colonne (P9), l'ordre de passage s'ouvre en page, sans la colonne.
  if (estGrandEcran(test.info())) await expect(colonneFete(page).getByRole("button", { name: /Ordre de passage du jour J/ })).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Ajouter un passage" }).click();
  await page.getByLabel("Titre").fill("Douce nuit");
  await page.getByLabel("Gp Paix").check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(liste.getByRole("listitem")).toHaveCount(4);
  expect(ecrituresProgrammes(db).at(-1)).toMatchObject({ method: "PATCH", path: "programmes/x7Kq2" });
  await liste.getByRole("listitem").nth(0).getByRole("button", { name: "Retirer" }).click();
  await repondreDansLeSite(page, "Annuler");
  await expect(liste.getByRole("listitem")).toHaveCount(4);
  await liste.getByRole("listitem").nth(0).getByRole("button", { name: "Retirer" }).click();
  await repondreDansLeSite(page, "Retirer");
  await expect(liste.getByRole("listitem")).toHaveCount(3);
  expect((ecrituresProgrammes(db).at(-1)!.data.passages as unknown[]).length).toBe(3);
});

test("P7 — l'ordre de passage d'une fête sans document : ajouter un numéro crée l'édition en brouillon", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/paques?vue=ordre`, {}, "2026-10-09", ALICE_EVT);
  await page.getByRole("button", { name: "Ajouter un passage" }).click();
  await page.getByLabel("Titre").fill("Il est vivant");
  await page.getByLabel("Culte Francophone", { exact: true }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(1);
  const cree = ecrituresProgrammes(db)[0];
  expect(cree).toMatchObject({ method: "POST", path: "programmes/paques-2027" });
  expect(cree.data).toMatchObject({ fete: "paques", annee: 2027, ouvert: false, passages: [{ quoi: "Chant", qui: ["Franco"], titre: "Il est vivant" }] });
});

test("P7 — Back-Office en chinois : 复活节 et 圣诞节 dans le rail, « 启动预约 »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirFete(page, `${BO}/paques`, {}, "2026-10-09", ALICE_EVT);
  // Piste A (BO8) : plus d'onglet « 活动 », la liste des évènements est dans le Calendrier.
  await expect(ongletsRail(page).getByRole("link")).toHaveText(["复活节", "圣诞节"]);
  await expect(page.getByRole("region", { name: "本次节日" }).getByRole("heading", { level: 2 })).toHaveText("复活节 2027");
  await expect(page.getByRole("button", { name: "启动预约", exact: true })).toBeVisible();
});

test("P7 — captures à regarder (planches v18-scene-a-coord-avant-*), PW_CAPTURES=<dossier>", async ({ page }) => {
  const dir = process.env.PW_CAPTURES;
  test.skip(!dir, "captures seulement avec PW_CAPTURES");
  await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2026": DOC_PAQUES_2026, "programmes/a1b2": DOC_PAQUES_2025, "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON, "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-10-09", ALICE_EVT);
  await expect(page.getByRole("heading", { name: "Saison de Pâques 2027" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p7-paques-${test.info().project.name}.png`, fullPage: true });
  await page.goto(`${BO}/noel?vue=ordre`);
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p7-noel-ordre-${test.info().project.name}.png` });
});

// ─── P8 : Back-Office — toutes les réservations, après le jour J ─────────────
// Alice (coordination) ; Noël 2026 (l'ancien document) avec les réservations de P5, plus une passée.

const DOCS_P8 = {
  ...DOCS_P5,
  "programmes/x7Kq2/creneaux/p": { ...resaDe("p", "2026-10-03", "10:00", "11:00"), quoi: "Danse", qui: ["Gp Joie"], auteurUid: "uid-lea", auteurNom: "Léa M." },
};
const tableau = (page: Page) => page.getByRole("table", { name: "Toutes les réservations" });
/** Le rendu visible de « Toutes les réservations » : le tableau ou, sous 640 px de conteneur, la liste « par jour » (bo-evenements-1). */
const vueReservations = (page: Page) => page.locator('[data-testid="reservations-tableau"], [data-testid="reservations-liste"]').filter({ visible: true });
/** Les lignes du rendu visible : le tableau à partir de 640 px de conteneur, dessous la liste « par jour » (bo-evenements-1). */
const lignesTableau = (page: Page) => page.locator('[data-testid="reservations-tableau"] tbody tr, [data-testid="reservations-liste"] li').filter({ visible: true });
const enListe = (page: Page) => page.getByTestId("reservations-liste").isVisible();
const filtres = (page: Page) => page.getByRole("group", { name: "Filtrer les réservations" });
/** Noël 2026 comme l'a laissé la saison : trois familles, samedi et dimanche. */
const DOC_NOEL_2026 = {
  ...DOC_NOEL_ANCIEN, fete: "noel", annee: 2026, ouvert: true,
  quiAutorises: ["Gp Paix", "Gp Fidélité", "Gp Bonté", "Gp Amour", "Gp Joie", "EDD 小班", "EDD 中班", "EDD 大班", "EDD 高班", "Franco"],
};

test("P8 — réservations ouvertes : « Toutes les réservations » par défaut, le tableau Jour · Heures · Quoi · Qui · Réservé par, un jour par groupe de lignes", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  const entree = colonneFete(page).getByRole("button", { name: /^Toutes les réservations/ });
  await expect(entree).toContainText("4 à venir · 1 hors des plages");
  // Sur une colonne (P9), « Cette semaine » d'abord ; le tableau s'ouvre en page.
  if (estGrandEcran(test.info())) await expect(entree).toHaveAttribute("aria-current", "true");
  else await versToutesLesReservations(page);
  await expect(page.getByRole("heading", { name: "Toutes les réservations", level: 2 })).toBeVisible();
  await expect(page.getByText("Noël 2026 · qui a réservé quoi, jour par jour")).toBeVisible();
  const lignes = lignesTableau(page);
  await expect(lignes).toHaveCount(4);
  if (await enListe(page)) {
    // Sous 640 px de conteneur : un groupe par jour, le créneau, le type, le groupe, « Réservé par … » (bo-evenements-1).
    await expect(page.getByTestId("reservations-liste").getByRole("heading", { level: 3 })).toHaveText(["sam. 10 oct.", "dim. 11 oct.", "sam. 17 oct."]);
    await expect(lignes.nth(0)).toContainText(/10:00 – 11:00\s*Séance louange\s*Culte Francophone\s*Réservé par Léa M\./);
    await expect(lignes.nth(1)).toContainText(/17:00 – 18:00\s*Sketch\s*Gp Amour\s*Réservé par Jo L\./);
    await expect(lignes.nth(2)).toContainText("18:30 – 20:00");
  } else {
    await expect(tableau(page).getByRole("columnheader")).toHaveText(["Jour", "Heures", "Quoi", "Qui", "Réservé par", ""]);
    await expect(lignes.nth(0)).toContainText(/sam\. 10 oct\.\s*10:00 – 11:00\s*Séance louange\s*Culte Francophone\s*Léa M\./);
    await expect(lignes.nth(1)).toContainText(/dim\. 11 oct\.\s*17:00 – 18:00\s*Sketch\s*Gp Amour\s*Jo L\./);
    // Le second créneau du dimanche : le jour n'est pas répété.
    await expect(lignes.nth(2).locator("td").first()).toHaveText("");
    await expect(lignes.nth(2)).toContainText("18:30 – 20:00");
  }
  await verifierAgencement(page);
});

test("P8 — filtres en pilules : « À venir 4 · Passées 1 · Hors des plages 1 » ; la ligne hors des plages surlignée, « Déplacer » à la place de « ⋯ »", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await versToutesLesReservations(page);
  await expect(filtres(page).getByRole("button")).toHaveText(["À venir 4", "Passées 1", "Hors des plages 1"]);
  await expect(filtres(page).getByRole("button", { name: "À venir 4" })).toHaveAttribute("aria-pressed", "true");
  const hors = lignesTableau(page).filter({ hasText: "18:30 – 20:00" });
  await expect(hors).toHaveAttribute("data-hors-grille", "true");
  await expect(hors).toContainText("Hors des plages");
  await expect(hors.getByRole("button", { name: "Déplacer" })).toBeVisible();
  await expect(plus(hors)).toHaveCount(0);
  await expect(plus(lignesTableau(page).filter({ hasText: "Sketch" }))).toHaveCount(1);
  await filtres(page).getByRole("button", { name: "Passées 1" }).click();
  await expect(lignesTableau(page)).toHaveCount(1);
  await expect(lignesTableau(page)).toContainText(/10:00 – 11:00\s*Danse\s*Gp Joie\s*(Réservé par )?Léa M\./);
  await filtres(page).getByRole("button", { name: "Hors des plages 1" }).click();
  await expect(lignesTableau(page)).toHaveCount(1);
  await expect(lignesTableau(page)).toContainText("Chant");
});

test("P8 — « ⋯ » d'une ligne : Déplacer, Modifier, Annuler la réservation… (AS16 : la coordination, la réservation d'un autre) ; le motif, la route, la ligne retirée", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  const envois = await simulerAnnulation(page);
  await versToutesLesReservations(page);
  const sketch = lignesTableau(page).filter({ hasText: "Sketch" });
  await plus(sketch).click();
  await expect(page.getByRole("menuitem")).toHaveText([/^Déplacer/, /^Modifier/, /^Annuler la réservation…/]);
  await page.getByRole("menuitem", { name: "Annuler la réservation…" }).click();
  await annulerAvecMotif(page, "Scène prise par la répétition générale");
  await expect(lignesTableau(page)).toHaveCount(3);
  expect(envois.map((e) => e.body)).toEqual([{ reservationId: "s", motif: "Scène prise par la répétition générale" }]);
  expect(db.writes.filter((w) => w.method === "DELETE").map((w) => w.path)).toEqual(["reservations/s"]);
  await expect(filtres(page).getByRole("button", { name: "À venir 3" })).toBeVisible();
});

test("P8 — « Déplacer » une ligne hors des plages : la feuille « de / à » de l'App ; la réservation s'écrit et la ligne rentre dans les plages", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await versToutesLesReservations(page);
  await lignesTableau(page).filter({ hasText: "18:30 – 20:00" }).getByRole("button", { name: "Déplacer" }).click();
  const f = page.getByRole("dialog");
  await expect(f.getByRole("heading", { name: "Modifier la réservation" })).toBeVisible();
  await expect(f.getByLabel("De", { exact: true })).toHaveValue("18:30");
  await f.getByLabel("Date").fill("2026-10-18");
  await f.getByLabel("De", { exact: true }).fill("17:00");
  await f.getByLabel("À", { exact: true }).fill("18:30");
  await f.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(db.doc("reservations/l")).toMatchObject({ date: "2026-10-18", debut: "17:00", fin: "18:30", quoi: "Chant" });
  await expect(filtres(page).getByRole("button", { name: "Hors des plages 0" })).toBeVisible();
  await expect(lignesTableau(page).filter({ hasText: "17:00 – 18:30" })).not.toHaveAttribute("data-hors-grille", "true");
});

test("P8 — « Voir comme un membre » mène à l'onglet de la fête dans l'App", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await versToutesLesReservations(page);
  await page.getByRole("link", { name: "Voir comme un membre" }).click();
  await expect(page).toHaveURL(/\/evenements\/scene\/noel\/?$/);
  await expect(page.getByRole("heading", { name: "Noël 2026", exact: true })).toBeVisible();
});

test("P8 — deux volets : Entraînements dans la colonne, aucune semaine choisie sous « Toutes les réservations » ; toucher une semaine l'ouvre, « ⋯ » sur toutes les réservations", async ({ page }) => {
  test.skip(!estGrandEcran(test.info()), "deux volets seulement : sur une colonne, « Cette semaine » (P9)");
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  const colonne = colonneFete(page);
  await expect(colonne.getByRole("heading", { name: "Entraînements" })).toBeVisible();
  await expect(listeSemaines(page).locator('[aria-current="true"]')).toHaveCount(0);
  await listeSemaines(page).getByRole("button", { name: /^10 – 11 oct\./ }).click();
  await expect(page).toHaveURL(/[?&]semaine=2026-10-05/);
  await expect(page).not.toHaveURL(/[?&]vue=/);
  await expect(semaineChoisie(page)).toContainText("10 – 11 oct.");
  await expect(colonne.getByRole("button", { name: /^Toutes les réservations/ })).not.toHaveAttribute("aria-current", "true");
  await expect(vueReservations(page)).toHaveCount(0);
  await expect(plus(jour(page, "Samedi 10 octobre"))).toHaveCount(1);
  await expect(plus(jour(page, "Dimanche 11 octobre"))).toHaveCount(2);
  // Revenir au tableau.
  await colonne.getByRole("button", { name: /^Toutes les réservations/ }).click();
  await expect(vueReservations(page)).toBeVisible();
  await expect(listeSemaines(page).locator('[aria-current="true"]')).toHaveCount(0);
});

test("P8 — deux volets : en brouillon, « Réservations · après le lancement » inactif, pas d'Entraînements", async ({ page }) => {
  test.skip(!estGrandEcran(test.info()), "deux volets seulement : sur une colonne, la saison se lit sous la fête, sans entrée (P9)");
  await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  const entree = colonneFete(page).getByRole("button", { name: /^Réservations/ });
  await expect(entree).toBeDisabled();
  await expect(entree).toContainText("après le lancement");
  await expect(colonneFete(page).getByRole("heading", { name: "Entraînements" })).toHaveCount(0);
});

test("P8 — la saison n'a plus sa liste « N réservations hors des plages » : elle est dans Toutes les réservations", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel?vue=saison`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await expect(page.getByRole("heading", { name: "Saison de Noël 2026" })).toBeVisible();
  await expect(apercuMembres(page)).toBeVisible();
  await expect(page.getByRole("region", { name: /réservations? hors (grille|des plages)/ })).toHaveCount(0);
});

test("P8 — 28/12/2026 : « Noël 2026 est passé », « Préparer Noël 2027 » → POST de `noel-2027` aux réglages repris, puis sa saison ; le menu du titre liste Noël 2027 et Noël 2026", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/noel`, { "programmes/noel-2026": DOC_NOEL_2026 }, "2026-12-28", ALICE_EVT);
  await expect(colonneFete(page).getByTestId("etat-edition")).toHaveText("Terminé");
  // Vue par défaut après le jour J : l'ordre de passage, en lecture.
  await expect(page.getByRole("heading", { name: "Noël 2026 · ordre de passage" })).toBeVisible();
  const carte = page.getByRole("region", { name: "Noël 2026 est passé" });
  await expect(carte).toContainText("Les membres voient le remerciement jusqu'au jeudi 31 décembre, puis l'onglet annonce Noël 2027. L'ordre de passage reste ici, en lecture.");
  await carte.getByRole("button", { name: "Préparer Noël 2027" }).click();
  await expect.poll(() => ecrituresProgrammes(db).length).toBe(1);
  const cree = ecrituresProgrammes(db)[0];
  expect(cree).toMatchObject({ method: "POST", path: "programmes/noel-2027" });
  expect(cree.data).toMatchObject({
    fete: "noel", annee: 2027, jourJ: "2027-12-24", debut: "2027-10-01", ouvert: false, passages: [],
    plages: DOC_NOEL_2026.plages, quiAutorises: DOC_NOEL_2026.quiAutorises, createdBy: "uid-alice",
  });
  await expect(page).toHaveURL(/[?&]annee=2027/);
  await expect(page.getByRole("heading", { name: "Saison de Noël 2027" })).toBeVisible();
  await expect(colonneFete(page).getByTestId("etat-edition")).toHaveText("Brouillon");
  await colonneFete(page).getByRole("button", { name: "Noël 2027" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Noël 2027", "Noël 2026"]);
  await page.getByRole("menuitem", { name: "Noël 2026" }).click();
  await expect(page).not.toHaveURL(/[?&]annee=/);
  // Noël 2027 existe : le bouton disparaît.
  await expect(page.getByRole("region", { name: "Noël 2026 est passé" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Préparer Noël 2027" })).toHaveCount(0);
});

test("P8 — après le jour J, « Toutes les réservations » compte la saison entière (« 4 réservations, 0 hors des plages »)", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, DOCS_P5, "2026-12-28", ALICE_EVT);
  await expect(colonneFete(page).getByRole("button", { name: /^Toutes les réservations/ })).toContainText("4 réservations, 0 hors des plages");
  await expect(colonneFete(page).getByRole("heading", { name: "Entraînements" })).toHaveCount(0);
});

test("P8 — ordre de passage : modifiable le 24/12 ; le 25/12 en lecture, avec « Imprimer »", async ({ page }) => {
  await page.addInitScript(() => { (window as unknown as { impressions: number }).impressions = 0; window.print = () => { (window as unknown as { impressions: number }).impressions++; }; });
  await ouvrirFete(page, `${BO}/noel?vue=ordre`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-12-24", ALICE_EVT);
  await expect(page.getByRole("button", { name: "Ajouter un passage" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Imprimer" })).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2026-12-25T10:00:00"));
  await page.reload();
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Ajouter un passage" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Retirer" })).toHaveCount(0);
  await page.getByRole("button", { name: "Imprimer" }).click();
  expect(await page.evaluate(() => (window as unknown as { impressions: number }).impressions)).toBe(1);
  // À l'impression, la liste seule.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Imprimer" })).toBeHidden();
  await expect(colonneFete(page)).toBeHidden();
});

test("P8 — une année passée par `?annee=` : son ordre en lecture, sans « Préparer »", async ({ page }) => {
  const NOEL_2025 = { ...DOC_NOEL_ANCIEN, jourJ: "2025-12-24", debut: "2025-10-01", passages: PASSAGES_NOEL.slice(0, 2) };
  await ouvrirFete(page, `${BO}/noel?annee=2025`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN, "programmes/a9": NOEL_2025 }, "2026-10-09", ALICE_EVT);
  await expect(colonneFete(page).getByRole("heading", { level: 2 })).toHaveText("Noël 2025");
  await expect(page.getByRole("list", { name: "Ordre de Passage jour J" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Imprimer" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Préparer/ })).toHaveCount(0);
});

test("P8 — en chinois : 全部预约, les filtres, « 为2027年圣诞节做准备 »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  if (!estGrandEcran(test.info())) await versToutesLesReservations(page);
  await expect(page.getByRole("heading", { name: "全部预约", level: 2 })).toBeVisible();
  await expect(page.getByRole("group", { name: "筛选预约" }).getByRole("button")).toHaveText(["即将到来 4", "已过 1", "不在开放时段内 1"]);
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00"));
  await page.goto(`${BO}/noel`);
  await expect(page.getByRole("button", { name: "为2027年圣诞节做准备" })).toBeVisible();
});

test("P8 — captures à regarder (planches v18-scene-a-coord-pendant-* et -apres-*), PW_CAPTURES=<dossier>", async ({ page }) => {
  const dir = process.env.PW_CAPTURES;
  test.skip(!dir, "captures seulement avec PW_CAPTURES");
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await versToutesLesReservations(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p8-pendant-${test.info().project.name}.png`, fullPage: true });
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00"));
  await page.reload();
  await expect(page.getByRole("region", { name: "Noël 2026 est passé" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p8-apres-${test.info().project.name}.png`, fullPage: true });
});

// ─── P9 : Back-Office sur téléphone et tablette portrait ────────────────────
// Q22 ; planches `v18-scene-a-coord-avant-telephone` et `v18-scene-a-coord-pendant-telephone`.
// Téléphone : la saison en résumé, une feuille par réglage ; tablette portrait : la carte entière.
// Une colonne (les deux) : « Lancer » pleine largeur ; pendant la saison, « Cette semaine » en cartes par jour.

const cetteSemaine = (page: Page) => page.getByRole("region", { name: "Cette semaine" });

test("P9 — téléphone : la saison en résumé, une ligne par réglage ; chaque ligne ouvre sa feuille, avec ce réglage seul", async ({ page }) => {
  test.skip(!estTelephone(test.info()), "propre au téléphone");
  const db = await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  await expect(resumeSaison(page).getByRole("button")).toHaveText([
    /^Jour J\s*dim\. 28 mars 2027$/, /^Réservations\s*1er févr\. → 21 mars$/, /^Jours et plages\s*sam\. 10–12 · dim\. 14–19$/,
    /^Qui peut réserver\s*Tout membre connecté$/,
  ]);
  // Pas de carte entière sous le résumé.
  await expect(page.getByRole("region", { name: "Mettre en place la saison" })).toHaveCount(0);
  let f = await reglageSaison(page, "Jour J");
  await expect(f.getByLabel("Choisir le jour J")).toHaveValue("2027-03-28");
  await expect(f.getByText("Calculé pour Pâques ; modifiable.")).toBeVisible();
  await expect(f.getByLabel("Ouverture des réservations")).toHaveCount(0);
  f = await reglageSaison(page, "Réservations");
  await expect(f.getByLabel("Ouverture des réservations")).toHaveValue("2027-02-01");
  await expect(f.getByLabel("Fermeture des réservations")).toHaveValue("2027-03-21");
  await expect(f.getByText("Premier jour réservable : samedi 6 février. Fin : le dernier dimanche avant le jour J.")).toBeVisible();
  await expect(f.getByLabel("Choisir le jour J")).toHaveCount(0);
  f = await reglageSaison(page, "Jours et plages");
  await expect(f.getByRole("button", { name: "sam.", exact: true, pressed: true })).toBeVisible();
  await expect(f.getByRole("button", { name: "sam. 10:00 – 12:00" })).toBeVisible();
  await expect(f.getByLabel("Choisir le jour J")).toHaveCount(0);
  f = await reglageSaison(page, "Qui peut réserver");
  await expect(f.getByRole("button", { name: "Tout membre connecté", pressed: true })).toBeVisible();
  await expect(f.getByRole("button", { name: "sam.", exact: true })).toHaveCount(0);
  // Ouvrir les feuilles n'écrit rien.
  await page.waitForTimeout(300);
  expect(ecrituresProgrammes(db)).toHaveLength(0);
});

test("P9 — téléphone : la feuille « Jour J » écrit le nouveau jour ; refermée, le résumé le dit", async ({ page }) => {
  test.skip(!estTelephone(test.info()), "propre au téléphone");
  const db = await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  const f = await reglageSaison(page, "Jour J");
  await f.getByLabel("Choisir le jour J").fill("2027-04-04");
  await expect.poll(() => ecrituresProgrammes(db).length).toBe(1);
  expect(ecrituresProgrammes(db)[0]).toMatchObject({ method: "PATCH", path: "programmes/paques-2027", data: { jourJ: "2027-04-04" } });
  await page.getByRole("dialog").getByRole("button", { name: "Terminé" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(resumeSaison(page).getByRole("button", { name: /^Jour J/ })).toHaveText(/dim\. 4 avr\. 2027$/);
});

test("P9 — téléphone : une erreur s'affiche dans la feuille et rien n'est écrit ; refermée, le résumé n'a pas bougé", async ({ page }) => {
  test.skip(!estTelephone(test.info()), "propre au téléphone");
  const db = await ouvrirFete(page, `${BO}/paques`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN, "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  const f = await reglageSaison(page, "Réservations");
  await f.getByLabel("Ouverture des réservations").fill("2026-12-01");
  await expect(f.getByRole("group", { name: "Réservations" }).getByRole("alert"))
    .toHaveText("Les réservations de Noël 2026 courent jusqu'au dimanche 20 décembre : commence après.");
  await page.waitForTimeout(500);
  expect(ecrituresProgrammes(db)).toHaveLength(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(resumeSaison(page).getByRole("button", { name: /^Réservations/ })).toHaveText(/1er févr\. → 21 mars$/);
  await expect(page.getByRole("button", { name: "Lancer les réservations", exact: true })).toBeEnabled();
  expect(ecrituresProgrammes(db)).toHaveLength(0);
});

test("P9 — tablette portrait et grands écrans : la carte de saison entière, sans résumé", async ({ page }) => {
  test.skip(estTelephone(test.info()), "le téléphone a le résumé");
  await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  const carte = carteSaison(page);
  await expect(carte.getByLabel("Choisir le jour J")).toHaveValue("2027-03-28");
  await expect(carte.getByRole("button", { name: "dim. 14:00 – 19:00" })).toBeVisible();
  await expect(carte.getByRole("button", { name: "Tout membre connecté", pressed: true })).toBeVisible();
  await expect(resumeSaison(page)).toHaveCount(0);
});

test("P9 — une colonne (téléphone ; la tablette portrait a deux colonnes, bo-evenements-12, scene-des-fetes.spec.ts) : « Lancer les réservations » pleine largeur, sous la saison, puis l'aperçu", async ({ page }) => {
  test.skip(!estTelephone(test.info()), "une colonne : le téléphone seul depuis bo-evenements-12 (lot CD, T4b)");
  await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  const lancer = page.getByRole("button", { name: "Lancer les réservations", exact: true });
  const saison = estTelephone(test.info()) ? resumeSaison(page) : carteSaison(page);
  await expect(lancer).toBeVisible();
  await verifierPleineLargeur(page, lancer);
  const bas = (l: Locator) => l.evaluate((e) => e.getBoundingClientRect().bottom + window.scrollY);
  const haut = (l: Locator) => l.evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  expect(await haut(lancer)).toBeGreaterThan(await bas(saison));
  expect(await haut(apercuMembres(page))).toBeGreaterThan(await bas(lancer));
  await verifierAgencement(page);
});

test("P9 — une colonne (téléphone ; la tablette portrait a deux colonnes, bo-evenements-12, scene-des-fetes.spec.ts) : saison lancée → « Cette fête », « Cette semaine » en cartes par jour avec « ⋯ », l'ordre de passage en carte en bas", async ({ page }) => {
  test.skip(!estTelephone(test.info()), "une colonne : le téléphone seul depuis bo-evenements-12 (lot CD, T4b)");
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  const colonne = colonneFete(page);
  await expect(colonne.getByRole("button", { name: /^Saison/ })).toContainText("sam. 10–12, dim. 14–19 · tout membre");
  await expect(colonne.getByRole("button", { name: /^Toutes les réservations/ })).toContainText("4 à venir · 1 hors des plages");
  const semaine = cetteSemaine(page);
  await expect(semaine.getByRole("heading", { name: "Cette semaine" })).toBeVisible();
  await expect(semaine).toContainText("10 – 11 oct.");
  const samedi = semaine.getByRole("region", { name: "Samedi 10 octobre", exact: true });
  const dimanche = semaine.getByRole("region", { name: "Dimanche 11 octobre", exact: true });
  await expect(samedi.getByRole("listitem")).toHaveText([/^10:00 – 11:00\s*Séance louange · Culte Francophone · Léa M\./]);
  await expect(dimanche.getByRole("listitem")).toHaveText([/^17:00 – 18:00\s*Sketch · Gp Amour · Jo L\./, /^18:30 – 20:00\s*Hors des plages\s*Chant · EDD 中班 · Alice Q\./]);
  await expect(plus(samedi)).toHaveCount(1);
  await expect(plus(dimanche)).toHaveCount(2);
  // Ni tableau ni liste des semaines sur une colonne : le tableau est à un toucher.
  await expect(vueReservations(page)).toHaveCount(0);
  await expect(listeSemaines(page)).toHaveCount(0);
  const ordre = page.getByRole("button", { name: /Ordre de passage du jour J/ });
  expect(await ordre.evaluate((e) => e.getBoundingClientRect().top + window.scrollY))
    .toBeGreaterThan(await dimanche.evaluate((e) => e.getBoundingClientRect().bottom + window.scrollY));
  await verifierAgencement(page);
});

test("P9 — une colonne (téléphone, tablette portrait) : « Toutes les réservations » s'ouvre en page, avec un retour vers la fête", async ({ page }) => {
  test.skip(estGrandEcran(test.info()), "propre au téléphone et à la tablette debout");
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await colonneFete(page).getByRole("button", { name: /^Toutes les réservations/ }).click();
  await expect(page).toHaveURL(/[?&]vue=reservations/);
  await expect(vueReservations(page)).toBeVisible();
  await expect(cetteSemaine(page)).toHaveCount(0);
  await verifierSansDebordement(page);
  await page.getByRole("link", { name: "Noël 2026", exact: true }).click();
  await expect(page).not.toHaveURL(/vue=/);
  await expect(cetteSemaine(page)).toBeVisible();
});

test("P9 — une colonne (téléphone, tablette portrait) : « ⋯ » › Annuler la réservation… dans « Cette semaine » (AS16 : la coordination, la réservation d'un autre) ; le motif, la route, la ligne retirée", async ({ page }) => {
  test.skip(estGrandEcran(test.info()), "propre au téléphone et à la tablette debout");
  const db = await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  const envois = await simulerAnnulation(page);
  const samedi = cetteSemaine(page).getByRole("region", { name: "Samedi 10 octobre", exact: true });
  await plus(samedi).click();
  await expect(page.getByRole("menuitem")).toHaveText([/^Déplacer/, /^Modifier/, /^Annuler la réservation…/]);
  await page.getByRole("menuitem", { name: "Annuler la réservation…" }).click();
  await annulerAvecMotif(page, "Scène prise par la répétition générale");
  expect(envois.map((e) => e.body)).toEqual([{ reservationId: "f", motif: "Scène prise par la répétition générale" }]);
  await expect(samedi.getByRole("listitem")).toHaveText(["Aucune réservation ici."]);
  expect(db.writes.filter((w) => w.method === "DELETE").map((w) => w.path)).toEqual(["reservations/f"]);
});

test("P9 — en chinois, une colonne (téléphone, tablette portrait) : 本周 ; sur téléphone, le résumé de la saison", async ({ page }) => {
  test.skip(estGrandEcran(test.info()), "propre au téléphone et à la tablette debout");
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await expect(page.getByRole("region", { name: "本周" }).getByRole("heading", { name: "本周" })).toBeVisible();
  if (!estTelephone(test.info())) return;
  await page.goto(`${BO}/paques`);
  await expect(page.getByRole("list", { name: "预约季设置" }).getByRole("button")).toHaveText([/^正日/, /^预约时间/, /^日子和时间段/, /^谁可以预约/]);
});

test("P9 — captures à regarder (planches v18-scene-a-coord-avant/pendant-telephone), PW_CAPTURES=<dossier>", async ({ page }) => {
  const dir = process.env.PW_CAPTURES;
  test.skip(!dir, "captures seulement avec PW_CAPTURES");
  const nom = test.info().project.name;
  await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON, "programmes/x7Kq2": DOC_NOEL_ANCIEN, ...RESAS_P5 }, "2026-10-09", ALICE_EVT);
  await expect(page.getByRole("button", { name: "Lancer les réservations", exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p9-avant-${nom}.png`, fullPage: true });
  if (estTelephone(test.info())) {
    await reglageSaison(page, "Jours et plages");
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/p9-feuille-${nom}.png` });
    await page.keyboard.press("Escape");
  }
  await page.goto(`${BO}/noel`);
  await expect(page.getByRole("heading", { name: /Toutes les réservations|Cette semaine/ }).first()).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/p9-pendant-${nom}.png`, fullPage: true });
});

// ─── Relecture du lot (07/10/2026) ──────────────────────────────────────────

test("relecture — Noël au jour J reporté au 27/12/2026 : Noël 2026 reste l'édition courante jusqu'au 03/01/2027 (remerciement), Noël 2027 le 04/01", () => {
  const noel26 = prog({ id: "noel-2026", fete: "noel", annee: 2026, jourJ: "2026-12-27", ouvert: true });
  expect(editionCourante("noel", [noel26], "2027-01-02")).toEqual({ fete: "noel", annee: 2026, programme: noel26 });
  expect(editionCourante("noel", [noel26], "2027-01-03").annee).toBe(2026);
  expect(editionCourante("noel", [noel26], "2027-01-04")).toEqual({ fete: "noel", annee: 2027, programme: null });
  // Le widget, le calendrier et le cron (éditions affichées) la gardent aussi jusqu'au 03/01.
  expect(editionsAffichees([noel26], "2027-01-02").map((e) => e.annee)).toEqual([2026]);
  expect(editionsAffichees([noel26], "2027-01-04")).toEqual([]);
  // Noël 2027 déjà préparé (brouillon) n'y change rien avant le 04/01.
  const noel27 = prog({ id: "noel-2027", fete: "noel", annee: 2027, jourJ: "2027-12-24", ouvert: false });
  expect(editionCourante("noel", [noel26, noel27], "2027-01-02").programme?.id).toBe("noel-2026");
  expect(editionCourante("noel", [noel26, noel27], "2027-01-04").programme?.id).toBe("noel-2027");
});

/** Le réseau tombe pour la lecture des programmes (les autres lectures passent). */
const coupeLesProgrammes = (route: Route) => {
  const q = route.request().postDataJSON() as { structuredQuery?: { from?: { collectionId: string }[] } } | null;
  return q?.structuredQuery?.from?.[0]?.collectionId === "programmes" ? route.abort() : route.fallback();
};

test("relecture — App : la lecture de la scène échoue (réseau coupé) → un message et « Réessayer », plus de « Chargement… » sans fin", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", { "programmes/x7Kq2": DOC_NOEL_ANCIEN });
  await expect(enTeteFete(page)).toHaveText("Noël 2026");
  const lectures = /firestore\.googleapis\.com.*:runQuery/;
  await page.route(lectures, coupeLesProgrammes);
  await page.reload();
  const alerte = page.getByRole("alert").filter({ hasText: "Impossible de charger la scène" });
  await expect(alerte).toHaveText(/Impossible de charger la scène\. Vérifie ta connexion\./);
  await page.unroute(lectures);
  await alerte.getByRole("button", { name: "Réessayer" }).click();
  await expect(enTeteFete(page)).toHaveText("Noël 2026");
  await expect(alerte).toHaveCount(0);
});

test("relecture — Back-Office : la lecture de la scène échoue (réseau coupé) → un message et « Réessayer »", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-10-09", ALICE_EVT);
  await expect(colonneFete(page).getByRole("heading", { level: 2 })).toHaveText("Noël 2026");
  const lectures = /firestore\.googleapis\.com.*:runQuery/;
  await page.route(lectures, coupeLesProgrammes);
  await page.reload();
  const alerte = page.getByRole("alert").filter({ hasText: "Impossible de charger la scène" });
  await expect(alerte).toBeVisible();
  await page.unroute(lectures);
  await alerte.getByRole("button", { name: "Réessayer" }).click();
  await expect(colonneFete(page).getByRole("heading", { level: 2 })).toHaveText("Noël 2026");
});

test("relecture — « ⋯ » d'une réservation : une ligne d'aide sous chaque action (planche v18-scene-a-membres-ordinateur)", async ({ page }) => {
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await plus(ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour")).click();
  const action = (nom: string) => page.getByRole("menuitem", { name: nom, exact: true });
  await expect(action("Déplacer")).toHaveAccessibleDescription("Choisir un autre moment");
  await expect(action("Modifier")).toHaveAccessibleDescription("Date, heures, quoi, qui, note");
  await expect(action("Retirer")).toHaveAccessibleDescription("Libère la scène");
  await expect(action("Déplacer").getByText("Choisir un autre moment")).toBeVisible();
});

test("relecture — en chinois, l'aide sous chaque action du « ⋯ »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  const sketch = page.getByRole("region", { name: "10月11日星期日", exact: true }).getByRole("listitem").filter({ hasText: "Sketch · 仁爱团契" });
  await sketch.getByRole("button", { name: /^更多操作/ }).click();
  await expect(page.getByRole("menuitem", { name: "调整", exact: true })).toHaveAccessibleDescription("选择另一个时间");
  await expect(page.getByRole("menuitem", { name: "修改", exact: true })).toHaveAccessibleDescription("日期、时间、内容、参与者、备注");
  await expect(page.getByRole("menuitem", { name: "删除", exact: true })).toHaveAccessibleDescription("空出舞台");
});

test("relecture — Back-Office : un réglage de la saison s'écrit puis se relit une seule fois (plus de seconde lecture)", async ({ page }) => {
  const db = await ouvrirFete(page, `${BO}/paques`, { "programmes/paques-2027": DOC_PAQUES_2027_BROUILLON }, "2026-10-09", ALICE_EVT);
  await expect(page.getByRole("heading", { name: "Saison de Pâques 2027" })).toBeVisible();
  const carte = await reglageSaison(page, "Jour J");
  const lectures: string[] = [];
  page.on("request", (r) => {
    if (!r.url().endsWith(":runQuery")) return;
    const q = r.postDataJSON() as { structuredQuery?: { from?: { collectionId: string }[] } } | null;
    if (q?.structuredQuery?.from?.[0]?.collectionId === "programmes") lectures.push(r.url());
  });
  await carte.getByLabel("Choisir le jour J").fill("2027-04-04");
  await expect.poll(() => ecrituresProgrammes(db).length).toBe(1);
  expect(ecrituresProgrammes(db)[0].method).toBe("PATCH");
  await expect(carte.getByText("dimanche 4 avril 2027", { exact: true })).toBeVisible();
  await expect.poll(() => lectures.length).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(600);
  expect(lectures).toHaveLength(1);
});

test("relecture — captures à regarder (menu « ⋯ » avec ses aides, lecture échouée), PW_CAPTURES=<dossier>", async ({ page }) => {
  const dir = process.env.PW_CAPTURES;
  test.skip(!dir, "captures seulement avec PW_CAPTURES");
  const nom = test.info().project.name;
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  await plus(ligneDe(page, "Dimanche 11 octobre", "Sketch · Gp Amour")).click();
  await expect(page.getByRole("menuitem")).toHaveCount(3);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/relecture-menu-${nom}.png` });
  await page.keyboard.press("Escape");
  await page.route(/firestore\.googleapis\.com.*:runQuery/, coupeLesProgrammes);
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: "Impossible de charger la scène" })).toBeVisible();
  await page.screenshot({ path: `${dir}/relecture-echec-${nom}.png` });
});

test("evenements-app-2 — deux volets, 1 280 × 720 : « Ordre de passage du jour J » est le pied de la carte, entier et dans la fenêtre", async ({ page }) => {
  test.skip(!estGrandEcran(test.info()), "pied de carte : deux volets seulement");
  await page.setViewportSize({ width: 1280, height: 720 });
  await ouvrirFete(page, "/evenements/scene/noel", DOCS_P5);
  const carte = page.locator('[data-volet="liste"]');
  const ordre = carte.getByRole("button", { name: /Ordre de passage du jour J/ });
  await expect(ordre).toBeVisible();
  await page.getByRole("button", { name: /Semaines passées/ }).click();
  const c = (await carte.boundingBox())!;
  const o = (await ordre.boundingBox())!;
  expect(o.y + o.height, "le pied ne dépasse pas le bas de la carte").toBeLessThanOrEqual(c.y + c.height + 1);
  expect(o.y + o.height, "ni le bas de la fenêtre").toBeLessThanOrEqual(720);
});

test("evenements-app-7 — thème sombre : les carrés pris (jour sans fenêtre libre) des semaines prennent la variante sombre de la scène", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => { try { localStorage.setItem("theme", "dark"); } catch {} });
  // Le samedi 17 est pris de bout en bout (10:00–12:00) : sa case est pleine.
  await ouvrirFete(page, "/evenements/scene/noel", { ...DOCS_P5, "programmes/x7Kq2/creneaux/d": { ...RESAS_P5["programmes/x7Kq2/creneaux/d"], debut: "10:00", fin: "12:00" } });
  const pris = listeSemaines(page).locator('button:not([aria-current])').locator('[data-case="pris"]').first(); // la carte active garde l'encre inversée
  await expect(pris).toBeAttached();
  expect(await pris.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe("rgb(159, 168, 209)");
});

// Corrections du design, bo-evenements-1 : « Toutes les réservations » en tableau à partir de 640 px de conteneur, en liste
// « par jour » dessous ; chaque réservation garde son « ⋯ » (ou « Déplacer »), dans la fenêtre, sans défilement horizontal.
test("bo-evenements-1 — le tableau au-dessus de 720 px de conteneur, la liste « par jour » dessous : « ⋯ » ou « Déplacer » dans la fenêtre, rien ne défile", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await versToutesLesReservations(page);
  const section = page.getByRole("region", { name: "Toutes les réservations" });
  const largeur = (await section.boundingBox())!.width;
  await expect(page.getByTestId("reservations-tableau")).toBeVisible({ visible: largeur >= 720 });
  await expect(page.getByTestId("reservations-liste")).toBeVisible({ visible: largeur < 720 });
  const lignes = lignesTableau(page);
  await expect(lignes).toHaveCount(4);
  const fenetre = page.viewportSize()!.width;
  for (const ligne of await lignes.all()) {
    const bouton = ligne.getByRole("button", { name: /^(Plus d'actions|Déplacer)/ });
    await expect(bouton).toHaveCount(1);
    const b = (await bouton.boundingBox())!;
    expect(b.x + b.width, "le bouton reste dans la fenêtre").toBeLessThanOrEqual(fenetre);
  }
  const cadre = page.getByTestId(largeur >= 720 ? "reservations-tableau" : "reservations-liste");

  expect(await cadre.evaluate((el) => el.scrollWidth - el.clientWidth), "aucun défilement horizontal du cadre").toBeLessThanOrEqual(0);
  // Une réservation hors des plages garde son fond et « Déplacer ».
  const hors = lignes.filter({ hasText: "18:30 – 20:00" });
  await expect(hors).toHaveAttribute("data-hors-grille", "true");
  await expect(hors.getByRole("button", { name: "Déplacer" })).toBeVisible();
});

// bo-evenements-9 : en 中文, le type de réservation et le groupe se lisent en chinois, dans « Toutes les réservations » comme
// dans « Cette semaine » ; en français rien ne change ; une valeur sans clé s'affiche telle que stockée.
test("bo-evenements-9 — en 中文, « Danse · Gp Joie » se lit 舞蹈 · 喜乐团契 ; en français, « Danse » et « Gp Joie »", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  const docs = {
    ...DOCS_P8,
    "programmes/x7Kq2/creneaux/q": { ...resaDe("q", "2026-10-17", "10:00", "11:00"), quoi: "Théâtre", qui: ["Groupe Amour"], auteurUid: "uid-lea", auteurNom: "Léa M." },
  };
  await ouvrirFete(page, `${BO}/noel`, docs, "2026-10-09", ALICE_EVT);
  // En deux volets, « Toutes les réservations » est la vue d'une saison ouverte ; sur une colonne, elle s'ouvre en page.
  if (!estGrandEcran(test.info())) await versToutesLesReservations(page);
  const filtresZh = page.getByRole("group", { name: "筛选预约" });
  await filtresZh.getByRole("button", { name: /^已过/ }).click();
  await expect(lignesTableau(page)).toContainText(/舞蹈/);
  await expect(lignesTableau(page)).toContainText(/喜乐团契/);
  await filtresZh.getByRole("button", { name: /^即将到来/ }).click();
  await expect(lignesTableau(page).filter({ hasText: "Théâtre" })).toContainText("Groupe Amour");
});

test("bo-evenements-9 — en français, « Danse » et « Gp Joie » restent tels quels", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await versToutesLesReservations(page);
  await filtres(page).getByRole("button", { name: "Passées 1" }).click();
  await expect(lignesTableau(page)).toContainText(/Danse/);
  await expect(lignesTableau(page)).toContainText(/Gp Joie/);
});

test("bo-evenements-9 — libelleQui rend en chinois les mêmes caractères que `categories.Groupe …` de zh-CN.json", () => {
  for (const g of ["Paix", "Fidélité", "Bonté", "Amour", "Joie"]) {
    expect(libelleQui(`Gp ${g}`, "zh")).toBe((zhCN.categories as Record<string, string>)[`Groupe ${g}`]);
    expect(libelleQui(`Gp ${g}`, "fr")).toBe(`Gp ${g}`);
  }
  expect(libelleQui("Franco", "zh")).toBe("法语崇拜");
  expect(libelleQui("EDD 小班", "zh")).toBe("EDD 小班");
});

// bo-evenements-11 : plus de sous-titre recopié sous le titre de la scène.
test("bo-evenements-11 — la scène n'a plus de sous-titre sous son titre", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, DOCS_P8, "2026-10-09", ALICE_EVT);
  await expect(page.getByRole("heading", { level: 1, name: "Scène des fêtes" })).toBeVisible();
  await expect(page.getByText("Ce que voit l'assemblée, et sa gestion")).toHaveCount(0);
});

// bo-evenements-13 : la carte de gauche prend sa hauteur naturelle, c'est la page qui défile, le panneau de droite reste en place ;
// « Ordre de passage du jour J » est la troisième ligne de « Cette fête ».
test("bo-evenements-13 — deux volets, 1 280 × 720 : plus d'ascenseur dans la carte, la dernière semaine est atteignable, l'ordre de passage est la troisième ligne, le panneau de droite colle", async ({ page }) => {
  test.skip(!estGrandEcran(test.info()), "deux volets seulement");
  await page.setViewportSize({ width: 1280, height: 720 });
  await ouvrirFete(page, `${BO}/noel`, DOCS_P5, "2026-10-09", ALICE_EVT);
  const carte = page.locator('[data-volet="liste"]');
  await expect(carte).toBeVisible();
  await page.getByRole("button", { name: /Semaines passées/ }).click();
  const defilement = await carte.evaluate((el) => { const c = getComputedStyle(el); return { overflowY: c.overflowY, maxHeight: c.maxHeight, position: c.position }; });
  expect(defilement.overflowY, "pas d'ascenseur interne").not.toMatch(/auto|scroll/);
  expect(defilement.maxHeight).toBe("none");
  expect(defilement.position).not.toBe("sticky");
  // La dernière semaine : atteignable en faisant défiler la page, entière.
  const semaines = listeSemaines(page).getByRole("button");
  const derniere = semaines.last();
  await derniere.scrollIntoViewIfNeeded();
  const b = (await derniere.boundingBox())!;
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.y + b.height, "la dernière semaine n'est pas coupée").toBeLessThanOrEqual(720);
  // « Ordre de passage du jour J » : la troisième ligne de « Cette fête », sous « Toutes les réservations ».
  const ordre = carte.getByRole("button", { name: /Ordre de passage du jour J/ });
  const toutes = carte.getByRole("button", { name: /^Toutes les réservations/ });
  await expect(ordre).toHaveCount(1);
  expect(await ordre.evaluate((el, autre) => el.parentElement === (autre as HTMLElement).parentElement, await toutes.elementHandle())).toBe(true);
  // Le panneau de droite (« Cette semaine ») reste en vue pendant le défilement, quand il tient dans la fenêtre.
  const panneau = page.getByTestId("panneau-collant");
  const haut = (await panneau.boundingBox())!;
  if (haut.height <= 720 - 100) {
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(async () => (await panneau.boundingBox())!.y).toBeLessThan(120);
    await expect.poll(async () => (await panneau.boundingBox())!.y).toBeGreaterThan(0);
  }
});

// bo-evenements-10 : la pastille d'état est neutre, avec un point de couleur ; un seul composant, le mot reste dans l'élément.
test("bo-evenements-10 — « Ouvertes » : pastille neutre, point vert `aria-hidden` en dehors du texte ; en 中文 « 开放中 »", async ({ page }) => {
  await ouvrirFete(page, `${BO}/noel`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-10-09", ALICE_EVT);
  const etat = colonneFete(page).getByTestId("etat-edition");
  await expect(etat).toHaveText("Ouvertes");
  const point = etat.locator('[aria-hidden="true"]');
  await expect(point).toHaveCount(1);
  expect(await point.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(31, 157, 85)");
  expect(await etat.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
});

test("bo-evenements-10 — en 中文, la pastille de la scène dit 开放中", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("i18nextLng", "zh-CN"));
  await ouvrirFete(page, `${BO}/noel`, { "programmes/x7Kq2": DOC_NOEL_ANCIEN }, "2026-10-09", ALICE_EVT);
  await expect(page.getByTestId("etat-edition")).toHaveText("开放中");
});

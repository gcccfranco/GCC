import { expect, test } from "@playwright/test";
import { SECTIONS_EN_DEUX_VOLETS, cleDeTransition, disposerVolets, estSurLaListe } from "../src/lib/deuxVolets";

// Lot U4 bis, tranche B0 — fondations (docs/spec-pages-en-grand.md) : la règle
// que les tranches suivantes posent sur les pages. Fonctions pures, sans navigateur :
// aucune page ne change avec B0.

test.describe("DeuxVolets : quel volet se montre (Q1, Q2, Q3)", () => {
  test("en grand, sur une fiche : la liste à gauche, la page de la fiche à droite", () => {
    expect(disposerVolets(true, false)).toEqual({ liste: true, droite: "page" });
  });

  test("en grand, sur l'adresse de la liste : la liste et, à droite, son premier élément (jamais un volet vide)", () => {
    expect(disposerVolets(true, true)).toEqual({ liste: true, droite: "premier" });
  });

  test("un volet, sur l'adresse de la liste : la liste seule, comme aujourd'hui", () => {
    expect(disposerVolets(false, true)).toEqual({ liste: true, droite: null });
  });

  test("un volet, sur une fiche : la page seule, sans la liste, comme aujourd'hui", () => {
    expect(disposerVolets(false, false)).toEqual({ liste: false, droite: "page" });
  });

  test("l'adresse de la liste se reconnaît, barre finale comprise ; une fiche n'est pas la liste", () => {
    expect(estSurLaListe("/mes-services", "/mes-services")).toBe(true);
    expect(estSurLaListe("/mes-services/", "/mes-services")).toBe(true);
    expect(estSurLaListe("/mes-services/2026-10-18", "/mes-services")).toBe(false);
    expect(estSurLaListe("/harmonie/cours", "/harmonie")).toBe(false);
    // Une adresse voisine qui commence pareil n'est ni la liste ni une de ses fiches.
    expect(estSurLaListe("/mes-services-bis", "/mes-services")).toBe(false);
  });

  test("le fondu de page ne remonte pas une section en deux volets : sa liste reste montée d'un élément à l'autre (Q2)", () => {
    const sections = ["/mes-services", "/evenements"];
    // Toute adresse de la section garde la même clé : le layout (et sa liste) n'est pas remonté.
    expect(cleDeTransition("/mes-services", sections)).toBe("/mes-services");
    expect(cleDeTransition("/mes-services/2026-10-18", sections)).toBe("/mes-services");
    expect(cleDeTransition("/evenements/abc/", sections)).toBe("/evenements");
    // Ailleurs, la page se remonte à chaque adresse, comme aujourd'hui.
    expect(cleDeTransition("/setlists/abc", sections)).toBe("/setlists/abc");
    expect(cleDeTransition("/mes-services-bis", sections)).toBe("/mes-services-bis");
  });

  test("les sections inscrites (B3 : Harmonie) ; le cours et les sons ne prennent pas la clé du catalogue", () => {
    expect(SECTIONS_EN_DEUX_VOLETS).toEqual(expect.arrayContaining(["/harmonie", "/harmonie/cours", "/harmonie/rd2000"]));
    expect(cleDeTransition("/harmonie/substitutions/2m7-pour-4")).toBe("/harmonie");
    expect(cleDeTransition("/harmonie/cours/les-cadences")).toBe("/harmonie/cours");
    expect(cleDeTransition("/harmonie/rd2000/S01")).toBe("/harmonie/rd2000");
    // Une section pas encore passée en deux volets se remonte à chaque adresse, comme avant.
    expect(cleDeTransition("/setlists/abc")).toBe("/setlists/abc");
  });
});

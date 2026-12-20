import { expect, test } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import { parseChordPro } from "../src/lib/chordpro/parser";
import { lireFamille } from "../src/lib/harmonie/fiches";
import { appliquerDansLaSource, poserLIdee } from "../src/lib/harmonie/appliquer";
import { apercuDuChangement, suggestionsPour } from "../src/lib/harmonie/suggestions";
import { transitionEntre } from "../src/lib/harmonie/transitions";
import { modulationProposee } from "../src/lib/harmonie/modulation";
import { MODULATIONS } from "../src/lib/harmonie/regles";
import type { Fiche } from "../src/types/harmonie";

// Lot 9 / H2 et H4 : poser une suggestion dans le source d'un chant
// (« Essayer dans Ma version »), et la transition vers le chant suivant.

const DOSSIER = path.join(process.cwd(), "docs", "harmonie");
const fiches: Fiche[] = fs
  .readdirSync(DOSSIER)
  .filter((f) => /^\d\d-.+\.md$/.test(f) && !f.startsWith("00-"))
  .flatMap((f) => lireFamille(fs.readFileSync(path.join(DOSSIER, f), "utf-8"), f));

const CHANT = `{title: Essai}
{key: D}
{language: fr}

{start_of_verse: Couplet 1}
[D]Ma parole [G]tient [A]debout
[G]Encore [A]une fois
{end_of_verse}
`;

const ast = parseChordPro(CHANT);
const s1 = suggestionsPour(ast.sections, "D", fiches).find((s) => s.fiche.id === "substitutions/2m7-pour-4")!;

test("la suggestion se pose à son endroit, et nulle part ailleurs", () => {
  const apercu = apercuDuChangement(s1, "D")!;
  expect(apercu.avant).toBe("G – A");
  expect(apercu.apres).toBe("Em7 – A");
  const pose = appliquerDansLaSource(CHANT, s1.endroits[0], ["Em7", "A"]);
  expect(pose).toContain("[D]Ma parole [Em7]tient [A]debout");
  expect(pose, "la seconde ligne n'a pas bougé").toContain("[G]Encore [A]une fois");
  expect(pose.split("\n").length, "aucune ligne ajoutée ni perdue").toBe(CHANT.split("\n").length);
});

// BC-8 : dans le lecteur de GCC Louange, les sections sont des passages (identifiant d'occurrence, rang dans l'ordre joué).
test("un endroit dont la section n'est pas celle du texte se pose quand même, par la ligne de ses accords", () => {
  const e = s1.endroits[0];
  expect(e.places.every((p) => p.srcLine !== undefined)).toBe(true);
  const pose = appliquerDansLaSource(CHANT, { ...e, sectionUid: "verse-1-7", section: 7 }, ["Em7", "A"]);
  expect(pose).toContain("[D]Ma parole [Em7]tient [A]debout");
  // Sans ligne connue ni section retrouvée : rien n'est écrit.
  const sansLigne = { ...e, sectionUid: "verse-1-7", section: 7, places: e.places.map((p) => ({ ...p, srcLine: undefined })) };
  expect(appliquerDansLaSource(CHANT, sansLigne, ["Em7", "A"])).toBe(CHANT);
});

// BC-8, relecture : un endroit venu d'un autre texte (ligne au-delà de la fin) ne casse rien et n'écrit rien.
test("un endroit dont la ligne est hors du texte ne s'écrit pas", () => {
  const e = s1.endroits[0];
  const ailleurs = { ...e, sectionUid: "verse-1-7", section: 7, places: e.places.map((p) => ({ ...p, srcLine: 400 })) };
  expect(appliquerDansLaSource(CHANT, ailleurs, ["Em7", "A"])).toBe(CHANT);
});

// BC-8 : « Essayer » pose toute l'idée (un changement par endroit), dite dans la tonalité jouée, dans le texte resté dans la sienne.
test("toute une idée, dite dans une autre tonalité : deux endroits de la même ligne, écrits dans la tonalité du texte", () => {
  const chant = `{title: B}\n{key: D}\n\n{start_of_verse: Couplet}\nOui [A]à Toi [Bm]seul, oui [A]à Toi [Bm]seul\n{end_of_verse}\n`;
  // Joué en C (deux demi-tons plus bas) : le volet lit « G – Am » deux fois, et dit son idée en C.
  const enC = parseChordPro(chant.replace("{key: D}", "{key: C}").replace(/\[A\]/g, "[G]").replace(/\[Bm\]/g, "[Am]"));
  const s = suggestionsPour(enC.sections, "C", fiches).find((x) => x.fiche.id === "passage/2-5-mineur")!;
  expect(s.endroits.map((e) => e.places.map((p) => `${p.srcLine}:${p.accord}`)), "deux endroits dans la ligne").toEqual([["4:0", "4:1"], ["4:2", "4:3"]]);
  const changements = s.endroits.map((endroit) => ({ endroit, apres: apercuDuChangement(s, "C", endroit)!.apresListe }));
  expect(changements[0].apres).toEqual(["Bm7b5", "E7", "Am"]);
  // Du dernier au premier : le premier endroit garde ses rangs, bien que le second allonge la ligne.
  expect(poserLIdee(chant, changements, "C")).toContain("Oui [C#m7b5]à Toi [F#7][Bm]seul, oui [C#m7b5]à Toi [F#7][Bm]seul");
  // Sans tonalité écrite, on ne sait pas de combien ramener : rien n'est écrit.
  expect(poserLIdee(chant.replace("{key: D}\n", ""), changements, "C")).toBe(chant.replace("{key: D}\n", ""));
});

test("un motif qui s'allonge ajoute ses accords à la suite", () => {
  // B1 : « 1 → 6m » devient « 1 – 5/7 → 6m » : trois accords à la place de deux.
  const chant = `{title: B}\n{key: D}\n\n{start_of_verse: Couplet}\n[D]Une ligne [Bm]qui descend\n{end_of_verse}\n`;
  const b1 = suggestionsPour(parseChordPro(chant).sections, "D", fiches).find((s) => s.fiche.id === "basses/descend")!;
  const pose = appliquerDansLaSource(chant, b1.endroits[0], ["D", "A/C#", "Bm"]);
  expect(pose).toContain("[D]Une ligne [A/C#][Bm]qui descend");
});

test("un motif à cheval sur deux lignes est posé sur les deux", () => {
  // Le moteur cherche le motif dans toute la section : il peut commencer en
  // fin de ligne et finir sur la suivante. Longtemps, seule la première ligne
  // était réécrite — l'idée ne changeait rien (917 endroits du répertoire).
  const chant = `{title: Cheval}\n{key: D}\n\n{start_of_verse: Couplet}\n[D]Une ligne qui finit\n[Bm]et la suite descend\n{end_of_verse}\n`;
  const b1 = suggestionsPour(parseChordPro(chant).sections, "D", fiches).find((s) => s.fiche.id === "basses/descend")!;
  expect(b1.endroits[0].places.map((p) => p.ligne), "le motif tient sur deux lignes").toEqual([0, 1]);
  const pose = appliquerDansLaSource(chant, b1.endroits[0], ["D", "A/C#", "Bm"]);
  expect(pose, "la ligne du motif a changé").not.toBe(chant);
  expect(pose).toContain("[D]Une ligne qui finit");
  expect(pose).toContain("[A/C#][Bm]et la suite descend");
});

test("les paroles et les autres sections ne bougent pas", () => {
  const pose = appliquerDansLaSource(CHANT, s1.endroits[0], ["Em7", "A"]);
  expect(pose).toContain("{start_of_verse: Couplet 1}");
  expect(pose).toContain("{title: Essai}");
  expect(pose.replace(/\[[^\]]*\]/g, ""), "le texte chanté est intact").toBe(CHANT.replace(/\[[^\]]*\]/g, ""));
});

test("un chant joué dans une autre tonalité revient dans celle d'origine", () => {
  // Le chant est écrit en D et joué en F (+3) : ce qu'on voit en F doit
  // s'écrire en D dans le source de Ma version.
  const pose = appliquerDansLaSource(CHANT, s1.endroits[0], ["Gm7", "C"], 3, "D");
  expect(pose).toContain("[D]Ma parole [Em7]tient [A]debout");
});

test("une modulation vise le dernier refrain, et son accord d'approche la fin d'avant", () => {
  const chant = `{title: M}\n{key: D}\n\n{start_of_verse: Couplet}\n[D]Un couplet [A]qui finit\n{end_of_verse}\n\n{start_of_chorus: Refrain}\n[G]Le refrain [D]qui monte\n{end_of_chorus}\n`;
  const sections = parseChordPro(chant).sections;
  const parLe5 = MODULATIONS.find((m) => m.fiche === "modulations/ton-par-le-5")!;
  const prop = modulationProposee(sections, "D", parLe5)!;
  expect(prop.sectionNom, "le dernier refrain").toBe("Refrain");
  expect(prop.tonaliteCible, "un ton plus haut").toBe("E");
  expect(prop.approche, "le 5 de la nouvelle tonalité").toEqual(["B7"]);
  expect(prop.endroitApproche?.sectionNom, "à la fin du couplet").toBe("Couplet");
  expect(prop.endroitApproche?.accords, "sur son dernier accord").toEqual(["A"]);

  const directe = MODULATIONS.find((m) => m.fiche === "modulations/directe")!;
  expect(modulationProposee(sections, "D", directe)!.approche, "rien à ajouter").toEqual([]);
});

test("la transition vers le chant suivant suit l'écart des tonalités", () => {
  expect(transitionEntre("D", "D")).toEqual({ ficheId: "transitions/meme-tonalite", ecart: 0, approche: null });
  expect(transitionEntre("D", "G")).toEqual({ ficheId: "transitions/vers-le-4", ecart: 5, approche: "D" });
  expect(transitionEntre("D", "A")).toEqual({ ficheId: "transitions/vers-le-5", ecart: 7, approche: "E" });
  expect(transitionEntre("D", "E")).toEqual({ ficheId: "transitions/ton-plus-haut", ecart: 2, approche: "B" });
  expect(transitionEntre("D", "C")).toEqual({ ficheId: "transitions/ton-plus-bas", ecart: 10, approche: "G" });
  expect(transitionEntre("D", "Bb"), "tonalité éloignée").toEqual({
    ficheId: "transitions/note-commune", ecart: 8, approche: "F",
  });
  expect(transitionEntre("D", "n'importe quoi")).toBeNull();
});

test("chaque transition renvoie à une fiche qui existe", () => {
  const ids = new Set(fiches.map((f) => f.id));
  for (const vers of ["D", "G", "A", "E", "C", "Bb", "F#"]) {
    const tr = transitionEntre("D", vers)!;
    expect(ids.has(tr.ficheId), `${vers} → ${tr.ficheId}`).toBe(true);
  }
});

// BC-8, point 1 (Timothée, 20/12/2026 : « Go pour les deux premiers points ») : trois « 1 » de suite, la règle trouve deux
// endroits qui se chevauchent (1er-2e, 2e-3e). « Essayer » les posait tous les deux et écrivait « D – Bm – Bm », là où la
// carte ne montre que le premier (« D – D → D – Bm »). Seul l'endroit montré se pose ; un endroit qui ne touche à aucun
// accord déjà pris se pose toujours.
test("deux endroits qui se chevauchent : seul celui que la carte montre se pose", () => {
  const poser = (ligne: string) => {
    const chant = `{title: C}\n{key: D}\n\n{start_of_verse: Couplet}\n${ligne}\n[G]Et la [A]suite\n{end_of_verse}\n`;
    const s = suggestionsPour(parseChordPro(chant).sections, "D", fiches).find((x) => x.fiche.id === "substitutions/6m-pour-1-repete")!;
    const changements = s.endroits.map((endroit) => ({ endroit, apres: apercuDuChangement(s, "D", endroit)!.apresListe }));
    return { endroits: s.endroits.map((e) => e.places.map((p) => p.accord).join("-")), montre: apercuDuChangement(s, "D")!.apres, pose: poserLIdee(chant, changements, "D").split("\n")[4] };
  };
  const trois = poser("[D]Un [D]deux [D]trois");
  expect(trois.endroits, "deux endroits, qui partagent le deuxième accord").toEqual(["0-1", "1-2"]);
  expect(trois.montre).toBe("D – Bm");
  expect(trois.pose).toBe("[D]Un [Bm]deux [D]trois");
  // Quatre de suite : le premier et le troisième endroits ne se touchent pas, ils se posent tous les deux.
  const quatre = poser("[D]Un [D]deux [D]trois [D]quatre");
  expect(quatre.endroits).toEqual(["0-1", "1-2", "2-3"]);
  expect(quatre.pose).toBe("[D]Un [Bm]deux [D]trois [Bm]quatre");
});

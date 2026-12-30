import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseChordPro } from "../src/lib/chordpro/parser";
import { canSetPresentationLink, estRegieDeLaSetlist, peutExporterFreeShow } from "../src/lib/access";
import type { SongContent } from "../src/lib/api/songs";
import type { FSSetlist } from "../src/types/setList";
import type { UserProfile } from "../src/types/user";
import type { ChordProSection } from "../src/types/chordPro";
import {
  decouperChinois,
  decouperFrancais,
  fabriquerProjetFreeShow,
  nomDeGroupe,
  nomFichierFreeShow,
  type FreeShowProjet,
} from "../src/lib/setlist/freeshow";

// Fabrication d'un .project FreeShow (docs/spec-export-freeshow.md) : fonctions pures, pas de navigateur.

function section(over: Partial<ChordProSection>): ChordProSection {
  return { type: "verse", id: "verse-1", name: "Couplet", lines: [], uid: "verse-1-0", ...over };
}

test("FR : ligne longue coupée à la virgule du milieu, virgule retirée", () => {
  expect(decouperFrancais(["Bien avant le chant, qui créa l'univers"])).toEqual([["Bien avant le chant", "qui créa l'univers"]]);
});

test("FR : ligne longue sans virgule centrale coupée vers le milieu, jamais après un petit mot", () => {
  expect(decouperFrancais(["C'est une promesse et pas une récompense"])).toEqual([["C'est une promesse", "et pas une récompense"]]);
  expect(decouperFrancais(["Oui, Tu es mon Dieu et mon Roi pour toujours"])).toEqual([["Oui, Tu es mon Dieu", "et mon Roi pour toujours"]]);
  expect(decouperFrancais(["Anticonstitutionnellement-parfaitement-sansespace"])).toEqual([
    ["Anticonstitutionnellement-parfaitement-sansespace"],
  ]);
});

test("FR : ligne très longue répartie sur plusieurs diapos", () => {
  expect(
    decouperFrancais(["Et nous élevons nos mains, Et nous élevons nos voix, Nous élevons nos louanges"]).flat().every((l) => l.length <= 30),
  ).toBe(true);
});

test("FR : une phrase finie ne partage pas sa diapo avec la suivante", () => {
  expect(decouperFrancais(["Amen, amen ! Ce que Ta bouche a dit"])).toEqual([["Amen, amen"], ["Ce que Ta bouche a dit"]]);
  expect(decouperFrancais(["Tu es là.", "Je crois"])).toEqual([["Tu es là"], ["Je crois"]]);
});

test("FR : une interjection d'un mot reste avec sa phrase, un guillemet fermant avec la sienne", () => {
  expect(decouperFrancais(["Oh ! Je T'adore, oui, je T'adore."])).toEqual([["Oh ! Je T'adore", "oui, je T'adore"]]);
  expect(decouperFrancais(["Seigneur Jésus ! Comment ? Comment ?"])).toEqual([["Seigneur Jésus"], ["Comment ? Comment"]]);
  expect(decouperFrancais(["Nous crions : « Abba, Père ! »", "Amen"])).toEqual([["Nous crions : « Abba, Père ! »"], ["Amen"]]);
});

test("FR : la fin d'une ligne très longue ne partage pas sa diapo avec la ligne suivante", () => {
  expect(
    decouperFrancais(["Laisse-moi te conter l'histoire qui témoigne de la grâce,", "D'un Dieu qui apporte l'espoir à un peuple dans l'impasse"]).at(-1),
  ).toEqual(["D'un Dieu qui apporte l'espoir", "à un peuple dans l'impasse"]);
});

test("les marques de reprise et la ponctuation de tête ne se projettent pas", () => {
  expect(decouperFrancais(["Tu es mon seul bien X2", "Alléluia (x2)", ": Tu es saint (bis)"])).toEqual([
    ["Tu es mon seul bien", "Alléluia"],
    ["Tu es saint"],
  ]);
  expect(decouperChinois([{ texte: "我们敬拜你 (x2)", pinyin: "wǒ men jìng bài nǐ" }])).toEqual([
    { caracteres: "我们敬拜你", pinyin: "wǒ men jìng bài nǐ" },
  ]);
  for (const texte of ["我赞美你x2", "我赞美你（x2）"]) {
    expect(decouperChinois([{ texte, pinyin: "wǒ zàn měi nǐ" }])).toEqual([{ caracteres: "我赞美你", pinyin: "wǒ zàn měi nǐ" }]);
  }
});

test("FR : deux courtes réunies, jamais trois ; courte suivie d'une longue seule", () => {
  expect(decouperFrancais(["Un", "Deux", "Trois"])).toEqual([["Un", "Deux"], ["Trois"]]);
  const longue = "Tu es fidèle de génération en génération";
  expect(decouperFrancais(["Court", longue])).toEqual([["Court"], ...decouperFrancais([longue])]);
});

test("FR : ponctuation de fin retirée avant de mesurer", () => {
  expect(decouperFrancais(["Alléluia ;", "Gloire à Dieu :", "Amen,"])).toEqual([["Alléluia", "Gloire à Dieu"], ["Amen"]]);
  // 30 caractères + virgule : reste une ligne courte.
  expect(decouperFrancais(["a".repeat(30) + ","])).toEqual([["a".repeat(30)]]);
});

test("ZH : demi-phrases, pinyin réparti, ponctuation retirée", () => {
  expect(decouperChinois([{ texte: "我们要欢呼，述说他的作为。", pinyin: "wǒ men yào huān hū shù shuō tā de zuò wéi" }])).toEqual([
    { caracteres: "我们要欢呼", pinyin: "wǒ men yào huān hū" },
    { caracteres: "述说他的作为", pinyin: "shù shuō tā de zuò wéi" },
  ]);
  // Pinyin trop long : le dernier morceau prend le reste ; trop court : morceaux suivants vides.
  expect(decouperChinois([{ texte: "我爱；你", pinyin: "a b c d" }])).toEqual([
    { caracteres: "我爱", pinyin: "a b" },
    { caracteres: "你", pinyin: "c d" },
  ]);
  expect(decouperChinois([{ texte: "我爱；你", pinyin: "a" }])).toEqual([
    { caracteres: "我爱", pinyin: "a" },
    { caracteres: "你", pinyin: "" },
  ]);
});

test("ZH : demi-phrases courtes réunies sur une diapo, une espace entre elles", () => {
  expect(decouperChinois([{ texte: "圣哉、圣哉、圣哉，昔在今在永在；", pinyin: "shèng zāi shèng zāi shèng zāi xī zài jīn zài yǒng zài" }])).toEqual([
    { caracteres: "圣哉 圣哉 圣哉", pinyin: "shèng zāi  shèng zāi  shèng zāi" },
    { caracteres: "昔在今在永在", pinyin: "xī zài jīn zài yǒng zài" },
  ]);
  expect(decouperChinois([{ texte: "奇异恩典，何等甘甜，", pinyin: "qí yì ēn diǎn hé děng gān tián" }])).toEqual([
    { caracteres: "奇异恩典 何等甘甜", pinyin: "qí yì ēn diǎn  hé děng gān tián" },
  ]);
});

test("ZH : phrase plus large que l'écran, sans ponctuation, coupée entre deux mots", () => {
  expect(decouperChinois([{ texte: "求主使我靠十架因有生命泉源", pinyin: "qiú zhǔ shǐ wǒ kào shí jià yīn yǒu shēng mìng quán yuán" }])).toEqual([
    { caracteres: "求主使我靠十架", pinyin: "qiú zhǔ shǐ wǒ kào shí jià" },
    { caracteres: "因有生命泉源", pinyin: "yīn yǒu shēng mìng quán yuán" },
  ]);
  const coupe = (texte: string) => decouperChinois([{ texte, pinyin: null }]).map((d) => d.caracteres);
  expect(coupe("你却给我生命使我能单单为你活")).toEqual(["你却给我生命", "使我能单单为你活"]);
  // Jamais avant une particule qui dépend du mot précédent.
  expect(coupe("看见神的国在光速中迸发出色彩")).toEqual(["看见神的国", "在光速中迸发出色彩"]);
});

test("ZH : guillemet fermant, interjection et mots latins", () => {
  const coupe = (texte: string) => decouperChinois([{ texte, pinyin: null }]).map((d) => d.caracteres);
  expect(coupe("“主我爱你。”")).toEqual(["“主我爱你”"]);
  expect(coupe("Oh！仰望神儿子！")).toEqual(["Oh 仰望神儿子"]);
  // Une lettre latine compte pour un demi-caractère : ensemble, elles dépasseraient l'écran à 150 px.
  expect(coupe("I believe，我相信耶稣是真神")).toEqual(["I believe", "我相信耶稣是真神"]);
});

test("noms et couleurs des groupes", () => {
  expect(nomDeGroupe(section({ number: "2" }))).toEqual({ nom: "Couplet 2", couleur: "#0074D9", globalGroup: "52d1c2a2225" });
  expect(nomDeGroupe(section({ type: "verse", name: "主歌/Couplet (x2)" }))).toEqual({
    nom: "Couplet 1",
    couleur: "#39CCCC",
    globalGroup: "verse",
  });
  expect(nomDeGroupe(section({ type: "chorus" }))).toEqual({ nom: "Refrain 1", couleur: "#2ECC40", globalGroup: "chorus" });
  expect(nomDeGroupe(section({ type: "bridge", number: "2" }))).toEqual({ nom: "Pont 2", couleur: "#d1d1d1", globalGroup: "c17232ae333" });
  expect(nomDeGroupe(section({ type: "bridge" }))).toEqual({ nom: "Pont", couleur: "#FFFFFF", globalGroup: "bridge" });
  expect(nomDeGroupe(section({ type: "chorus", name: "Dernière phrase – R" }))).toEqual({ nom: "Dp", couleur: "#FF4136", globalGroup: "fc59f43ee44" });
  expect(nomDeGroupe(section({ type: "prechorus" }))).toEqual({ nom: "Pré-refrain", couleur: "#AAAAAA", globalGroup: "pre_chorus" });
  expect(nomDeGroupe(section({ type: "outro" }))).toEqual({ nom: "Final", couleur: "#FFDC00", globalGroup: "79a028a0f9c" });
  expect(nomDeGroupe(section({ type: "other", name: "Tag (x2)" }))).toEqual({ nom: "Tag", couleur: "#563f3e", globalGroup: "tag" });
  // Au-delà des groupes de la régie : nom et gris, sans groupe global.
  expect(nomDeGroupe(section({ number: "5" }))).toEqual({ nom: "Couplet 5", couleur: "#AAAAAA" });
});

test("nom de fichier : la date, précédée du nom de la rencontre", () => {
  expect(nomFichierFreeShow({ date: "2026-11-01", category: "Culte Francophone" })).toBe("011126.project");
  expect(nomFichierFreeShow({ date: "2026-10-25", category: "Interfranco" })).toBe("Interfranco 251026.project");
  expect(nomFichierFreeShow({ date: "2026-12-24", category: "Noël" })).toBe("Noël 241226.project");
});

function contenu(slug: string): SongContent {
  const source = readFileSync(`content/songs/${slug}.cho`, "utf8");
  return { slug, ast: parseChordPro(source), source };
}

test("une section réécrite à l'identique reprend le même groupe", () => {
  const ast = parseChordPro("{title: Essai}\n{start_of_chorus}\nGloire à Dieu\n{end_of_chorus}\n{start_of_verse}\nTu es bon\n{end_of_verse}\n{start_of_chorus}\nGloire à Dieu\n{end_of_chorus}\n");
  const item = { songSlug: "essai", position: 1, structureOverride: null, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, sectionNotes: {}, notes: "" };
  const projet = fabriquerProjetFreeShow({ date: "2026-11-01", category: "Culte Francophone", items: [item] }, { essai: { slug: "essai", ast, source: "" } });
  const show = Object.values(projet.shows)[0];
  const [, r1, , r2] = Object.values(show.layouts)[0].slides.map((e) => e.id);
  expect(show.slides[r1].group).toBe("Refrain 1");
  expect(r2).toBe(r1);
});

/** Export d'un seul chant : ses groupes dans l'ordre joué, et ses diapos de paroles (toutes les zones de chacune). */
function exporter(slug: string, category: string, over: Record<string, unknown> = {}) {
  const item = { songSlug: slug, position: 1, structureOverride: null, keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, sectionNotes: {}, notes: "", ...over };
  const show = Object.values(fabriquerProjetFreeShow({ date: "2026-12-20", category, items: [item] }, { [slug]: contenu(slug) }).shows)[0];
  const entrees = Object.values(show.layouts)[0].slides.map((e) => show.slides[e.id]);
  const paroles = Object.values(show.slides).filter((s) => s.group !== "." && s.group !== "Rien");
  return { groupes: entrees.map((s) => s.group), titre: entrees[0], paroles };
}

test("section marquée « (x2) » jouée deux fois, sauf si la présidence l'a déjà répétée", () => {
  const defaut = exporter("主的喜乐是我力量", "Culte Francophone").groupes;
  expect(defaut).toEqual([".", "Couplet 1", "Couplet 1", "Refrain 1", "Rien"]);
  const ids = contenu("主的喜乐是我力量").ast.sections.map((s) => s.uid);
  const structure = (...structureOverride: string[]) => exporter("主的喜乐是我力量", "Culte Francophone", { structureOverride }).groupes.slice(1, -1);
  expect(structure(ids[1], ids[0])).toEqual(["Refrain 1", "Couplet 1", "Couplet 1"]);
  expect(structure(ids[0], ids[0], ids[1])).toEqual(["Couplet 1", "Couplet 1", "Refrain 1"]);
  // « (x3) » : trois fois ; un Tag marqué reste joué une fois, comme chez la régie.
  expect(exporter("我神我王", "Culte Francophone").groupes.filter((g) => g === "Pont")).toHaveLength(3);
  expect(exporter("仰望神儿子", "Culte Francophone").groupes.filter((g) => g === "Tag")).toHaveLength(1);
});

test("Interfranco, Intergroupe, Noël : une zone vide pour la traduction, sous les paroles", () => {
  const vide = { lines: [{ text: [{ value: "" }] }] };
  for (const [slug, categorie, police] of [
    ["abba-pere", "Noël", "120px;font-family: 'KaiTi'"],
    ["abba-pere", "Intergroupe", "120px;font-family: 'KaiTi'"],
    ["一生爱你", "Interfranco", "70px;font-family: 'Corbel'"],
  ]) {
    const { titre, paroles } = exporter(slug, categorie);
    expect(titre.items).toHaveLength(1);
    for (const { items } of paroles) {
      expect(items).toHaveLength(2);
      expect(items[1]).toMatchObject(vide);
      expect(items[1].lines[0].text[0].style).toContain(police);
      // Les deux zones ne se chevauchent pas.
      const px = (style: string, cle: string) => parseFloat(style.match(new RegExp(`${cle}:([\\d.]+)px`))![1]);
      expect(px(items[0].style, "top") + px(items[0].style, "height")).toBeLessThanOrEqual(px(items[1].style, "top"));
    }
  }
  // Culte : une seule zone. La régie laisse aussi seuls les chants français à l'Interfranco et chinois à Noël.
  expect(exporter("abba-pere", "Interfranco").paroles.every((d) => d.items.length === 1)).toBe(true);
  expect(exporter("abba-pere", "Culte Francophone").paroles.every((d) => d.items.length === 1)).toBe(true);
  expect(exporter("一生爱你", "Noël").paroles.every((d) => d.items.length === 1)).toBe(true);
});

test("projet complet : chant FR, chant ZH, transition exclue", () => {
  const contents = { "abba-pere": contenu("abba-pere"), 一生爱你: contenu("一生爱你") };
  const base = { keyOverride: null, showChords: true, showPinyin: true, useJianpu: false, sectionNotes: {}, notes: "" };
  const items = [
    { ...base, songSlug: "一生爱你", position: 3, structureOverride: ["verse-2-0", "chorus-3-1"] },
    { ...base, type: "transition" as const, songSlug: "", position: 2, structureOverride: null },
    { ...base, songSlug: "abba-pere", position: 1, structureOverride: ["verse-2-0", "chorus-3-1", "chorus-3-2"] },
  ];
  let n = 0;
  const nouvelId = () => (++n).toString(16).padStart(11, "0");
  const projet: FreeShowProjet = JSON.parse(
    JSON.stringify(fabriquerProjetFreeShow({ date: "2026-11-01", category: "Culte Francophone", items }, contents, { maintenant: 1000, nouvelId })),
  );

  expect(projet.project.name).toBe("01/11/26");
  expect(projet.project.shows.map((s) => s.index)).toEqual([0, 1]);
  expect(projet.categories.presentation.name).toBe("Chants");
  const [fr, zh] = projet.project.shows.map((s) => projet.shows[s.id]);
  expect([fr.name, zh.name]).toEqual([contents["abba-pere"].ast.metadata.title, "一生爱你"]);

  const resume = (show: typeof fr) => {
    const layout = Object.values(show.layouts)[0];
    expect(show.settings.activeLayout).toBe(Object.keys(show.layouts)[0]);
    const ids = layout.slides.map((e) => e.id);
    expect(show.slides[ids[0]].group).toBe(".");
    expect(show.slides[ids[ids.length - 1]]).toMatchObject({ group: "Rien", items: [] });
    return { layout, ids };
  };
  const a = resume(fr);
  // Couplet, refrain, refrain repris : même id deux fois, de suite.
  const tetes = a.ids.slice(1, -1);
  expect(tetes).toHaveLength(3);
  expect(tetes[1]).toBe(tetes[2]);
  expect(tetes[0]).not.toBe(tetes[1]);
  // Chaque fille figure dans un `children`, et la layout les déroule par la même entrée.
  const filles = Object.keys(fr.slides).filter((id) => fr.slides[id].group === null);
  expect(filles.length).toBeGreaterThan(0);
  const enfants = Object.values(fr.slides).flatMap((s) => s.children ?? []);
  expect(enfants.sort()).toEqual(filles.sort());
  expect(Object.keys(a.layout.slides[2].children ?? {}).length).toBe(fr.slides[tetes[1]].children!.length);
  expect(fr.slides[tetes[1]].globalGroup).toBe("chorus");

  const textes = (show: typeof fr) =>
    Object.values(show.slides).flatMap((s) => s.items.flatMap((i) => i.lines.map((l) => l.text[0])));
  expect(textes(fr).every((t) => !/[,;:.!?…]$/.test(t.value))).toBe(true);

  resume(zh);
  const zhTextes = textes(zh);
  expect(zhTextes.some((t) => t.style.includes("'Corbel'") && /[a-zǎ]/i.test(t.value))).toBe(true);
  expect(zhTextes.some((t) => t.style.includes("'KaiTi'") && /[㐀-鿿]/.test(t.value))).toBe(true);
  expect(zhTextes.every((t) => !/[，。]/.test(t.value))).toBe(true);

  // FreeShow donne une seule taille à une zone ajustée : le chinois n'en a pas (150 et 80 px gardés), le français si.
  const zonesDe = (show: typeof fr) =>
    Object.values(show.slides).filter((s) => s.group !== "." && s.group !== "Rien").flatMap((s) => s.items);
  expect(zonesDe(zh).some((i) => "textFit" in i || "autoFontSize" in i)).toBe(false);
  expect(zonesDe(fr).every((i) => i.textFit === "shrinkToFit" && i.autoFontSize === 100)).toBe(true);
  // Titre de longueur libre : ajusté, sans taille figée.
  for (const show of [fr, zh]) {
    const titre = Object.values(show.slides).find((s) => s.group === ".")!.items[0];
    expect(titre.textFit).toBe("shrinkToFit");
    expect(titre.autoFontSize).toBeUndefined();
  }
  expect([...textes(fr), ...zhTextes].every((t) => t.style.includes("text-transform: uppercase") && t.style.includes("#FFFFFF"))).toBe(true);

  // Aperçu de la découpe, pour relecture.
  for (const show of [fr, zh]) {
    const ids = Object.values(show.layouts)[0].slides.map((e) => e.id);
    const ecrire = (id: string) => `[${show.slides[id].group}] ` + show.slides[id].items.map((i) => i.lines.map((l) => l.text[0].value).join(" / ")).join("");
    console.log(show.name + "\n" + ids.flatMap((id) => [id, ...(show.slides[id].children ?? [])]).map(ecrire).join("\n"));
  }
});

test("bouton d'export : toute la Régie, sans lieu coché ; lien de présentation inchangé", () => {
  const u = { uid: "uid-regie", email: "regie@example.com" } as Parameters<typeof canSetPresentationLink>[0];
  const profil = (dansEquipes: string[]) => ({ uid: "uid-regie", serviceRoles: {}, dansEquipes, lieuxRegie: [] }) as unknown as UserProfile;
  const setlist = (category: string, isPrivate = false) => ({ id: "s", ownerId: "autre", category, isPrivate, items: [] }) as unknown as FSSetlist;
  for (const categorie of ["Culte Francophone", "Groupe Paix", "中班"]) {
    const s = setlist(categorie);
    expect(peutExporterFreeShow(u, profil(["regie"]), s, true), categorie).toBe(true);
    expect(peutExporterFreeShow(u, profil(["louange"]), s, true), categorie).toBe(false);
    expect(peutExporterFreeShow(u, profil(["regie"]), setlist(categorie, true), true), `${categorie}, privée`).toBe(false);
    expect(canSetPresentationLink(u, profil(["regie"]), s, estRegieDeLaSetlist(profil(["regie"]), s, true), true), categorie).toBe(false);
  }
  // Back-office coupé : le rôle `regie` du profil, seul.
  expect(peutExporterFreeShow(u, profil(["regie"]), setlist("Groupe Paix"), false)).toBe(false);
});

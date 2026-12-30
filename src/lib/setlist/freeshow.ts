import type { SongContent } from "@/lib/api/songs";
import type { ChordProSection } from "@/types/chordPro";
import type { FSSetlist } from "@/types/setList";
import { paroleDeLigne } from "@/components/song/copyLyrics";
import { itemAst } from "@/lib/chordpro/itemContent";
import { isDp } from "@/lib/setlist/dp";
import { playedSections } from "@/lib/setlist/playedSections";
import { estUnChant } from "@/lib/setlist/propositions";

// Export d'une setlist au format projet de FreeShow (`.project`, JSON), pour la régie
// (docs/spec-export-freeshow.md, lot FS). Fonctions pures : la fabrication se fait dans le navigateur.
// Les seuils et les styles viennent des projets de la régie (spec, « Ce que montrent les 12 projets »).

/** Au-delà de ce nombre de caractères (ponctuation de fin retirée), une ligne se coupe en deux sur la diapo. */
export const LIGNE_LONGUE = 30;
/** Au-delà, la ligne se coupe d'abord en deux morceaux, traités ensuite comme des lignes (une ou plusieurs diapos). */
export const LIGNE_TRES_LONGUE = 50;
/** Une diapo chinoise réunit des demi-phrases tant que celles d'avant ont au plus `DEMI_PHRASE_COURTE` caractères
 *  et que le tout en a au plus `DIAPO_ZH` (« 奇异恩典 何等甘甜 »). */
export const DEMI_PHRASE_COURTE = 4;
export const DIAPO_ZH = 11;
/** Largeur de l'écran à 150 px (`largeurZh`) : au-delà, une phrase sans ponctuation se coupe entre deux mots. */
export const LIGNE_ZH = 12;

const HANZI = /[㐀-鿿]/;
const HANZI_G = /[㐀-鿿]/g;
const PONCTUATION_FIN = /[,.;:!?…\s]+$/;
/** Marques de reprise écrites dans les paroles : « (x2) », « X2 », « (bis) », « （x2） ». */
const REPRISE = /[(（]\s*(?:[x×]\s*[\d.]*|\d+\s*[x×]|bis)\s*[)）]|(?<=^|[\s㐀-鿿])[x×]\s?\d+(?=\s|$)/gi;
/** Fin de phrase : après `. ! ? …`, sauf devant un guillemet fermant et sauf après un seul mot (« Oh ! Je t'adore »). */
const FIN_DE_PHRASE = /(?<=[.!?…])(?<!(?:^|[.!?…]\s)\s*[\p{L}’']+\s?[!?])\s+(?![\s»”])/u;
/** Petits mots qu'une fin de ligne ne doit pas isoler de la suite (« une promesse et / pas… »). */
const MOTS_LIES = new Set(
  ("le la les un une des du de au aux à et ou ni que qui dont où en dans sur sous par pour sans avec vers chez " +
    "mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs ce cet cette ces je tu il elle on nous vous ils " +
    "ne me te se si comme quand car mais plus tout toute tous toutes ô est es suis sont a as ai").split(" "),
);

// ───────────────────────── Découpe ─────────────────────────

/** Ligne telle qu'elle se projette : sans marque de reprise ni ponctuation au bord. */
function nettoyer(texte: string): string {
  return texte.replace(REPRISE, " ").replace(/\s+/g, " ").replace(PONCTUATION_FIN, "").replace(/^[\s,.;:!?]+/, "");
}

/** Coupe une ligne longue en deux, à l'espace le plus proche du milieu : une virgule ou un écho « (…) » vaut 20 % de
 *  la ligne d'avance, un petit mot en fin de ligne 20 % de retard. Sans espace : une seule ligne. */
function couperEnDeux(texte: string): string[] {
  let coupe: number | null = null;
  let meilleur = Infinity;
  for (const { index } of texte.matchAll(/ /g)) {
    const avant = texte.slice(0, index);
    const dernierMot = avant.split(" ").pop()!.toLowerCase();
    let cout = Math.abs(index - texte.length / 2) / texte.length;
    if (/[,;:!?.]$/.test(avant) || texte[index + 1] === "(") cout -= 0.2;
    else if (MOTS_LIES.has(dernierMot)) cout += 0.2;
    if (cout < meilleur) [meilleur, coupe] = [cout, index];
  }
  if (coupe === null) return [texte];
  return [texte.slice(0, coupe), texte.slice(coupe + 1)].map(nettoyer).filter(Boolean);
}

/** FS7 : lignes d'une section → diapos françaises, chacune sa liste de lignes (une ou deux). Une phrase finie
 *  (« Amen, amen ! ») ne partage pas sa diapo avec la suivante, ni un morceau de ligne très longue avec une autre ligne. */
export function decouperFrancais(lignes: string[]): string[][] {
  // `longue` : la ligne très longue d'où vient le morceau.
  const phrases: { texte: string; finie: boolean; longue?: string }[] = [];
  const ajouter = (texte: string, finie: boolean, longue?: string) => {
    const morceaux = texte.length > LIGNE_TRES_LONGUE ? couperEnDeux(texte) : [texte];
    if (morceaux.length === 1) phrases.push({ texte, finie, longue });
    else morceaux.forEach((m, i) => ajouter(m, finie && i === morceaux.length - 1, longue ?? texte));
  };
  for (const brut of lignes.flatMap((l) => l.split(FIN_DE_PHRASE))) {
    const texte = nettoyer(brut);
    if (texte) ajouter(texte, /[.!?…][\s»”]*$/.test(brut));
  }

  const diapos: string[][] = [];
  for (let i = 0; i < phrases.length; i++) {
    const { texte, finie, longue } = phrases[i];
    const suite = phrases[i + 1];
    if (texte.length > LIGNE_LONGUE) {
      diapos.push(couperEnDeux(texte));
    } else if (!finie && suite && suite.longue === longue && suite.texte.length <= LIGNE_LONGUE) {
      diapos.push([texte, suite.texte]);
      i++;
    } else {
      diapos.push([texte]);
    }
  }
  return diapos;
}

/** Mots chinois qui introduisent la suite : ils ne finissent pas une diapo. */
const MOTS_LIES_ZH = /[在和与就却将把被使让从向因给]$/;
/** Particules qui dépendent du mot précédent : elles ne commencent pas une diapo. */
const PARTICULES_ZH = /^[了着的得中里]/;

const nbHanzi = (texte: string) => (texte.match(HANZI_G) ?? []).length;
/** Largeur en caractères chinois : une lettre latine ou une espace en vaut un demi. */
const largeurZh = (texte: string) => (texte.length + nbHanzi(texte)) / 2;

/** Phrase chinoise plus large que l'écran, sans ponctuation : coupée entre deux mots, au plus près du milieu. */
function couperPhraseLongue(texte: string): string[] {
  if (largeurZh(texte) <= LIGNE_ZH) return [texte];
  const milieu = texte.length / 2;
  let coupe = Math.round(milieu);
  if (typeof Intl.Segmenter === "function") {
    const debuts = [...new Intl.Segmenter("zh", { granularity: "word" }).segment(texte)]
      .map((m) => m.index)
      .filter((p) => p > 0 && !MOTS_LIES_ZH.test(texte.slice(0, p)) && !PARTICULES_ZH.test(texte.slice(p)));
    coupe = debuts.reduce((m, p) => (Math.abs(p - milieu) < Math.abs(m - milieu) ? p : m), debuts[0] ?? coupe);
  }
  return [texte.slice(0, coupe), texte.slice(coupe)].flatMap((m) => couperPhraseLongue(m.trim()));
}

/** FS8 : une diapo par demi-phrase, les plus courtes réunies ; le pinyin de la ligne (syllabes séparées par des
 *  espaces) est réparti selon le nombre de caractères chinois de chaque morceau, le dernier prenant le reste. */
export function decouperChinois(
  lignes: { texte: string; pinyin: string | null }[],
): { caracteres: string; pinyin: string }[] {
  const diapos: { caracteres: string; pinyin: string }[] = [];
  for (const { texte, pinyin } of lignes) {
    // `lie` : la demi-phrase suit la précédente après une virgule, elle peut donc partager sa diapo.
    const morceaux: { texte: string; lie: boolean }[] = [];
    let lie = false;
    for (const [, phrase, ponctuation, fermant] of texte.replace(REPRISE, " ").matchAll(/([^，、；：。！？]+)([，、；：。！？]*)([”’」』》）]*)/g)) {
      const corps = phrase + fermant;
      if (!corps.trim()) continue;
      couperPhraseLongue(corps.trim()).forEach((m, i) => morceaux.push({ texte: m, lie: lie && i === 0 }));
      lie = /^[，、]+$/.test(ponctuation) || !nbHanzi(corps);
    }

    const groupes: string[][] = [];
    for (const m of morceaux) {
      const groupe = groupes[groupes.length - 1];
      if (m.lie && groupe.every((t) => nbHanzi(t) <= DEMI_PHRASE_COURTE) && largeurZh(groupe.join("") + m.texte) <= DIAPO_ZH) {
        groupe.push(m.texte);
      } else groupes.push([m.texte]);
    }

    let reste = (pinyin ?? "").split(/\s+/).filter(Boolean);
    let aPlacer = morceaux.length;
    for (const groupe of groupes) {
      const syllabes = groupe.map((t) => {
        const n = --aPlacer === 0 ? reste.length : nbHanzi(t);
        const part = reste.slice(0, n).join(" ");
        reste = reste.slice(n);
        return part;
      });
      diapos.push({ caracteres: groupe.join(" "), pinyin: syllabes.filter(Boolean).join("  ") });
    }
  }
  return diapos;
}

/** Une ligne est « chinoise » si elle contient un caractère chinois. */
export function estLigneChinoise(texte: string): boolean {
  return HANZI.test(texte);
}

// ───────────────────────── Groupes (FS5) ─────────────────────────

const COULEURS: Record<string, string> = {
  "Couplet 1": "#39CCCC",
  "Couplet 2": "#0074D9",
  "Couplet 3": "#001f3f",
  "Couplet 4": "#7FDBFF",
  "Refrain 1": "#2ECC40",
  "Refrain 2": "#01FF70",
  "Refrain 3": "#3D9970",
  Pont: "#FFFFFF",
  "Pont 2": "#d1d1d1",
  Dp: "#FF4136",
  Final: "#FFDC00",
  Tag: "#563f3e",
};
/** Groupes globaux du FreeShow de la régie, constants dans ses 12 projets : la diapo suit alors le nom, la couleur
 *  et le raccourci réglés chez elle. Ailleurs, un id inconnu est ignoré et nos nom et couleur restent. */
const GROUPES_GLOBAUX: Record<string, string> = {
  "Couplet 1": "verse",
  "Couplet 2": "52d1c2a2225",
  "Couplet 3": "c2a222573fb",
  "Couplet 4": "d329dfe879e",
  "Refrain 1": "chorus",
  "Refrain 2": "f43ee44bf72",
  "Refrain 3": "e44bf7220f0",
  "Pré-refrain": "pre_chorus",
  Pont: "bridge",
  "Pont 2": "c17232ae333",
  Dp: "fc59f43ee44",
  Final: "79a028a0f9c",
  Tag: "tag",
};
const GRIS = "#AAAAAA";

/** Nom, couleur et groupe global FreeShow d'une section, d'après son type et son numéro (pas son libellé). */
export function nomDeGroupe(section: ChordProSection): { nom: string; couleur: string; globalGroup?: string } {
  const n = parseInt(section.number ?? "", 10) || 1;
  let nom: string;
  if (isDp(section)) nom = "Dp";
  else if (section.type === "verse") nom = `Couplet ${n}`;
  else if (section.type === "chorus") nom = `Refrain ${n}`;
  else if (section.type === "bridge") nom = n === 1 ? "Pont" : `Pont ${n}`;
  else if (section.type === "prechorus") nom = "Pré-refrain";
  else if (section.type === "postchorus") nom = "Post-refrain";
  else if (section.type === "outro") nom = "Final";
  else if (section.type === "intro") nom = "Intro";
  else if (/\btag\b/i.test(section.name)) nom = "Tag";
  else nom = "Autre";
  const couleur = COULEURS[nom] ?? GRIS;
  const globalGroup = GROUPES_GLOBAUX[nom];
  return globalGroup ? { nom, couleur, globalGroup } : { nom, couleur };
}

// ───────────────────────── Types FreeShow ─────────────────────────

export type FreeShowTexte = { value: string; style: string };
export type FreeShowLigne = { align: string; text: FreeShowTexte[] };
export type FreeShowItem = {
  type: "text";
  lines: FreeShowLigne[];
  style: string;
  align: string;
  auto?: true;
  textFit?: "shrinkToFit";
  autoFontSize?: number;
};
export type FreeShowSlide = {
  group: string | null;
  color: string | null;
  settings: Record<string, never>;
  notes: string;
  items: FreeShowItem[];
  globalGroup?: string;
  children?: string[];
};
export type FreeShowLayoutEntree = { id: string; children?: Record<string, Record<string, never>> };
export type FreeShowShow = {
  name: string;
  private: false;
  category: "presentation";
  settings: { activeLayout: string; template: null; customFonts: string[] };
  timestamps: { created: number; modified: number; used: null };
  quickAccess: Record<string, never>;
  meta: Record<string, never>;
  slides: Record<string, FreeShowSlide>;
  layouts: Record<string, { name: string; notes: string; slides: FreeShowLayoutEntree[] }>;
  media: Record<string, never>;
};
export type FreeShowProjet = {
  project: {
    name: string;
    created: number;
    modified: number;
    used: number;
    parent: string;
    shows: { id: string; index: number }[];
    id: string;
  };
  parentFolder: string;
  shows: Record<string, FreeShowShow>;
  categories: { presentation: { name: string; icon: string } };
  files: string[];
};

// ───────────────────────── Styles (FS6) ─────────────────────────

const ZONE_PAROLES = "top:88px;left:50px;height:904px;width:1820px;";
/** Rencontres à deux langues : la zone des paroles laisse, dessous, une zone vide où la régie écrit la traduction.
 *  Positions et polices relevées chez elle ; chant français → chinois sans pinyin, chant chinois → français. */
const CHANTS_FR_TRADUITS = new Set(["Intergroupe", "Noël"]);
const CHANTS_ZH_TRADUITS = new Set(["Interfranco", "Intergroupe"]);
const ZONE_FR_TRADUITE = "top:183.6px;left:50px;height:452.5px;width:1820px;";
const ZONE_TRADUCTION_ZH = "top:636.1px;left:50px;height:258.9px;width:1820px;";
const ZONE_ZH_TRADUITE = "top:194.4px;left:50px;height:452.5px;width:1820px;";
const ZONE_TRADUCTION_FR = "top:702px;left:50px;height:192.68px;width:1820px;";
const ZONE_TITRE = "padding: 0px 0px 0px 0px;left: 240px;top: 352.005px;width: 1440px;height: 376.005px;";
const STYLE = "text-shadow: 0 0 0 rgb(0 0 0 / 0);font-weight: bold;text-transform: uppercase;color: #FFFFFF;";
const STYLE_FR = `${STYLE}font-size: 100px;font-family: 'Century Gothic';`;
const STYLE_ZH = `${STYLE}font-size: 150px;font-family: 'KaiTi';`;
const STYLE_TRADUCTION_ZH = `${STYLE}font-size: 120px;font-family: 'KaiTi';`;
const STYLE_TRADUCTION_FR = `${STYLE}font-size: 70px;font-family: 'Corbel';`;
const STYLE_PINYIN = `${STYLE}font-size: 80px;font-family: 'Corbel';`;

// Dès que `textFit` est là, FreeShow donne UNE taille à toute la zone (`autoFontSize` si le fichier la porte, sinon
// calculée) : caractères et pinyin sortiraient à la même taille. Une diapo chinoise n'en a donc pas, comme chez la régie.
const AJUSTEMENT_FR = { auto: true, textFit: "shrinkToFit", autoFontSize: 100 } as const;
/** Titre : de longueur libre, FreeShow calcule sa taille à l'ouverture. */
const AJUSTEMENT_TITRE = { auto: true, textFit: "shrinkToFit" } as const;

function item(zone: string, lignes: { texte: string; style: string }[], ajustement: Partial<FreeShowItem> = {}): FreeShowItem {
  return {
    type: "text",
    lines: lignes.map((l) => ({ align: "text-align: center;", text: [{ value: l.texte, style: l.style }] })),
    style: zone,
    align: "align-items:center;",
    ...ajustement,
  };
}

// ───────────────────────── Fabrication ─────────────────────────

type Service = Pick<FSSetlist, "date" | "category">;

/** Rencontres dont le nom s'écrit devant la date, pour les distinguer du culte. */
const NOMMEES = new Set(["Interfranco", "Intergroupe", "Noël", "Pâques"]);

/** Nom de projet FreeShow : « 01/11/26 » pour un culte, « Interfranco 25/10/26 » pour une rencontre. */
export function nomProjetFreeShow({ date, category }: Service): string {
  const [a, m, j] = date.split("-");
  return `${NOMMEES.has(category) ? `${category} ` : ""}${j}/${m}/${a.slice(-2)}`;
}

/** Nom du fichier : « 011126.project », « Interfranco 251026.project ». */
export function nomFichierFreeShow(setlist: Service): string {
  return `${nomProjetFreeShow(setlist).replace(/\//g, "")}.project`;
}

/** Identifiant à la FreeShow : 11 caractères hexadécimaux. */
function idAleatoire(): string {
  let id = "";
  while (id.length < 11) id += Math.floor(Math.random() * 16).toString(16);
  return id;
}

/** Diapos de paroles d'une section, chacune la liste de ses zones ; vide si elle n'a aucune parole. */
function diaposDeSection(section: ChordProSection, category: string): FreeShowItem[][] {
  const lignes = section.lines
    .map((l) => ({ texte: paroleDeLigne(l), pinyin: l.pinyin?.trim() || null }))
    .filter((l) => l.texte);
  if (lignes.some((l) => estLigneChinoise(l.texte))) {
    const traduite = CHANTS_ZH_TRADUITS.has(category);
    return decouperChinois(lignes).map((d) => [
      item(traduite ? ZONE_ZH_TRADUITE : ZONE_PAROLES, [
        { texte: d.caracteres, style: STYLE_ZH },
        ...(d.pinyin ? [{ texte: d.pinyin, style: STYLE_PINYIN }] : []),
      ]),
      ...(traduite ? [item(ZONE_TRADUCTION_FR, [{ texte: "", style: STYLE_TRADUCTION_FR }])] : []),
    ]);
  }
  const traduite = CHANTS_FR_TRADUITS.has(category);
  return decouperFrancais(lignes.map((l) => l.texte)).map((d) => [
    item(traduite ? ZONE_FR_TRADUITE : ZONE_PAROLES, d.map((texte) => ({ texte, style: STYLE_FR })), AJUSTEMENT_FR),
    ...(traduite ? [item(ZONE_TRADUCTION_ZH, [{ texte: "", style: STYLE_TRADUCTION_ZH }])] : []),
  ]);
}

/** Ce qui fait qu'une section est la reprise d'une autre : même nom de groupe, mêmes paroles. Pas l'`uid` (différent à
 *  chaque occurrence) ni l'`id` (différent si le `.cho` réécrit la section). */
const cleDeSection = (section: ChordProSection) => `${nomDeGroupe(section).nom}|${section.lines.map(paroleDeLigne).join("\n")}`;

/** Sections que leur marque « (x2) » fait rejouer ; la régie joue un Tag marqué une seule fois. */
const REJOUEES = new Set(["verse", "chorus", "prechorus", "bridge", "outro"]);

/** Une section marquée « (x2) » se joue deux fois, comme chez la régie, sauf si l'ordre joué la répète déjà de suite. */
function avecReprises(sections: ChordProSection[]): ChordProSection[] {
  const cles = sections.map(cleDeSection);
  return sections.flatMap((s, i) => {
    const fois = !REJOUEES.has(s.type) ? 1 : Number(s.name.match(/[(（][x×]\s?(\d)/i)?.[1] ?? 1);
    return cles[i] === cles[i - 1] || cles[i] === cles[i + 1] ? [s] : Array<ChordProSection>(fois).fill(s);
  });
}

export function fabriquerProjetFreeShow(
  setlist: Pick<FSSetlist, "date" | "category" | "items">,
  contents: Record<string, SongContent>,
  options: { maintenant?: number; nouvelId?: () => string } = {},
): FreeShowProjet {
  const maintenant = options.maintenant ?? Date.now();
  const nouvelId = options.nouvelId ?? idAleatoire;

  const fabriquerShow = (it: FSSetlist["items"][number]): FreeShowShow => {
    const titres =
      it.type === "fusion" && it.fusionSongs
        ? it.fusionSongs.map((f) => itemAst(f, contents[f.songSlug])?.metadata.title)
        : [itemAst(it, contents[it.songSlug])?.metadata.title];
    const titre = titres.filter(Boolean).join(" / ") || it.songSlug;

    const slides: Record<string, FreeShowSlide> = {};
    const entrees: FreeShowLayoutEntree[] = [];

    const idTitre = nouvelId();
    slides[idTitre] = {
      group: ".",
      color: "",
      settings: {},
      notes: "",
      items: [item(ZONE_TITRE, [{ texte: titre, style: estLigneChinoise(titre) ? STYLE_ZH : STYLE_FR }], AJUSTEMENT_TITRE)],
    };
    entrees.push({ id: idTitre });

    // Une reprise rejoue le même groupe.
    const vus = new Map<string, FreeShowLayoutEntree>();
    for (const section of avecReprises(playedSections(it, contents))) {
      const diapos = diaposDeSection(section, setlist.category);
      if (!diapos.length) continue;
      const { nom, couleur, globalGroup } = nomDeGroupe(section);
      const cle = cleDeSection(section);
      const deja = vus.get(cle);
      if (deja) {
        entrees.push({ id: deja.id, children: deja.children });
        continue;
      }
      const idTete = nouvelId();
      const filles = diapos.slice(1).map((d) => {
        const id = nouvelId();
        slides[id] = { group: null, color: "", settings: {}, notes: "", items: d };
        return id;
      });
      slides[idTete] = {
        group: nom,
        color: couleur,
        settings: {},
        notes: "",
        items: diapos[0],
        ...(globalGroup ? { globalGroup } : {}),
        children: filles,
      };
      const entree: FreeShowLayoutEntree = { id: idTete, children: Object.fromEntries(filles.map((f) => [f, {}])) };
      vus.set(cle, entree);
      entrees.push({ id: entree.id, children: entree.children });
    }

    const idFin = nouvelId();
    slides[idFin] = { group: "Rien", color: null, settings: {}, notes: "", items: [] };
    entrees.push({ id: idFin });

    const idLayout = nouvelId();
    return {
      name: titre,
      private: false,
      category: "presentation",
      settings: { activeLayout: idLayout, template: null, customFonts: [] },
      timestamps: { created: maintenant, modified: maintenant, used: null },
      quickAccess: {},
      meta: {},
      slides,
      layouts: { [idLayout]: { name: "Par défaut", notes: "", slides: entrees } },
      media: {},
    };
  };

  const shows: Record<string, FreeShowShow> = {};
  const liste: { id: string; index: number }[] = [];
  [...setlist.items]
    .filter(estUnChant)
    .sort((a, b) => a.position - b.position)
    .forEach((it, index) => {
      const id = nouvelId();
      shows[id] = fabriquerShow(it);
      liste.push({ id, index });
    });

  return {
    project: {
      name: nomProjetFreeShow(setlist),
      created: maintenant,
      modified: maintenant,
      used: maintenant,
      parent: "/",
      shows: liste,
      id: nouvelId(),
    },
    parentFolder: "",
    shows,
    categories: { presentation: { name: "Chants", icon: "cross" } },
    files: [],
  };
}

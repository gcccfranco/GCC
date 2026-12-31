import type { ChordProAST } from "@/types/chordPro";
import { isCJK } from "@/lib/cjk";

/** Recherche dans les paroles (audit du 30/12, n° 177 ; docs/spec-recherche-paroles.md). Sans accents, majuscules, espaces ni
 *  ponctuation, pour que « jaime » trouve « J'aime » ; le résultat doit commencer au début d'un mot. */

/** Un morceau des paroles autour de ce qui a été trouvé. */
export type ExtraitParoles = { avant: string; trouve: string; apres: string };

/** Les paroles d'un chant, une fois pliées : `places[i]` est la place, dans `texte`, du i-ème signe de `plie`. */
type ParolesPliees = { slug: string; texte: string; plie: string; places: number[] };

/** 祢 et 祂, pour Dieu, se tapent souvent 你 et 他. */
const VARIANTES: Record<string, string> = { "œ": "oe", "æ": "ae", "祢": "你", "袮": "你", "祂": "他" };
const LETTRE = /[\p{L}\p{N}]/u;

function plierSigne(signe: string): string {
  const s = signe.toLowerCase();
  const base = VARIANTES[s] ?? s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return LETTRE.test(base) ? base : "";
}

function plierAvecPlaces(texte: string): { plie: string; places: number[] } {
  let plie = "";
  const places: number[] = [];
  for (let i = 0; i < texte.length; i++) {
    const p = plierSigne(texte[i]);
    plie += p;
    for (let k = 0; k < p.length; k++) places.push(i);
  }
  return { plie, places };
}

/** Les lignes chantées d'un chant ; une section répétée à l'identique (un refrain) n'y est qu'une fois. */
export function parolesDuChant(ast: ChordProAST): string {
  const sections = ast.sections.map((s) => s.lines.map((l) => l.tokens.map((t) => (t.type === "lyric" ? t.value : "")).join("").replace(/\s+/g, " ").trim()).filter(Boolean).join("\n"));
  return [...new Set(sections.filter(Boolean))].join("\n");
}

export function plierIndex(paroles: Record<string, string>): ParolesPliees[] {
  return Object.entries(paroles).map(([slug, brut]) => {
    const texte = brut.normalize("NFC");
    return { slug, texte, ...plierAvecPlaces(texte) };
  });
}

/** La requête pliée si elle est assez longue pour chercher dans les paroles (quatre lettres, deux caractères chinois), sinon "". */
export function requeteParoles(requete: string): string {
  const { plie } = plierAvecPlaces(requete.normalize("NFC"));
  return plie.length >= ([...plie].some(isCJK) ? 2 : 4) ? plie : "";
}

const AVANT = 18;
const APRES = 60;
const enLigne = (s: string) => s.replace(/\n/g, " / ");

/** Les chants dont les paroles contiennent la requête (déjà pliée), avec l'extrait à montrer. */
export function chercherParoles(index: ParolesPliees[], plie: string): Map<string, ExtraitParoles> {
  const trouves = new Map<string, ExtraitParoles>();
  for (const { slug, texte, plie: p, places } of index) {
    for (let i = p.indexOf(plie); i >= 0; i = p.indexOf(plie, i + 1)) {
      const debut = places[i];
      const dansUnMot = debut > 0 && !isCJK(texte[debut]) && !isCJK(texte[debut - 1]) && LETTRE.test(texte[debut - 1]);
      if (dansUnMot) continue;
      const fin = places[i + plie.length - 1] + 1;
      // L'extrait commence à un mot entier de la même ligne.
      const ligne = texte.lastIndexOf("\n", debut - 1) + 1;
      let depuis = ligne;
      if (debut - ligne > AVANT) {
        depuis = debut - AVANT;
        const espace = texte.indexOf(" ", depuis);
        if (espace >= 0 && espace < debut) depuis = espace + 1;
      }
      trouves.set(slug, {
        avant: (depuis > ligne ? "…" : "") + texte.slice(depuis, debut),
        trouve: enLigne(texte.slice(debut, fin)),
        apres: enLigne(texte.slice(fin, fin + APRES)),
      });
      break;
    }
  }
  return trouves;
}

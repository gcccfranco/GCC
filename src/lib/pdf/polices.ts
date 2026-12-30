import { Font } from "@react-pdf/renderer";
import { CARACTERES_PDF } from "./caracteres";

// Polices des PDF de chants et de setlists, enregistrées une fois ici (react-pdf ne les télécharge qu'au rendu, et
// seulement celles du document).
//
// Les deux polices chinoises entières pèsent 22 Mo. Leurs versions réduites (scripts/build-fonts.py, environ 1 Mo)
// portent tous les caractères des chants et de l'interface ; un texte libre qui en demande un autre (un nom rare, une
// note) fait revenir à la police entière. Mêmes dessins, même mise en page.

const REDUITES: Record<string, { fontWeight: number; reduite: string; entiere: string }> = {
  SourceHanSansCN: { fontWeight: 300, reduite: "/fonts/SourceHanSansCN-Light-pdf.ttf", entiere: "/fonts/SourceHanSansCN-Light.ttf" },
  KaiTi: { fontWeight: 400, reduite: "/fonts/KaiTi-pdf.ttf", entiere: "/fonts/KaiTi.ttf" },
  // La même Source Han Sans, sous le nom du modèle de l'export du planning (PlanningModelePDF).
  HanSansModele: { fontWeight: 400, reduite: "/fonts/SourceHanSansCN-Light-pdf.ttf", entiere: "/fonts/SourceHanSansCN-Light.ttf" },
};

Font.register({
  family: "SpaceGrotesk",
  fonts: [
    { src: "/fonts/SpaceGrotesk-Light.ttf", fontWeight: 300 },
    { src: "/fonts/SpaceGrotesk-Bold.ttf", fontWeight: 700 },
  ],
});
Font.register({
  family: "Inter",
  fonts: [
    { src: "/fonts/Inter-Regular.ttf", fontWeight: 400 },
    // Les notes d'un chant sont en italique : sans cette face, le PDF liste d'une setlist annotée échouait (« Could not
    // resolve font for Inter, … italic »). Pas d'Inter italique dans public/fonts : la droite en tient lieu.
    { src: "/fonts/Inter-Regular.ttf", fontWeight: 400, fontStyle: "italic" },
  ],
});
Font.register({
  family: "LiberationSans",
  fonts: [
    { src: "/fonts/LiberationSans-Regular.ttf", fontWeight: 400 },
    { src: "/fonts/LiberationSans-Bold.ttf", fontWeight: 700 },
  ],
});
Font.register({
  family: "DejaVuSans",
  fonts: [
    { src: "/fonts/DejaVuSans.ttf", fontWeight: 400 },
    { src: "/fonts/DejaVuSans-Oblique.ttf", fontWeight: 400, fontStyle: "italic" },
  ],
});
for (const [family, p] of Object.entries(REDUITES)) Font.register({ family, fonts: [{ src: p.reduite, fontWeight: p.fontWeight }] });

/** Idéogrammes, ponctuation et signes pleine chasse. */
const CHINOIS = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]|[\ud840-\ud8bf][\udc00-\udfff]/;
const CHINOIS_TOUS = new RegExp(CHINOIS.source, "g");

/** La police d'un texte libre : SpaceGrotesk et Inter n'ont aucun caractère chinois, il en sortait des signes superposés. */
export const policeDe = (texte: string, latine = "SpaceGrotesk"): string => (CHINOIS.test(texte) ? "SourceHanSansCN" : latine);

const portes = new Set(CARACTERES_PDF);
/** Tous les caractères chinois de ce texte sont-ils dans les polices réduites ? */
export const policesReduitesSuffisent = (texte: string): boolean => (texte.match(CHINOIS_TOUS) ?? []).every((c) => portes.has(c));

type Source = { src: string; data: unknown; loadResultPromise: Promise<void> | null };

/** À appeler avant chaque rendu, avec tout ce que le document peut écrire. Choisit les polices chinoises, et fait
 *  redemander celles dont le téléchargement avait échoué : react-pdf garde sinon l'échec jusqu'au rechargement. */
export function preparerPolices(contenu: unknown): void {
  const familles = Font.getRegisteredFonts() as unknown as Record<string, { sources: Source[] }>;
  if (!policesReduitesSuffisent(JSON.stringify(contenu) ?? "")) {
    for (const [family, p] of Object.entries(REDUITES)) {
      if (familles[family].sources[0].src === p.entiere) continue;
      delete familles[family];
      Font.register({ family, fonts: [{ src: p.entiere, fontWeight: p.fontWeight }] });
    }
  }
  for (const { sources } of Object.values(familles)) for (const s of sources) if (!s.data) s.loadResultPromise = null;
}

"use client";

// JV-5b (docs/spec-jianpu-deux-volets.md, point 2, « Reprise du 13/11 ») : dans le mode louange, le nom d'une section ouvre
// le volet Harmonie du chant (porte 2, `HarmonieDuChant`) au bloc de ce passage, posé par-dessus la page : une fenêtre
// comme le menu Setlist, accrochée au nom touché, dès 768 px (Timothée, 13/11/2026 ; elle remplace la colonne de
// 1 024 px, qui coupait la partition), feuille à mi-hauteur en dessous. La page n'est ni rétrécie ni recomptée, le toucher ne la tourne pas.
// Réglage « Idées d'harmonie » : un seul pour les pages et le lecteur, allumé par défaut (reglageIdees.ts) ; il remplace le point et la bande d'H8.

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { ChordProSection } from "@/types/chordPro";
import type { JianpuSheetBlock, SectionBlock, SongHeaderBlock } from "@/lib/performance/blocks";
import type { SongContent } from "@/lib/api/songs";
import { ChantDesAccords, type IciDuChant } from "@/components/accords/AccordsProvider";
import { HarmonieDuChant } from "@/components/harmonie/HarmonieDuChant";
import { useAccesHarmonie, useInstrument } from "@/lib/harmonie/useHarmonie";
import type { Endroit } from "@/lib/harmonie/motifs";
import { getTransposedKey } from "@/lib/transpose";
import { transposerVers } from "@/lib/transposeAST";
import { compter } from "@/lib/usage";

export { ecrireReglageIdees, lireReglageIdees } from "@/lib/harmonie/reglageIdees";

/** « Toucher un accord pour voir comment le jouer » : un réglage à part, allumé par défaut, par compte (Timothée, 17/12/2026 ; jusque-là
 *  il fallait allumer « Idées d'harmonie », qui ne commande plus que les idées : noms de section et « Ici »). */
const cleAccords = (uid: string | null) => (uid ? `perf-accords-toucher-${uid}` : "perf-accords-toucher");
export const lireAccordsToucher = (uid: string | null) => { try { return localStorage.getItem(cleAccords(uid)) !== "0"; } catch { return true; } };
export const ecrireAccordsToucher = (uid: string | null, v: boolean) => { try { localStorage.setItem(cleAccords(uid), v ? "1" : "0"); } catch { /* stockage refusé : réglage pour la séance seulement */ } };

export type VoletOuvert = { slug: string; titre: string; sections: ChordProSection[]; tonalite: string; tonaliteOrigine: string; uid: string; cle: number; ancre: HTMLElement | null; /** « Ici » : l'idée nommée, dépliée au besoin (BC-7a, comme sur l'ancienne page du site). */ idee?: string;
  /** Le chant qui suit dans la setlist : la carte « Vers le chant suivant » (BC-7, Timothée 19/12/2026). */ suivant?: { titre: string; tonalite: string };
  /** BC-8 : la position du chant dans la setlist (« Essayer dans Ma version ») ; absente pour un chant lu sur son scan 简谱, dont le texte n'est pas montré. */ position?: number };
/** BC-8 : une idée à poser dans ma partition : un changement par endroit de la section, accords dits dans `tonalite`. */
export type IdeeEssayee = { slug: string; position: number; tonalite: string; changements: { endroit: Endroit; apres: string[] }[] };

/** Le nom ou l'étiquette de section touché en dernier (pointerdown) : la fenêtre s'y accroche. Au clavier, le focus. */
const NOMS = "[data-section-nom-bouton], [data-jianpu-etiquette]";
let dernierTouche: HTMLElement | null = null;
const ancreDuToucher = () => {
  const el = (dernierTouche?.isConnected ? dernierTouche : null) ?? (document.activeElement?.closest?.(NOMS) as HTMLElement | null) ?? null;
  dernierTouche = null;
  return el;
};

/** Dès 768 px (md, comme `MenuLouange`) : la fenêtre ; en dessous, la feuille du bas. */
const MD = "(min-width: 768px)";
const suivreMd = (f: () => void) => { const mq = window.matchMedia(MD); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f); };
const useAuMoinsMd = () => useSyncExternalStore(suivreMd, () => window.matchMedia(MD).matches, () => true);

/** Le chant et la tonalité d'un bloc (une section en 升调 a la sienne ; formes affichées, capo déduit). */
const groupe = (b: SectionBlock) => `${b.songSlug}|${getTransposedKey(b.keyChange ?? b.songKey, -(b.capo ?? 0))}`;

/** Le groupe d'une page de scan 简谱 (JV-5c) : son chant et la tonalité de ses formes. */
export const groupeScan = (b: JianpuSheetBlock) => `${b.songSlug}|${getTransposedKey(b.songKey, -(b.capo ?? 0))}`;

/** Un `ici` par chant et par tonalité : ses sections affichées et l'ouverture du volet. Vide tant que `actif` est faux.
 *  Un chant lu sur son scan (JV-5c) n'a pas de blocs de section : son `ici` prend les sections du chant. */
export function useIcisDuLouange(blocks: { kind: string }[], contents: Record<string, SongContent>, actif: boolean, ouvrir: (v: VoletOuvert) => void) {
  return useMemo(() => {
    const m = new Map<string, IciDuChant>();
    if (!actif) return m;
    // Le chant qui suit chaque chant de la setlist, comme le panneau Harmonie de l'ancienne page du site : les fusions
    // (en-tête sans slug) sont sautées, et une fusion n'a pas de suivant. `capo` : la tonalité du suivant est dite dans
    // les formes jouées, comme celle du volet (la transition garde son intervalle).
    const entetes = (blocks as SongHeaderBlock[]).filter((b) => b.kind === "song-header" && !!b.songSlug);
    const suivantDe = (slug: string, capo = 0) => {
      const i = entetes.findIndex((h) => h.songSlug === slug);
      const n = i >= 0 ? entetes[i + 1] : undefined;
      return n ? { titre: n.title, tonalite: getTransposedKey(n.songKey, -capo) } : undefined;
    };
    let entete: SongHeaderBlock | undefined;
    // BC-8 : « Essayer » écrit dans le texte du chant d'un en-tête. Un groupe qui réunit les blocs de deux en-têtes (chant joué
    // deux fois dans la même tonalité, chant repris dans une fusion) ou un scan n'a pas de position : deux textes possibles.
    const origines = new Map<string, { entete?: SongHeaderBlock; position?: number }>();
    for (const b of blocks as (SectionBlock | SongHeaderBlock)[]) {
      if (b.kind === "song-header") { entete = b; continue; }
      if (b.kind !== "section" || !b.songSlug) continue;
      const k = groupe(b);
      let ici = m.get(k);
      if (!ici) {
        const slug = b.songSlug;
        const tonalite = getTransposedKey(b.keyChange ?? b.songKey, -(b.capo ?? 0));
        const sections: ChordProSection[] = [];
        const tonaliteOrigine = contents[slug]?.ast.metadata.key ?? tonalite;
        const origine = { entete, position: entete?.songSlug === slug ? entete.position : undefined };
        origines.set(k, origine);
        ici = {
          sections,
          tonalite,
          tonaliteOrigine,
          // eslint-disable-next-line react-hooks/purity -- `Date.now()` part au toucher (ouverture de la feuille), pas pendant le rendu
          ouvrir: (uid, idee) => { compter("cmd.louange.harmonie"); ouvrir({ slug, titre: b.songTitle, sections, tonalite, tonaliteOrigine, uid, idee, cle: Date.now(), ancre: ancreDuToucher(), suivant: suivantDe(slug, b.capo), position: origine.position }); },
        };
        m.set(k, ici);
      } else if (origines.get(k)!.entete !== entete) origines.get(k)!.position = undefined;
      if (!ici.sections.some((s) => s.uid === b.section.uid)) ici.sections.push(b.section);
    }
    for (const b of blocks as JianpuSheetBlock[]) {
      if (b.kind !== "jianpu-sheet" || !b.songSlug || !contents[b.songSlug]) continue;
      const k = groupeScan(b);
      if (m.has(k)) { const o = origines.get(k); if (o) o.position = undefined; continue; }
      const slug = b.songSlug;
      const tonalite = getTransposedKey(b.songKey, -(b.capo ?? 0));
      // Le scan n'a pas de blocs de sections : celles du texte, dites dans la tonalité jouée comme le sont les blocs (BC-8, vu au
      // simulateur : dans une autre tonalité que celle du chant, la grille restait dans celle d'origine et se chiffrait mal).
      const sections = transposerVers(contents[slug].ast, tonalite).sections;
      const tonaliteOrigine = contents[slug].ast.metadata.key ?? tonalite;
      m.set(k, {
        sections,
        tonalite,
        tonaliteOrigine,
        ouvrir: (uid, idee) => { compter("cmd.louange.harmonie"); ouvrir({ slug, titre: b.songTitle, sections, tonalite, tonaliteOrigine, uid, idee, cle: Date.now(), ancre: ancreDuToucher(), suivant: suivantDe(slug, b.capo) }); },
      });
    }
    return m;
  }, [actif, blocks, contents, ouvrir]);
}

const Icis = createContext<Map<string, IciDuChant>>(new Map());
export const FournisseurIcis = Icis.Provider;
// Les accords des paroles sont déjà en positions (capo déduit, comme `groupe`) ; ceux du scan reçoivent le capo de `JianpuSheet`.
/** Réglage « Idées d'harmonie » allumé : seulement alors les noms et étiquettes de section sont touchables, et le panneau d'un accord offre « Ici ». */
const NomsOn = createContext(false);
export const FournisseurNoms = NomsOn.Provider;

/** AL-2 : l'accord touché est la dernière ancre (la fenêtre s'y accroche) ; son appui n'est pas arrêté (appui long → Crayon). */
const noterAccord = (e: { target: EventTarget }) => {
  const accord = (e.target as HTMLElement).closest?.<HTMLElement>("[data-accord-touchable]");
  if (accord) dernierTouche = accord;
};
/** Rend le nom de la section touchable (`NomSection`, SongView) ; le toucher ne remonte pas jusqu'à la page qui tourne.
 *  `contents` : aucune boîte ajoutée, la mesure des pages ne change pas. Les accords restent inertes (fournisseur inactif). */
export function NomsTouchables({ block, children }: { block: SectionBlock; children: ReactNode }) {
  const ici = useContext(Icis).get(groupe(block));
  const noms = useContext(NomsOn);
  if (!block.songSlug) return <>{children}</>;
  const arret = (e: { target: EventTarget; stopPropagation: () => void }) => {
    const nom = (e.target as HTMLElement).closest?.<HTMLElement>("[data-section-nom-bouton]");
    if (nom) { dernierTouche = nom; e.stopPropagation(); }
  };
  return (
    <ChantDesAccords chant={{ slug: block.songSlug, titre: block.songTitle }} tonalite={getTransposedKey(block.keyChange ?? block.songKey, -(block.capo ?? 0))} ici={ici} sansNoms={!noms}>
      <div className="contents" onPointerDown={(e) => { noterAccord(e); arret(e); }} onPointerUp={arret} onPointerCancel={arret}>{children}</div>
    </ChantDesAccords>
  );
}

/** Rend les étiquettes de section d'un scan touchables (JV-5c, `JianpuSheet`) ; le toucher ne tourne pas la page. */
export function ScanTouchable({ block, children }: { block: JianpuSheetBlock; children: ReactNode }) {
  const ici = useContext(Icis).get(groupeScan(block));
  const noms = useContext(NomsOn);
  if (!block.songSlug) return <>{children}</>;
  const arret = (e: { target: EventTarget; stopPropagation: () => void }) => {
    const etiquette = (e.target as HTMLElement).closest?.<HTMLElement>("[data-jianpu-etiquette]");
    if (etiquette) { dernierTouche = etiquette; e.stopPropagation(); }
  };
  return (
    <ChantDesAccords chant={{ slug: block.songSlug, titre: block.songTitle }} tonalite={block.songKey} ici={ici} sansNoms={!noms}>
      <div className="contents" onPointerDown={(e) => { noterAccord(e); arret(e); }} onPointerUp={arret} onPointerCancel={arret}>{children}</div>
    </ChantDesAccords>
  );
}

/** Le volet, par-dessus la page : fenêtre accrochée au nom touché (≥ 768 px), sinon feuille à mi-hauteur. */
export function VoletHarmonieLouange({ volet, onClose, onEssayer }: { volet: VoletOuvert | null; onClose: () => void; /** BC-8 : pose l'idée dans ma partition ; absent, pas de bouton. */ onEssayer?: (idee: IdeeEssayee) => void }) {
  const acces = useAccesHarmonie();
  const [instrument] = useInstrument(acces);
  const grand = useAuMoinsMd();
  const icis = useContext(Icis);
  // Cinq corrections, point 3 : au téléphone, la feuille à mi-hauteur couvrait une pastille (ou un nom) touchée dans la
  // moitié basse de l'écran ; là, la fenêtre accrochée la remplace et se pose au-dessus. Moitié haute : la feuille, dessous.
  // Lu une fois par ouverture (`cle`) : un rendu de la page, volet ouvert, ne fait pas basculer feuille et fenêtre.
  const ancre = volet?.ancre;
  const cleVolet = volet?.cle;
  const basse = useMemo(() => {
    if (!ancre?.isConnected || cleVolet === undefined) return false;
    return ancre.getBoundingClientRect().bottom + 8 > window.innerHeight / 2;
  }, [ancre, cleVolet]);
  const fenetre = grand || basse;
  // Fenêtre : Échap la ferme, et elle seule (marqué avant l'écouteur du mode louange, qui quitterait).
  // La feuille est un dialogue : Radix marque son Échap lui-même.
  const ouvert = !!volet;
  useEffect(() => {
    if (!ouvert || !fenetre) return;
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); onClose(); } };
    document.addEventListener("keydown", echap, true);
    return () => document.removeEventListener("keydown", echap, true);
  }, [ouvert, fenetre, onClose]);
  if (!volet) return null;
  // BC-8 (relecture) : les sections du moment (clé de `groupe`), pas celles de l'ouverture : une idée qui arrive après un
  // réseau lent change le texte volet ouvert, et la suivante se poserait sur les rangs d'avant.
  const sections = icis.get(`${volet.slug}|${volet.tonalite}`)?.sections ?? volet.sections;
  // Ni le toucher dans le volet ni celui de sa feuille ne tournent la page (React fait remonter ceux du portail ici) ;
  // le fond de la feuille garde le sien, Radix y lit le toucher extérieur qui la ferme.
  const arret = (e: { target: EventTarget; stopPropagation: () => void }) => { if (!(e.target as HTMLElement).closest?.("[data-vaul-overlay]")) e.stopPropagation(); };
  const volet2 = (
    <HarmonieDuChant
      key={volet.slug + volet.tonalite}
      open
      onClose={onClose}
      slug={volet.slug}
      titre={volet.titre}
      sections={sections}
      tonalite={volet.tonalite}
      tonaliteOrigine={volet.tonaliteOrigine}
      instrument={instrument}
      disposition={fenetre ? "fenetre" : "feuille"}
      ancre={volet.ancre}
      passage={{ uid: volet.uid, cle: volet.cle, idee: volet.idee, miHauteur: !fenetre }}
      suivant={volet.suivant}
      onEssayer={onEssayer && volet.position !== undefined ? (_s, changements) => onEssayer({ slug: volet.slug, position: volet.position!, tonalite: volet.tonalite, changements }) : undefined}
      louange
      sansFormes
    />
  );
  return (
    <div
      data-volet-harmonie-louange
      className="contents"
      onPointerDown={arret}
      onPointerUp={arret}
      onPointerCancel={arret}
    >
      {volet2}
    </div>
  );
}

import { Document } from "@react-pdf/renderer";
import { SongPDFPage, FusionPDFPage, TransitionPDFPage, JianpuPDFPage, CompactStrip, compactStripHeight, type FusionPDFSong, type PdfSectionStyle } from "@/components/pdf/SongPDF";
import { compactTransitions } from "@/lib/pdf/compact";
import { enAttente } from "@/lib/setlist/propositions";
import { ordreJoue } from "@/lib/chordpro/structure";
import { resolveSectionOccurrences } from "@/lib/setlist/sectionSteps";
import { cleJouee, type JianpuCadrage, type JianpuChordsManifest, type JianpuManifest } from "@/lib/jianpu/images";
import { sheetEnabled, type JianpuPref } from "@/lib/jianpu/preference";
import { transposerVers } from "@/lib/transposeAST";
import { semitonesTo } from "@/lib/transpose";
import { nuanceLabel } from "@/lib/setlist/nuances";
import { sectionName } from "@/components/pdf/song/lignes";
import type { FSSetlist } from "@/types/setList";
import type { ChordProAST } from "@/types/chordPro";
import { itemAst } from "@/lib/chordpro/itemContent";

interface SongContent {
  slug: string;
  ast: ChordProAST;
}

export function SetlistFullPDF({
  setlist,
  contents,
  showChords,
  jianpuSheets,
  jianpuChords,
  jianpuCadrage,
  jianpuImages,
  jianpuPref = "auto",
  sectionStyle = "classic",
  layout = "played",
  language = "fr",
  showPinyin = true,
}: {
  setlist: FSSetlist;
  contents: Record<string, SongContent>;
  showChords: boolean;
  /** Manifestes 简谱 — chargés avant l'appel : le rendu PDF n'exécute pas
   *  d'effets, ils ne peuvent donc pas venir d'un hook. */
  jianpuSheets?: JianpuManifest;
  jianpuChords?: JianpuChordsManifest;
  /** Recadrage des scans (`cadrage.json`) : les images de `jianpuImages` sont
   *  déjà coupées de ces rangées, le calque remonte d'autant. */
  jianpuCadrage?: JianpuCadrage;
  /** Pages de scan ré-encodées en PNG (data URL), par nom de fichier :
   *  react-pdf ne lit pas le WebP dans lequel les scans sont servis. */
  jianpuImages?: Record<string, string>;
  jianpuPref?: JianpuPref;
  sectionStyle?: PdfSectionStyle;
  /** « unique » = PDF compact (docs/spec-export-pdf.md) : bandeau + sections
   *  uniques ; une transition finit la page du chant d'avant. */
  layout?: "played" | "unique";
  /** Langue de l'interface : le texte d'une proposition en attente. */
  language?: string;
  /** Pinyin affiché sur l'appareil : éteint, il ne s'imprime pas. */
  showPinyin?: boolean;
}) {
  const sorted = [...setlist.items].sort((a, b) => a.position - b.position);
  const footer = `${setlist.title} - ${setlist.leader}`;
  const compact = layout === "unique";
  const transitions = compact ? compactTransitions(sorted) : null;

  return (
    <Document title={setlist.title}>
      {sorted.flatMap((item, idx) => {
        if (item.type === "transition") {
          if (!item.transitionText) return [];
          if (transitions && !transitions.standalone.has(idx)) return [];
          return [
            <TransitionPDFPage
              key={`transition-${idx}`}
              text={item.transitionText}
              footerCenter={footer}
            />
          ];
        }

        if (item.type === "proposition") {
          return [<TransitionPDFPage key={`proposition-${idx}`} text={`${item.proposition?.titre ?? ""} — ${enAttente(language)}`} footerCenter={footer} />];
        }

        if (item.type === "fusion" && item.fusionSongs) {
          const fusionSongsData = item.fusionSongs
            .filter((fs) => !!contents[fs.songSlug])
            .map((fs): FusionPDFSong => {
              const ast = transposerVers(itemAst(fs, contents[fs.songSlug])!, fs.keyOverride);
              return { slug: fs.songSlug, ast, sectionNotes: fs.sectionNotes ?? {}, sectionNuances: fs.sectionNuances ?? {}, sectionKeys: fs.sectionKeys ?? {}, structureOverride: fs.structureOverride };
            });

          if (fusionSongsData.length === 0) return [];

          // Mixed structure: render sections in mixed order on one page
          if (item.mixedStructure && item.mixedStructure.length > 0) {
            return [
              <FusionPDFPage
                key={`fusion-${idx}`}
                songs={fusionSongsData}
                mixedStructure={item.mixedStructure}
                showChords={showChords}
                footerCenter={footer}
                sectionStyle={sectionStyle}
                withStrip={compact}
                trailingTransition={transitions?.attached.get(idx)}
                showPinyin={showPinyin}
                songNote={item.notes}
              />
            ];
          }

          // Sequential: one page per song
          return fusionSongsData.map((fs, fsIdx) => (
            <SongPDFPage
              key={`fusion-${idx}-${fs.slug}-${fsIdx}`}
              ast={fs.ast}
              showChords={showChords}
              showPinyin={showPinyin && fs.ast.metadata.language === "zh"}
              useJianpu={false}
              // Sa structure à lui : la liste est filtrée, son rang n'y est plus le même.
              structureOverride={fs.structureOverride}
              sectionNotes={fs.sectionNotes}
              sectionNuances={fs.sectionNuances}
              sectionKeys={fs.sectionKeys}
              footerCenter={footer}
              sectionStyle={sectionStyle}
              layout={layout}
              songNote={fsIdx === 0 ? item.notes : undefined}
              trailingTransition={fsIdx === fusionSongsData.length - 1 ? transitions?.attached.get(idx) : undefined}
            />
          ));
        }

        const baseAst = itemAst(item, contents[item.songSlug]);
        if (!baseAst) return [];
        const ast = transposerVers(baseAst, item.keyOverride);
        // ── Partition 简谱 : le scan remplace les paroles, une page par page ──
        const sheet = sheetEnabled(jianpuPref)
          ? jianpuSheets?.[item.songSlug]
          : undefined;
        // Une page de scan qui n'a pas pu être ré-encodée ferait un trou dans
        // la partition : dans ce cas le chant repart sur ses paroles.
        const sheetSrcs = sheet?.pages.map((p) => jianpuImages?.[p.file]);
        if (sheet && sheetSrcs?.every(Boolean)) {
          const playedKey =
            item.keyOverride && item.keyOverride !== baseAst.metadata.key ? item.keyOverride : null;
          // Compact : le bandeau au-dessus du scan, comme la vue partitions. Hors compact, une ligne par passage dont le
          // scan ne dit rien (le texte du bandeau de l'écran pour une modulation).
          const steps = resolveSectionOccurrences(ordreJoue(ast.sections, item.structureOverride), item);
          const consignes = compact ? [] : steps.flatMap((st) => {
            const nom = sectionName(st.section, language);
            const zh = language === "zh-CN";
            const dit = [
              st.targetKey && st.targetKey !== ast.metadata.key && (zh ? `升到 ${st.targetKey}` : `on monte en ${st.targetKey}`),
              ...(st.nuance?.tags ?? []).map(nuanceLabel), st.nuance?.note, st.note, st.transition && `→ ${st.transition}`,
            ].filter(Boolean);
            return dit.length ? [`${nom}${zh ? "：" : " : "}${dit.join(" · ")}`] : [];
          });
          // K4 (O11) : les pages suivantes n'ont pas de calque ; quand celui de la
          // première transpose, elles le disent en tête.
          const calque = jianpuChords?.[item.songSlug];
          const cleCalque = calque ? cleJouee(playedKey, baseAst.metadata.key, calque.printedKey) : null;
          const accordsOrigine = calque && cleCalque && semitonesTo(calque.printedKey, cleCalque) !== 0 ? calque.printedKey : null;
          return sheet.pages.map((page, pageIdx) => (
            <JianpuPDFPage
              key={`${item.songSlug}-${idx}-jianpu-${pageIdx}`}
              src={sheetSrcs![pageIdx]!}
              page={page}
              // Le calque n'est relevé que sur la première page du scan.
              chords={pageIdx === 0 ? calque : null}
              retouches={pageIdx === 0 ? item.jianpuChords : null}
              pageIndex={pageIdx}
              top={jianpuCadrage?.[item.songSlug]?.[pageIdx] ?? 0}
              accordsOrigine={pageIdx > 0 ? accordsOrigine : null}
              title={ast.metadata.title}
              titlePinyin={ast.metadata.titlePinyin}
              playedKey={playedKey}
              originalKey={baseAst.metadata.key}
              headerHeight={pageIdx === 0 ? 56 : 0}
              footerCenter={footer}
              songNote={pageIdx === 0 ? item.notes : undefined}
              consignes={pageIdx === 0 ? consignes : []}
              language={language}
              strip={compact && pageIdx === 0
                ? <CompactStrip steps={steps} songKey={ast.metadata.key} uiLang="fr" details />
                : undefined}
              stripHeight={compact && pageIdx === 0 ? compactStripHeight(steps, "fr") : 0}
              trailingTransition={pageIdx === sheet.pages.length - 1 ? transitions?.attached.get(idx) : undefined}
            />
          ));
        }

        return [
          <SongPDFPage
            key={`${item.songSlug}-${idx}`}
            ast={ast}
            showChords={showChords}
            showPinyin={showPinyin && item.showPinyin}
            songNote={item.notes}
            useJianpu={false}
            structureOverride={item.structureOverride}
            sectionNotes={item.sectionNotes ?? {}}
            sectionTransitions={item.sectionTransitions ?? {}}
            sectionNuances={item.sectionNuances ?? {}}
            sectionKeys={item.sectionKeys ?? {}}
            footerCenter={footer}
            sectionStyle={sectionStyle}
            layout={layout}
            trailingTransition={transitions?.attached.get(idx)}
          />
        ];
      })}
    </Document>
  );
}

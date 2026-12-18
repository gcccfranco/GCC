import type { CSSProperties } from "react";
import { HarmonieDuChant } from "@/components/harmonie/HarmonieDuChant";
import { AccordsProvider } from "@/components/accords/AccordsProvider";
import { appliquerDansLaSource } from "@/lib/harmonie/appliquer";
import { semitonesTo } from "@/lib/transpose";
import { itemAst } from "@/lib/chordpro/itemContent";
import type { SongContent } from "@/lib/api/songs";
import type { SongIndexEntry } from "@/types/song";
import type { SetlistItem } from "@/types/setList";
import type { Instrument } from "@/types/harmonie";

/** Idées d'harmonie du chant (lot 9). Sur le site, elles se lisent et, pour qui règle le culte, une modulation s'applique à
 *  la setlist ; « Essayer dans Ma version » est parti avec « Pour moi » (lot BC, BC-6). */
export function IdeesDuChant({
  ideesTarget,
  ideesChant,
  items,
  contents,
  songsMap,
  canEdit,
  instrument,
  sourceForItem,
  applyNewSource,
  setIdeesTarget,
  setIdeesChant,
  disposition,
  onFermerColonne,
  styleColonne,
  passage,
}: {
  ideesTarget: number;
  ideesChant: string | null;
  items: SetlistItem[];
  contents: Record<string, SongContent>;
  songsMap: Record<string, SongIndexEntry>;
  canEdit: boolean;
  instrument: Instrument;
  sourceForItem: (item: SetlistItem) => string | null;
  applyNewSource: (itemIndex: number, next: string, extra?: Partial<SetlistItem>) => Promise<void>;
  setIdeesTarget: (index: number | null) => void;
  setIdeesChant: (slug: string | null) => void;
  disposition?: "feuille" | "colonne";
  /** La croix ou Échap de la colonne (mémoriser, rendre le focus à la puce). */
  onFermerColonne?: () => void;
  styleColonne?: CSSProperties;
  /** H5-2 « Ici » : le passage à montrer dans la porte 2. */
  passage?: { uid: string; cle: number; idee?: string };
}) {
  const item = items[ideesTarget];
  if (!item) return null;
  // Fusion : les idées du chant touché, dans sa tonalité et sa version
  // adaptée. Elles se lisent ; rien ne s'applique à la fusion.
  const chantFusion = item.type === "fusion" ? item.fusionSongs?.find((fs) => fs.songSlug === ideesChant) : undefined;
  if (item.type === "fusion" && !chantFusion) return null;
  const slug = chantFusion?.songSlug ?? item.songSlug;
  const ast = chantFusion
    ? itemAst(chantFusion, contents[slug])
    : itemAst(item, contents[item.songSlug]);
  if (!ast) return null;
  const tonalite = (chantFusion ?? item).keyOverride ?? ast.metadata.key;
  // Le chant suivant, pour la transition : les fusions et les items sans
  // chant sont sautés (la spec les exclut).
  const suivantItem = items
    .slice(ideesTarget + 1)
    .find((i) => i.songSlug && i.type !== "fusion");
  const suivantAst = suivantItem ? itemAst(suivantItem, contents[suivantItem.songSlug]) : null;
  const suivant =
    suivantItem && suivantAst
      ? {
          titre: songsMap[suivantItem.songSlug]?.title ?? suivantItem.songSlug,
          tonalite: suivantItem.keyOverride ?? suivantAst.metadata.key,
        }
      : undefined;
  return (
    // Les accords proposés s'ouvrent au toucher (DA-3, Q13).
    <AccordsProvider chant={{ slug, titre: songsMap[slug]?.title ?? slug }}>
    <HarmonieDuChant
      open
      disposition={disposition}
      styleColonne={styleColonne}
      onClose={() => { setIdeesTarget(null); setIdeesChant(null); if (disposition === "colonne") onFermerColonne?.(); }}
      slug={slug}
      titre={songsMap[slug]?.title ?? slug}
      sections={ast.sections}
      tonalite={tonalite}
      tonaliteOrigine={ast.metadata.key}
      instrument={instrument}
      passage={passage}
      sansFormes
      // « Montrer » cherche dans ce chant : les identifiants de section
      // se répètent d'un chant à l'autre, et d'un chant à l'autre d'une fusion.
      portee={`[data-outline-item="${item.position}"]${chantFusion ? ` [data-chant-slug="${CSS.escape(slug)}"]` : ""}`}
      suivant={item.type === "fusion" ? undefined : suivant}
      onModuler={
        canEdit && item.type !== "fusion"
          ? (_m, prop) => {
              // Le 升调 existant porte la montée ; l'accord d'approche se
              // pose à la fin de la section d'avant, dans le chant adapté.
              const sectionKeys = { ...(item.sectionKeys ?? {}), [prop.sectionUid]: prop.tonaliteCible };
              const source = sourceForItem(item);
              const next =
                source && prop.endroitApproche && prop.approche.length
                  ? appliquerDansLaSource(
                      source,
                      prop.endroitApproche,
                      [...prop.endroitApproche.accords, ...prop.approche],
                      semitonesTo(ast.metadata.key, tonalite),
                      ast.metadata.key,
                    )
                  : source;
              void applyNewSource(ideesTarget, next ?? "", { sectionKeys });
              setIdeesTarget(null);
            }
          : undefined
      }
    />
    </AccordsProvider>
  );
}

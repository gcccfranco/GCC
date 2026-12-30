"use client";

import { useState } from "react";
import {
  useSortable,
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { DndContext, closestCenter, DragEndEvent } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  Trash2,
  Plus,
  RotateCcw,
  MessageSquare,
  ArrowRight,
  SlidersHorizontal,
  ArrowUpNarrowWide,
} from "lucide-react";
import { keyOptions } from "@/lib/transpose";
import { useTranslation } from "react-i18next";
import { useSensorsAvecClavier } from "@/lib/dnd/sensors";
import { useAnnoncesTri } from "@/lib/dnd/annonces";
import { TOUCHER_44 } from "@/lib/toucher44";
import { nextUid } from "@/lib/uid";
import { useConfirmer } from "@/components/layout/Confirmer";
import { melangeDepuis, type FormItem, type FormSectionItem, type FormFusionItem, type FusionMixedSectionForm } from "@/lib/setlist/formItems";
import type { SectionSummary, SongIndexEntry } from "@/types/song";
import { LastPhraseSheet } from "@/components/setlists/LastPhraseSheet";
import { NUANCES, nuanceFull } from "@/lib/setlist/nuances";

// ─── Champs note / transition / nuance repliables ────────────────────────────

type AnnotationField = "note" | "transition" | "nuance" | "keyChange" | null;

export const FIELD_STYLE = {
  note: { Icon: MessageSquare, filled: "bg-secondary text-foreground", ring: "ring-1 ring-foreground/30", title: "Note" },
  transition: { Icon: ArrowRight, filled: "bg-amber-500/15 text-amber-600 dark:text-amber-400", ring: "ring-1 ring-amber-400/50", title: "Transition" },
  nuance: { Icon: SlidersHorizontal, filled: "bg-violet-500/15 text-violet-600 dark:text-violet-400", ring: "ring-1 ring-violet-400/50", title: "Nuance" },
  keyChange: { Icon: ArrowUpNarrowWide, filled: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", ring: "ring-1 ring-emerald-400/50", title: "Modulation (升调)" },
} as const;

function FieldToggleBtn({
  kind,
  filled,
  active,
  onClick,
}: {
  kind: "note" | "transition" | "nuance" | "keyChange";
  filled: boolean;
  active: boolean;
  onClick: () => void;
}) {
  const { Icon, filled: filledClass, ring, title } = FIELD_STYLE[kind];
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`h-7 w-7 flex items-center justify-center rounded-md shrink-0 transition-colors ${
        filled ? filledClass : "text-muted-foreground/50 hover:text-foreground hover:bg-muted"
      } ${active ? ring : ""}`}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

/** Éditeur de nuance : étiquettes prédéfinies (violet) + texte libre. */
export function NuanceFieldInput({
  tags,
  note,
  onTagsChange,
  onNoteChange,
}: {
  tags: string[];
  note: string;
  onTagsChange: (tags: string[]) => void;
  onNoteChange: (note: string) => void;
}) {
  const { t } = useTranslation();
  const toggle = (id: string) =>
    onTagsChange(tags.includes(id) ? tags.filter((x) => x !== id) : [...tags, id]);
  return (
    <div className="px-2 pb-2 pl-7 space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {NUANCES.map((n) => {
          const on = tags.includes(n.id);
          return (
            <button
              key={n.id}
              type="button"
              title={nuanceFull(n.id)}
              onClick={() => toggle(n.id)}
              className={`text-xs px-1.5 py-0.5 rounded border transition-colors ${
                on
                  ? "border-violet-400 bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-500/50 font-semibold"
                  : "border-border text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {n.label}
            </button>
          );
        })}
      </div>
      <input
        type="text"
        placeholder={t("setlists.form.nuanceNotePlaceholder", { defaultValue: "Précision libre…" })}
        value={note}
        onChange={(e) => onNoteChange(e.target.value)}
        className="w-full text-xs px-1.5 py-1 border border-violet-300/70 dark:border-violet-700/60 rounded bg-violet-50/50 dark:bg-violet-950/10 text-foreground placeholder:text-violet-400/70 dark:placeholder:text-violet-600/60 focus:outline-none focus:ring-1 focus:ring-violet-400/40"
      />
    </div>
  );
}

/** Sélecteur de modulation (升调) : tonalité cible de la section, vide = aucune. `tonalite` : celle du chant, dont le
 *  mode décide de la liste (un chant mineur module vers une tonalité mineure). */
export function KeyChangeFieldInput({
  value,
  tonalite,
  onChange,
}: {
  value: string;
  tonalite?: string;
  onChange: (key: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="px-2 pb-2 pl-7 space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {keyOptions(value, tonalite).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange(value === k ? "" : k)}
            className={`text-xs min-w-7 px-1 py-0.5 rounded border font-semibold transition-colors ${
              value === k
                ? "border-emerald-400 bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/50"
                : "border-border text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {t("setlists.form.keyChangeHint", {
          defaultValue: "La section s'affichera transposée dans cette tonalité (retape pour retirer).",
        })}
      </p>
    </div>
  );
}

export function AnnotationFieldInput({
  kind,
  value,
  onChange,
  onClose,
}: {
  kind: "note" | "transition";
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isNote = kind === "note";
  return (
    <div className="px-2 pb-1.5 pl-7">
      <input
        autoFocus
        type="text"
        placeholder={
          isNote
            ? t("setlists.form.songNotePlaceholder")
            : t("setlists.form.transitionPlaceholder", { defaultValue: "Transition après cette section…" })
        }
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Saisie en pinyin : Entrée et Échap sont au clavier chinois.
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === "Enter" || e.key === "Escape") {
            e.preventDefault();
            onClose();
          }
        }}
        className={
          isNote
            ? "w-full text-xs px-1.5 py-1 border border-border rounded bg-muted/50 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
            : "w-full text-xs px-1.5 py-1 border border-dashed border-amber-300/80 dark:border-amber-700/60 rounded bg-amber-50/50 dark:bg-amber-950/10 text-foreground placeholder:text-amber-400/70 dark:placeholder:text-amber-600/60 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
        }
      />
    </div>
  );
}

// Les quatre boutons de champs (note, nuance, transition, changement de ton) d'une ligne d'éditeur,
// communs à la ligne de section d'un chant et à la ligne de structure mixte. Au niveau du module : défini
// dans un autre composant, il serait recréé à chaque rendu.
function BoutonsChamps({
  item,
  expanded,
  setExpanded,
}: {
  item: Pick<FormSectionItem, "note" | "nuanceTags" | "nuanceNote" | "transition" | "keyChange">;
  expanded: AnnotationField;
  setExpanded: (champ: AnnotationField) => void;
}) {
  return (
    <>
      <FieldToggleBtn
        kind="note"
        filled={!!item.note.trim()}
        active={expanded === "note"}
        onClick={() => setExpanded(expanded === "note" ? null : "note")}
      />
      <FieldToggleBtn
        kind="nuance"
        filled={item.nuanceTags.length > 0 || !!item.nuanceNote.trim()}
        active={expanded === "nuance"}
        onClick={() => setExpanded(expanded === "nuance" ? null : "nuance")}
      />
      <FieldToggleBtn
        kind="transition"
        filled={!!(item.transition ?? "").trim()}
        active={expanded === "transition"}
        onClick={() => setExpanded(expanded === "transition" ? null : "transition")}
      />
      <FieldToggleBtn
        kind="keyChange"
        filled={!!(item.keyChange ?? "").trim()}
        active={expanded === "keyChange"}
        onClick={() => setExpanded(expanded === "keyChange" ? null : "keyChange")}
      />
    </>
  );
}

// ─── Section row (sortable, inside a song) ────────────────────────────────────

function SortableSectionRow({
  item,
  onRemove,
  onNoteChange,
  onTransitionChange,
  onNuanceTagsChange,
  onNuanceNoteChange,
  onKeyChangeChange,
  hideNote,
}: {
  item: FormSectionItem;
  onRemove: () => void;
  onNoteChange: (note: string) => void;
  onTransitionChange?: (transition: string) => void;
  onNuanceTagsChange?: (tags: string[]) => void;
  onNuanceNoteChange?: (note: string) => void;
  onKeyChangeChange?: (key: string) => void;
  hideNote?: boolean;
}) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.uid });
  const [expanded, setExpanded] = useState<AnnotationField>(null);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      data-ligne-section
      className={`rounded border text-xs ${
        isDragging ? "border-primary/40 bg-primary/5 shadow" : "border-border bg-background"
      }`}
    >
      <div className="flex items-center gap-2 px-2 py-1.5">
        <button
          {...attributes}
          {...listeners}
          type="button"
          style={{ touchAction: "none" }}
          aria-label={`${t("setlists.form.reorderLabel")} : ${item.name}`}
          className={`${TOUCHER_44} h-7 w-6 flex items-center justify-center -ml-1 text-muted-foreground cursor-grab active:cursor-grabbing shrink-0`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <span data-nom-section className="flex-1 min-w-0 font-medium text-foreground truncate">{item.name}</span>
        {!hideNote && (
          <BoutonsChamps item={item} expanded={expanded} setExpanded={setExpanded} />
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${t("setlists.form.removeLabel")} : ${item.name}`}
          className={`${TOUCHER_44} flex h-7 w-6 shrink-0 items-center justify-center text-muted-foreground hover:text-destructive`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {!hideNote && expanded === "note" && (
        <AnnotationFieldInput
          kind="note"
          value={item.note}
          onChange={onNoteChange}
          onClose={() => setExpanded(null)}
        />
      )}
      {!hideNote && expanded === "nuance" && (
        <NuanceFieldInput
          tags={item.nuanceTags}
          note={item.nuanceNote}
          onTagsChange={(tags) => onNuanceTagsChange?.(tags)}
          onNoteChange={(note) => onNuanceNoteChange?.(note)}
        />
      )}
      {!hideNote && expanded === "transition" && (
        <AnnotationFieldInput
          kind="transition"
          value={item.transition ?? ""}
          onChange={(v) => onTransitionChange?.(v)}
          onClose={() => setExpanded(null)}
        />
      )}
      {!hideNote && expanded === "keyChange" && (
        <KeyChangeFieldInput
          value={item.keyChange ?? ""}
          onChange={(k) => onKeyChangeChange?.(k)}
        />
      )}
    </div>
  );
}

// ─── Structure editor ─────────────────────────────────────────────────────────

/** Ce qu'il faut pour matérialiser une « Dernière phrase » (Dp) : le chant,
 *  sa version adaptée et sa tonalité ; absent = pas de bouton Dp. */
export type LastPhraseTarget = {
  song: SongIndexEntry;
  contentOverride?: string | null;
  keyOverride: string | null;
  onAdd: (result: { contentOverride: string; step: FormSectionItem }) => void;
};

export function SectionStructureEditor({
  allSections,
  sectionItems,
  onChange,
  hideNotes,
  lastPhrase,
}: {
  allSections: SectionSummary[];
  sectionItems: FormSectionItem[];
  onChange: (items: FormSectionItem[]) => void;
  hideNotes?: boolean;
  lastPhrase?: LastPhraseTarget;
}) {
  const { t } = useTranslation();
  const sensors = useSensorsAvecClavier();
  const accessibility = useAnnoncesTri(sectionItems.map((s) => ({ uid: s.uid, nom: s.name })));
  const [lastPhraseOpen, setLastPhraseOpen] = useState(false);
  // Section proposée d'office : la dernière étape jouée (pas un Dp existant).
  const knownIds = new Set(allSections.map((s) => s.id));
  const defaultLastPhraseSection =
    [...sectionItems].reverse().find((si) => knownIds.has(si.sectionId))?.sectionId ?? allSections[0]?.id ?? "";
  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = sectionItems.findIndex((s) => s.uid === active.id);
    const newIdx = sectionItems.findIndex((s) => s.uid === over.id);
    onChange(arrayMove(sectionItems, oldIdx, newIdx));
  }

  return (
    <div className="border-t border-border pt-2 px-3 pb-2 space-y-2">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">
        {t("setlists.form.structure")}
      </p>
      <div className="flex flex-wrap gap-1">
        {allSections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              const uid = `${s.id}-${Date.now()}${Math.floor(Math.random() * 1000)}`;
              onChange([
                ...sectionItems,
                { uid, sectionId: s.id, name: s.name, note: "", transition: "", nuanceTags: [], nuanceNote: "", keyChange: "" },
              ]);
            }}
            className="flex items-center gap-0.5 text-xs px-2 py-0.5 rounded border border-border hover:bg-muted text-foreground transition-colors"
          >
            <Plus className="h-2.5 w-2.5" />
            {s.name}
          </button>
        ))}
        {lastPhrase && (
          <button
            type="button"
            onClick={() => setLastPhraseOpen(true)}
            className="flex items-center gap-0.5 text-xs px-2 py-0.5 rounded border border-dashed border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <Plus className="h-2.5 w-2.5" />
            {t("setlists.form.lastPhrase.add")}
          </button>
        )}
      </div>
      {lastPhrase && (
        <LastPhraseSheet
          open={lastPhraseOpen}
          onClose={() => setLastPhraseOpen(false)}
          song={lastPhrase.song}
          contentOverride={lastPhrase.contentOverride}
          keyOverride={lastPhrase.keyOverride}
          sections={allSections}
          defaultSectionId={defaultLastPhraseSection}
          onAdd={({ contentOverride, sectionId, name }) => {
            const uid = `${sectionId}-${Date.now()}${Math.floor(Math.random() * 1000)}`;
            lastPhrase.onAdd({
              contentOverride,
              step: { uid, sectionId, name, note: "", transition: "", nuanceTags: [], nuanceNote: "", keyChange: "" },
            });
            setLastPhraseOpen(false);
          }}
        />
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} accessibility={accessibility}>
        <SortableContext items={sectionItems.map((s) => s.uid)} strategy={verticalListSortingStrategy}>
          <div className="space-y-1">
            {sectionItems.map((item, idx) => (
              <SortableSectionRow
                key={item.uid}
                item={item}
                onRemove={() => onChange(sectionItems.filter((_, i) => i !== idx))}
                onNoteChange={(note) => {
                  const next = [...sectionItems];
                  next[idx] = { ...next[idx], note };
                  onChange(next);
                }}
                onTransitionChange={(transition) => {
                  const next = [...sectionItems];
                  next[idx] = { ...next[idx], transition };
                  onChange(next);
                }}
                onNuanceTagsChange={(nuanceTags) => {
                  const next = [...sectionItems];
                  next[idx] = { ...next[idx], nuanceTags };
                  onChange(next);
                }}
                onNuanceNoteChange={(nuanceNote) => {
                  const next = [...sectionItems];
                  next[idx] = { ...next[idx], nuanceNote };
                  onChange(next);
                }}
                onKeyChangeChange={(keyChange) => {
                  const next = [...sectionItems];
                  next[idx] = { ...next[idx], keyChange };
                  onChange(next);
                }}
                hideNote={hideNotes}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {sectionItems.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-1">
          {t("setlists.form.emptySections")}
        </p>
      )}
    </div>
  );
}

// ─── Mixed structure: sortable section row ────────────────────────────────────

function SortableMixedRow({
  item,
  tonalite,
  onRemove,
  onNoteChange,
  onTransitionChange,
  onNuanceTagsChange,
  onNuanceNoteChange,
  onKeyChangeChange,
}: {
  item: FusionMixedSectionForm;
  tonalite?: string;
  onRemove: () => void;
  onNoteChange: (note: string) => void;
  onTransitionChange: (transition: string) => void;
  onNuanceTagsChange: (tags: string[]) => void;
  onNuanceNoteChange: (note: string) => void;
  onKeyChangeChange: (key: string) => void;
}) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.uid });
  const [expanded, setExpanded] = useState<AnnotationField>(null);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition}}
      className={`rounded border text-xs ${
        isDragging ? "border-primary/40 bg-primary/5 shadow" : "border-border bg-background"
      }`}
    >
      <div className="flex items-center gap-2 px-2 py-1.5">
        <button
          {...attributes}
          {...listeners}
          type="button"
          style={{touchAction: "none"}}
          aria-label={`${t("setlists.form.reorderLabel")} : ${item.sectionName}`}
          className={`${TOUCHER_44} h-7 w-6 flex items-center justify-center -ml-1 text-muted-foreground cursor-grab active:cursor-grabbing shrink-0`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <span className="font-medium text-foreground truncate">{item.sectionName}</span>
          <span className="text-xs px-1.5 py-0.5 rounded bg-secondary text-foreground font-medium truncate max-w-[100px] shrink-0">
            {item.songTitle}
          </span>
        </div>
        <BoutonsChamps item={item} expanded={expanded} setExpanded={setExpanded} />
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${t("setlists.form.removeLabel")} : ${item.sectionName}`}
          className={`${TOUCHER_44} flex h-7 w-6 shrink-0 items-center justify-center text-muted-foreground hover:text-destructive`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {expanded === "note" && (
        <AnnotationFieldInput
          kind="note"
          value={item.note}
          onChange={onNoteChange}
          onClose={() => setExpanded(null)}
        />
      )}
      {expanded === "nuance" && (
        <NuanceFieldInput
          tags={item.nuanceTags}
          note={item.nuanceNote}
          onTagsChange={onNuanceTagsChange}
          onNoteChange={onNuanceNoteChange}
        />
      )}
      {expanded === "transition" && (
        <AnnotationFieldInput
          kind="transition"
          value={item.transition ?? ""}
          onChange={onTransitionChange}
          onClose={() => setExpanded(null)}
        />
      )}
      {expanded === "keyChange" && (
        <KeyChangeFieldInput value={item.keyChange ?? ""} tonalite={tonalite} onChange={onKeyChangeChange} />
      )}
    </div>
  );
}

// ─── Mixed structure editor ───────────────────────────────────────────────────

export function MixedStructureEditor({
  fusionItem,
  onChangeMixed,
  onPatchSong,
}: {
  fusionItem: FormFusionItem;
  onChangeMixed: (mixed: FusionMixedSectionForm[] | null) => void;
  onPatchSong: (songUid: string, update: Partial<FormItem>) => void;
}) {
  const { t } = useTranslation();
  const sensors = useSensorsAvecClavier();
  const mixed = fusionItem.mixedStructure!;
  const accessibility = useAnnoncesTri(mixed.map((m) => ({ uid: m.uid, nom: m.sectionName })));
  const confirmer = useConfirmer();
  // « Dernière phrase » d'un chant de la fusion : elle s'ajoute à la suite du mélange.
  const [dpSong, setDpSong] = useState<FormItem | null>(null);

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = mixed.findIndex((m) => m.uid === active.id);
    const newIdx = mixed.findIndex((m) => m.uid === over.id);
    onChangeMixed(arrayMove(mixed, oldIdx, newIdx));
  }

  /** Repart de l'ordre des chants. */
  async function reinitialiser() {
    if (mixed.length && !(await confirmer({
      titre: t("setlists.editeur.reinitialiserTitre"), texte: t("setlists.editeur.melangePerdu"), action: t("setlists.form.mixedStructureReset"), destructif: true,
    }))) return;
    onChangeMixed(melangeDepuis(fusionItem.songs));
  }

  function addSection(song: FormItem, si: FormSectionItem) {
    onChangeMixed([
      ...mixed,
      {
        uid: nextUid(),
        songSlug: song.song.slug,
        sectionId: si.sectionId,
        sectionName: si.name,
        songTitle: song.song.title,
        note: si.note,
        transition: si.transition ?? "",
        nuanceTags: si.nuanceTags ?? [],
        nuanceNote: si.nuanceNote ?? "",
        keyChange: si.keyChange ?? "",
      },
    ]);
  }

  return (
    <div className="border-t border-border pt-3 px-3 pb-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">
          {t("setlists.form.mixedStructureTitle")}
        </p>
        <button
          type="button"
          onClick={() => void reinitialiser()}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          {t("setlists.form.mixedStructureReset")}
        </button>
      </div>

      {/* Boutons d'ajout par chant */}
      <div className="space-y-2">
        {fusionItem.songs.map((song) => (
          <div key={song.uid}>
            <p className="text-xs text-muted-foreground mb-1 truncate">
              {song.song.title}
            </p>
            <div className="flex flex-wrap gap-1">
              {song.sectionItems.map((si) => (
                <button
                  key={si.uid}
                  type="button"
                  onClick={() => addSection(song, si)}
                  className="flex items-center gap-0.5 text-xs px-2 py-0.5 rounded border border-border hover:bg-muted text-foreground transition-colors"
                >
                  <Plus className="h-2.5 w-2.5" />
                  {si.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDpSong(song)}
                className="flex items-center gap-0.5 text-xs px-2 py-0.5 rounded border border-dashed border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <Plus className="h-2.5 w-2.5" />
                {t("setlists.form.lastPhrase.add")}
              </button>
            </div>
          </div>
        ))}
      </div>
      {dpSong && (() => {
        const sections = dpSong.song.sections ?? [];
        const known = new Set(sections.map((s) => s.id));
        // Proposée d'office : le dernier passage de ce chant dans le mélange.
        const defaultSectionId =
          [...mixed].reverse().find((m) => m.songSlug === dpSong.song.slug && known.has(m.sectionId))?.sectionId ??
          sections[0]?.id ?? "";
        return (
          <LastPhraseSheet
            open
            onClose={() => setDpSong(null)}
            song={dpSong.song}
            contentOverride={dpSong.contentOverride}
            keyOverride={dpSong.keyOverride}
            sections={sections}
            defaultSectionId={defaultSectionId}
            onAdd={({ contentOverride, sectionId, name }) => {
              // À la suite du mélange seulement : la structure propre du chant
              // n'est pas jouée tant que le mélange est actif.
              onPatchSong(dpSong.uid, { contentOverride });
              addSection(dpSong, { uid: nextUid(), sectionId, name, note: "", transition: "", nuanceTags: [], nuanceNote: "", keyChange: "" });
              setDpSong(null);
            }}
          />
        );
      })()}

      {/* Liste drag & drop */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} accessibility={accessibility}>
        <SortableContext items={mixed.map((m) => m.uid)} strategy={verticalListSortingStrategy}>
          <div className="space-y-1">
            {mixed.map((ms, idx) => (
              <SortableMixedRow
                key={ms.uid}
                item={ms}
                tonalite={fusionItem.songs.find((s) => s.song.slug === ms.songSlug)?.song.originalKey}
                onRemove={() => onChangeMixed(mixed.filter((_, i) => i !== idx))}
                onNoteChange={(note) => {
                  const next = [...mixed];
                  next[idx] = { ...next[idx], note };
                  onChangeMixed(next);
                }}
                onTransitionChange={(transition) => {
                  const next = [...mixed];
                  next[idx] = { ...next[idx], transition };
                  onChangeMixed(next);
                }}
                onNuanceTagsChange={(nuanceTags) => {
                  const next = [...mixed];
                  next[idx] = { ...next[idx], nuanceTags };
                  onChangeMixed(next);
                }}
                onNuanceNoteChange={(nuanceNote) => {
                  const next = [...mixed];
                  next[idx] = { ...next[idx], nuanceNote };
                  onChangeMixed(next);
                }}
                onKeyChangeChange={(keyChange) => {
                  const next = [...mixed];
                  next[idx] = { ...next[idx], keyChange };
                  onChangeMixed(next);
                }}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {mixed.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-1">
          {t("setlists.form.mixedStructureEmpty")}
        </p>
      )}
    </div>
  );
}

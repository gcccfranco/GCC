"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, ChevronLeft, ChevronRight, Trash2, Pencil, Music } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ChordPad } from "@/components/setlists/ChordPad";
import { useStandaloneScrollLock } from "@/hooks/useStandaloneScrollLock";
import { usePositionRendue } from "@/hooks/usePositionRendue";
import { transposeLabel } from "@/lib/transpose";
import { isCJK } from "@/lib/cjk";
import {
  type EditableLine,
  parseEditableLine,
  serializeEditableLine,
  addChord,
  replaceChord,
  removeChord,
  moveChord,
  setLyrics,
  isInstrumentalLine,
  instrumentalParts,
  makeInstrumentalLine,
} from "@/lib/chordpro/editSource";
import { REPERE_ROND, REPERE_TEXTE, rangLibelle } from "@/components/song/SongView";
import type { PastillePassage } from "@/lib/setlist/passages";
import { TOUCHER_44 } from "@/lib/toucher44";

// Bottom sheet d'édition d'une ligne de chant dans une setlist (mobile-first).
// La ligne y est affichée agrandie : accords = chips tactiles (remplacer /
// déplacer / supprimer), points « + » = insertion d'un accord. Les paroles et
// le pinyin s'éditent dans un champ dédié ; une ligne instrumentale (accords
// seuls + annotation) peut être insérée après la ligne courante.
//
// Tous les accords sont AFFICHÉS dans la tonalité de la setlist (keyOverride)
// et re-stockés dans la tonalité d'origine du chant à la validation.

export type EditLineTarget = {
  itemIndex: number;
  /** Ligne source brute (sans le pinyin si celui-ci est sur une ligne séparée). */
  raw: string;
  /** Pinyin de la ligne (inline ou ligne séparée), tel que parsé. */
  pinyin: string | null;
  language: "fr" | "zh";
  /** Transposition d'affichage active. 0 si pas de keyOverride. */
  semitones: number;
  targetKey: string;
  originalKey: string;
  /** Index de la ligne dans le source — sert aussi de clé d'identité de la sheet. */
  srcLine?: number;
  /** Crayon : « Paroles » ouvre la feuille sur les paroles, « Accord » (défaut) sur la ligne et ses accords. */
  cible?: "accord" | "paroles";
  /** Retouche déjà faite sur cette ligne (brute, en tonalité d'origine), que la feuille reprend en s'ouvrant : le
   *  retour de la question « Pour moi / Pour tout le culte » du site, annulée. `raw` reste la ligne d'avant. */
  brouillon?: string;
  /** De même, la ligne instrumentale qu'on ajoutait après celle-ci (brute, en tonalité d'origine). */
  apres?: string;
};

type PadTarget = { kind: "add"; offset: number } | { kind: "edit"; index: number } | null;
type Mode = "line" | "lyrics" | "instr";

function transposeLine(line: EditableLine, semitones: number, targetKey: string): EditableLine {
  if (semitones === 0) return line;
  return {
    ...line,
    anchors: line.anchors.map((a) => ({ ...a, chord: transposeLabel(a.chord, semitones, targetKey) })),
  };
}

// ─── Ligne interactive agrandie ───────────────────────────────────────────────

function InsertDot({ onTap, active, small = false }: { onTap: () => void; active: boolean; small?: boolean }) {
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label="+"
      className={`self-end mb-1 shrink-0 rounded-full border border-dashed flex items-center justify-center transition-colors ${
        small ? "mx-px h-5 w-5" : "mx-0.5 h-6 w-6"
      } ${
        active ? "border-foreground bg-secondary text-foreground" : "border-border text-muted-foreground hover:text-foreground hover:border-foreground"
      }`}
    >
      <Plus className={small ? "h-3 w-3" : "h-3.5 w-3.5"} />
    </button>
  );
}

function Chip({ chord, selected, onTap }: { chord: string; selected: boolean; onTap: () => void }) {
  return (
    <button
      type="button"
      onClick={onTap}
      className={`h-8 px-2 mb-0.5 rounded-sm border text-base font-bold whitespace-nowrap transition-colors ${
        selected
          ? "border-foreground bg-foreground text-background"
          : "border-[color:var(--chord-color,#3f63cf)]/40 bg-[color:var(--chord-color,#3f63cf)]/10 text-[color:var(--chord-color,#3f63cf)]"
      }`}
    >
      {/* Convention zh `[ ]` : accord « espace » (colonne vide) — rendu ␣ pour rester tappable */}
      {chord.trim() || "␣"}
    </button>
  );
}

function LineCanvas({
  draft,
  language,
  padTarget,
  onChip,
  onInsert,
}: {
  draft: EditableLine;
  language: "fr" | "zh";
  padTarget: PadTarget;
  onChip: (index: number) => void;
  onInsert: (offset: number) => void;
}) {
  const selectedIdx = padTarget?.kind === "edit" ? padTarget.index : -1;
  const insertOffset = padTarget?.kind === "add" ? padTarget.offset : -1;
  const indexed = draft.anchors.map((a, ai) => ({ ...a, ai }));
  // FR : mot « déplié » en lettre à lettre pour placer un accord au milieu du mot.
  const [expandedWord, setExpandedWord] = useState<number | null>(null);

  if (language === "zh") {
    const chars = [...draft.text];
    const pyWords = (draft.pinyin ?? "").split(/\s+/).filter(Boolean);
    let pIdx = 0;
    return (
      <div className="flex flex-wrap items-end gap-y-3 py-2">
        <InsertDot onTap={() => onInsert(0)} active={insertOffset === 0} />
        {chars.map((ch, ci) => {
          const chips = indexed.filter((a) => a.offset === ci);
          const py = isCJK(ch) ? pyWords[pIdx++] ?? "" : "";
          return (
            <span key={ci} className="inline-flex items-end">
              <span className="inline-flex flex-col items-center">
                <span className="flex gap-0.5">
                  {chips.map((a) => (
                    <Chip key={a.ai} chord={a.chord} selected={a.ai === selectedIdx} onTap={() => onChip(a.ai)} />
                  ))}
                </span>
                <span className="text-[22px] leading-[1.3] px-0.5">{ch === " " ? " " : ch}</span>
                <span className="text-xs text-muted-foreground leading-tight min-h-[13px]">{py || " "}</span>
              </span>
              <InsertDot onTap={() => onInsert(ci + 1)} active={insertOffset === ci + 1} />
            </span>
          );
        })}
        {indexed.filter((a) => a.offset >= chars.length).map((a) => (
          <Chip key={a.ai} chord={a.chord} selected={a.ai === selectedIdx} onTap={() => onChip(a.ai)} />
        ))}
      </div>
    );
  }

  // FR : unités = mots ; « + » aux frontières de mots, mot dépliable pour
  // l'insertion intra-mot, nudge ◀▶ pour l'ajustement fin.
  const words = [...draft.text.matchAll(/\S+/g)].map((m) => ({
    start: m.index!,
    end: m.index! + m[0].length,
    text: m[0],
  }));
  return (
    <div className="flex flex-wrap items-end gap-y-3 py-2">
      {words.map((w, wi) => {
        const gapStart = wi === 0 ? 0 : words[wi - 1].end;
        const here = indexed.filter((a) => a.offset >= gapStart && a.offset < w.end);
        const bounds = [...new Set([0, ...here.map((a) => Math.max(a.offset - w.start, 0))])].sort((x, y) => x - y);

        // Mot déplié : lettres séparées par des points d'insertion (placement
        // intra-mot précis, ex. « con+dui+ra »). Re-taper une lettre replie.
        if (expandedWord === wi) {
          return (
            <span key={wi} className="inline-flex items-end rounded-lg bg-secondary/60 ring-1 ring-foreground/20 px-0.5">
              <InsertDot onTap={() => onInsert(w.start)} active={insertOffset === w.start} />
              {[...w.text].map((ch, ci) => {
                const chips = here.filter((a) => Math.max(a.offset - w.start, 0) === ci);
                return (
                  <span key={ci} className="inline-flex items-end">
                    {ci > 0 && (
                      <InsertDot small onTap={() => onInsert(w.start + ci)} active={insertOffset === w.start + ci} />
                    )}
                    <span className="inline-flex flex-col items-start">
                      <span className="flex gap-0.5">
                        {chips.map((a) => (
                          <Chip key={a.ai} chord={a.chord} selected={a.ai === selectedIdx} onTap={() => onChip(a.ai)} />
                        ))}
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={() => setExpandedWord(null)}
                        onKeyDown={(e) => e.key === "Enter" && setExpandedWord(null)}
                        className="text-[19px] leading-[1.4] whitespace-pre cursor-pointer"
                      >
                        {ch}
                      </span>
                    </span>
                  </span>
                );
              })}
            </span>
          );
        }

        return (
          <span key={wi} className="inline-flex items-end">
            <InsertDot onTap={() => onInsert(w.start)} active={insertOffset === w.start} />
            {bounds.map((b, bi) => {
              const partEnd = bi + 1 < bounds.length ? bounds[bi + 1] : w.text.length;
              const chips = here.filter((a) => Math.max(a.offset - w.start, 0) === b);
              return (
                <span key={bi} className="inline-flex flex-col items-start">
                  <span className="flex gap-0.5">
                    {chips.map((a) => (
                      <Chip key={a.ai} chord={a.chord} selected={a.ai === selectedIdx} onTap={() => onChip(a.ai)} />
                    ))}
                  </span>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedWord(wi)}
                    onKeyDown={(e) => e.key === "Enter" && setExpandedWord(wi)}
                    className="text-[19px] leading-[1.4] whitespace-pre cursor-pointer rounded hover:bg-secondary/70 active:bg-secondary"
                  >
                    {w.text.slice(b, partEnd)}
                  </span>
                </span>
              );
            })}
          </span>
        );
      })}
      <InsertDot onTap={() => onInsert(draft.text.length)} active={insertOffset === draft.text.length} />
      {indexed
        .filter((a) => words.length > 0 && a.offset >= words[words.length - 1].end)
        .map((a) => (
          <Chip key={a.ai} chord={a.chord} selected={a.ai === selectedIdx} onTap={() => onChip(a.ai)} />
        ))}
    </div>
  );
}

// ─── Sheet principale ─────────────────────────────────────────────────────────

type SheetProps = {
  target: EditLineTarget | null;
  saving: boolean;
  onClose: () => void;
  /** Remplace la ligne courante (raw déjà en tonalité d'origine). */
  onSaveLine: (newRaw: string) => void;
  /** Insère une ligne instrumentale après la ligne courante ; `ligne` : la ligne courante, si elle a été retouchée avant. */
  onInsertAfter: (newRaw: string, ligne?: string) => void;
  onDeleteLine: () => void;
  /** Ligne d'une section répétée en « Ma version » (lot 9) : la retouche vaut
   *  pour toutes les répétitions ou pour ce seul passage. Absent = pas de choix. */
  repeatScope?: "all" | "one";
  onRepeatScope?: (scope: "all" | "one") => void;
  /** Ordres « Une fois chacune » et « Plan » : le plan en pastilles, on touche le passage visé (rang dans la
   *  structure) ou « Toutes les répétitions ». Remplace `repeatScope` ; rien n'est choisi d'avance. */
  passages?: PastillePassage[];
  passage?: number | "all" | null;
  onPassage?: (passage: number | "all") => void;
  /** Lot BC : ouverte depuis le lecteur de GCC Louange (plein écran, z 9999) : la feuille et son voile passent au-dessus. */
  surLecteur?: boolean;
};

export function EditLineSheet({ target, saving, onClose, onSaveLine, onInsertAfter, onDeleteLine, repeatScope, onRepeatScope, passages, passage, onPassage, surLecteur }: SheetProps) {
  useStandaloneScrollLock(!!target);
  usePositionRendue(!!target);
  return (
    <Drawer open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent className={`max-h-[88vh] pb-[calc(1.5rem+var(--sab,0px))] md:max-w-3xl md:mx-auto ${surLecteur ? "z-[10011]" : ""}`} overlayClassName={surLecteur ? "z-[10010]" : undefined}>
        {target && (
          <SheetBody
            // Remonte le corps à chaque changement de ligne → états réinitialisés
            key={`${target.itemIndex}-${target.srcLine ?? "?"}-${target.raw}`}
            target={target}
            saving={saving}
            onClose={onClose}
            onSaveLine={onSaveLine}
            onInsertAfter={onInsertAfter}
            onDeleteLine={onDeleteLine}
            repeatScope={repeatScope}
            onRepeatScope={onRepeatScope}
            passages={passages}
            passage={passage}
            onPassage={onPassage}
            surLecteur={surLecteur}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}

function SheetBody({
  target,
  saving,
  onClose,
  onSaveLine,
  onInsertAfter,
  onDeleteLine,
  repeatScope,
  onRepeatScope,
  passages,
  passage,
  onPassage,
  surLecteur,
}: SheetProps & { target: EditLineTarget }) {
  const { t } = useTranslation();
  // Plan montré : tant que le passage n'est pas choisi, rien ne s'enregistre.
  const sansPassage = passages !== undefined && (passage === undefined || passage === null);
  // Nom d'un passage (« Refrain · 2ᵉ fois ») : son rang parmi les pastilles de même section, comme la note de la carte.
  const nomPassage = (i: number) => {
    const p = passages![i];
    const rang = passages!.slice(0, i + 1).filter((q) => q.full === p.full).length;
    return t("maPartition.passage.note", { nom: p.full, rang: rangLibelle(rang, t) });
  };

  // Ligne affichée (tonalité de la setlist), calculée une fois au montage —
  // le composant est re-monté (key) à chaque changement de ligne cible.
  const initial = useMemo(() => {
    const parsed = parseEditableLine(target.raw, target.language);
    return transposeLine(
      { ...parsed, pinyin: parsed.pinyin ?? target.pinyin },
      target.semitones,
      target.targetKey
    );
  }, [target]);
  const initialInstr = isInstrumentalLine(initial);
  const initialParts = useMemo(
    () => (initialInstr ? instrumentalParts(initial) : { annotation: "", chords: [] }),
    [initialInstr, initial]
  );

  // Le point de départ de la feuille : la ligne, ou la retouche reprise (`brouillon`), dans la tonalité affichée.
  const depart = useMemo(() => (
    target.brouillon === undefined ? initial : transposeLine(parseEditableLine(target.brouillon, target.language), target.semitones, target.targetKey)
  ), [target, initial]);
  const departParts = useMemo(() => {
    if (target.apres !== undefined) return instrumentalParts(transposeLine(parseEditableLine(target.apres, target.language), target.semitones, target.targetKey));
    return initialInstr && depart !== initial && isInstrumentalLine(depart) ? instrumentalParts(depart) : initialParts;
  }, [target, initialInstr, depart, initial, initialParts]);
  const [draft, setDraft] = useState<EditableLine>(depart);
  // Une retouche reprise se montre sur la ligne entière, là où elle a été validée.
  const surLesParoles = target.cible === "paroles" && !initialInstr && target.brouillon === undefined;
  const [mode, setMode] = useState<Mode>(initialInstr || target.apres !== undefined ? "instr" : surLesParoles ? "lyrics" : "line");
  const [padTarget, setPadTarget] = useState<PadTarget>(null);
  const [lyricsDraft, setLyricsDraft] = useState(surLesParoles ? initial.text : "");
  const [pinyinDraft, setPinyinDraft] = useState(surLesParoles ? initial.pinyin ?? "" : "");
  const [instrNew, setInstrNew] = useState(target.apres !== undefined);
  const [instrAnnotation, setInstrAnnotation] = useState(departParts.annotation);
  const [instrChords, setInstrChords] = useState<string[]>(departParts.chords);
  const [instrPad, setInstrPad] = useState<number | null>(null); // -1 = ajout
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Clavier (lot BC, BC-4) : Entrée fait le bouton principal de l'étape (l'accord, les paroles, puis la ligne) ; Suppr et
  // ⌫ retirent l'accord choisi, l'un comme l'autre. Un bouton atteint au clavier (Tab) garde Entrée, un champ garde Suppr
  // et ⌫, une saisie en cours (拼音) garde tout. Échap ferme la feuille (le tiroir s'en charge).
  const corps = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let focusAuClavier = false;
    const pointeur = () => { focusAuClavier = false; };
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Tab") { focusAuClavier = true; return; }
      // Une touche tenue ne compte qu'une fois : sinon Entrée validerait l'accord puis enregistrerait la ligne dans la foulée.
      if (e.defaultPrevented || e.repeat || e.isComposing || e.keyCode === 229 || e.metaKey || e.ctrlKey || e.altKey) return;
      const racine = corps.current;
      const cible = e.target instanceof HTMLElement ? e.target : null;
      // Une autre fenêtre par-dessus (confirmation) garde ses touches.
      if (!racine || (cible && cible !== document.body && !cible.closest("[data-vaul-drawer]"))) return;
      if (e.key === "Enter" && !e.shiftKey) {
        if (focusAuClavier && cible?.closest("button, a[href], [role=button]")) return;
        const principal = racine.querySelector<HTMLButtonElement>("[data-action-principale]");
        // Devant « Supprimer cette ligne ? », Entrée ne décide rien.
        if (!principal || racine.querySelector("[data-confirmation-suppression]")) return;
        e.preventDefault();
        if (!principal.disabled) principal.click();
      } else if ((e.key === "Delete" || e.key === "Backspace") && !cible?.closest("input, textarea, select, [contenteditable]")) {
        const retirer = racine.querySelector<HTMLButtonElement>("[data-retirer-accord]");
        if (!retirer) return;
        e.preventDefault();
        retirer.click();
      }
    };
    document.addEventListener("pointerdown", pointeur, true);
    document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("pointerdown", pointeur, true); document.removeEventListener("keydown", touche); };
  }, []);

  // Un accord resté tel qu'il s'affichait reprend l'écriture du chant (« C#dim ») : aller et retour, la transposition
  // en choisirait une autre (« Dbdim »). Seuls les accords ajoutés ou changés se convertissent.
  const ecritures = useMemo(() => {
    const table = new Map<string, string>();
    for (const raw of [target.raw, target.brouillon, target.apres]) {
      if (raw === undefined) continue;
      for (const { chord } of parseEditableLine(raw, target.language).anchors) {
        const affiche = transposeLabel(chord, target.semitones, target.targetKey);
        if (!table.has(affiche)) table.set(affiche, chord);
      }
    }
    return table;
  }, [target]);
  const toSourceKey = (line: EditableLine): EditableLine =>
    target.semitones === 0 ? line : {
      ...line,
      anchors: line.anchors.map((a) => ({ ...a, chord: ecritures.get(a.chord) ?? transposeLabel(a.chord, -target.semitones, target.originalKey) })),
    };

  function handleValidate() {
    if (mode === "instr") {
      if (instrChords.length === 0) return;
      // Aucun changement sur une ligne instrumentale existante → simple fermeture.
      if (
        !instrNew &&
        instrAnnotation.trim() === initialParts.annotation &&
        JSON.stringify(instrChords) === JSON.stringify(initialParts.chords)
      ) {
        onClose();
        return;
      }
      const line = makeInstrumentalLine(instrAnnotation, instrChords);
      const raw = serializeEditableLine(toSourceKey(line));
      if (instrNew) onInsertAfter(raw, JSON.stringify(draft) === JSON.stringify(initial) ? undefined : serializeEditableLine(toSourceKey(draft)));
      else onSaveLine(raw);
      return;
    }
    // Aucun changement → simple fermeture, pas de « Version modifiée » fantôme.
    if (JSON.stringify(draft) === JSON.stringify(initial)) {
      onClose();
      return;
    }
    onSaveLine(serializeEditableLine(toSourceKey(draft)));
  }

  function nudge(delta: number) {
    if (padTarget?.kind !== "edit") return;
    const res = moveChord(draft, padTarget.index, delta);
    setDraft(res.line);
    // L'ancre peut changer d'index en croisant un autre accord : on la suit.
    setPadTarget({ kind: "edit", index: res.index });
  }

  // Avertissement zh : pinyin désaligné (un mot pinyin par caractère chinois)
  const cjkCount = [...lyricsDraft].filter(isCJK).length;
  const pyCount = pinyinDraft.trim() ? pinyinDraft.trim().split(/\s+/).filter(Boolean).length : 0;
  const pinyinMismatch = target.language === "zh" && pyCount > 0 && cjkCount !== pyCount;

  const title =
    mode === "lyrics"
      ? t("setlists.contentEdit.lyricsTitle", { defaultValue: "Modifier les paroles" })
      : mode === "instr"
        ? instrNew
          ? t("setlists.contentEdit.instrNewTitle", { defaultValue: "Nouvelle ligne instrumentale" })
          : t("setlists.contentEdit.instrTitle", { defaultValue: "Ligne instrumentale" })
        : t("setlists.contentEdit.lineTitle", { defaultValue: "Modifier la ligne" });

  const actionBtn =
    "h-10 px-3 rounded-sm border border-border bg-card text-sm font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors";

  return (
    <>
      {/* pb-2 : la ligne qui défile sous le titre s'arrête avant lui, pas contre ses lettres. */}
      <DrawerHeader className="pb-2">
        <DrawerTitle className="flex items-center justify-between gap-2">
          <span>{title}</span>
          {target.semitones !== 0 && (
            <span className="text-xs font-normal text-muted-foreground">
              {t("setlists.contentEdit.displayedKey", {
                defaultValue: "Tonalité affichée : {{key}}",
                key: target.targetKey,
              })}
            </span>
          )}
        </DrawerTitle>
      </DrawerHeader>

      {/* Zone sûre (BC-4) : les boutons restent au-dessus de la barre d'accueil de l'iPhone. Elle est réservée, avec la
          marge du bas, par la feuille (`pb` du tiroir) et non par ce bloc qui défile : les boutons collés du pavé
          s'arrêtent au-dessus, et rien ne défile dessous. */}
      {/* pt-1 : la place de l'anneau de focus du premier champ, que le défilement rognait en haut. */}
      <div ref={corps} className="px-4 pt-1 overflow-y-auto">
        {/* Section répétée en « Ma version » : à qui profite la retouche. */}
        {repeatScope && (
          <div className="flex items-center gap-0.5 rounded-full bg-secondary p-0.5 mb-3 w-fit">
            {(["all", "one"] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                aria-pressed={repeatScope === scope}
                onClick={() => onRepeatScope?.(scope)}
                className={`h-8 px-3 rounded-full text-sm font-semibold transition-colors ${TOUCHER_44} ${
                  repeatScope === scope
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t(scope === "all" ? "harmonie.toutesRepetitions" : "harmonie.seulementCePassage")}
              </button>
            ))}
          </div>
        )}

        {passages && (
          <div data-passage-choix className="mb-3">
            <p className="mb-1.5 text-sm font-semibold text-foreground">{t("maPartition.passage.question")}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {passages.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={!p.actif}
                  aria-pressed={passage === i}
                  aria-label={p.actif ? nomPassage(i) : p.full}
                  data-passage-pastille={i}
                  onClick={() => onPassage?.(i)}
                  className={`${REPERE_ROND} ${TOUCHER_44} transition-shadow disabled:cursor-default disabled:opacity-35 ${passage === i ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
                  style={{ background: `var(--sec-${p.cle}-tint)`, color: `var(--sec-${p.cle})` }}
                >
                  <span className={REPERE_TEXTE}>{p.abbr}</span>
                </button>
              ))}
              <button
                type="button"
                aria-pressed={passage === "all"}
                data-passage-toutes
                onClick={() => onPassage?.("all")}
                className={`h-8 px-3 rounded-full text-sm font-semibold transition-colors sm:h-11 ${TOUCHER_44} ${
                  passage === "all" ? "bg-foreground text-background" : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {t("harmonie.toutesRepetitions")}
              </button>
            </div>
            {sansPassage ? (
              <p data-passage-aide className="mt-1.5 text-xs text-muted-foreground">{t("maPartition.passage.aide")}</p>
            ) : typeof passage === "number" ? (
              <p data-passage-nom className="mt-1.5 text-xs font-semibold text-foreground">{nomPassage(passage)}</p>
            ) : null}
          </div>
        )}

        {/* ── Mode paroles ── */}
        {mode === "lyrics" && (
          <div className="space-y-3">
            <Textarea
              aria-label={t("setlists.contentEdit.paroles")}
              value={lyricsDraft}
              onChange={(e) => setLyricsDraft(e.target.value)}
              rows={2}
              className="text-base"
              enterKeyHint="done"
              autoFocus
            />
            {target.language === "zh" && (
              <label className="block">
                <span className="text-xs text-muted-foreground">Pinyin</span>
                <Input value={pinyinDraft} onChange={(e) => setPinyinDraft(e.target.value)} className="mt-1" enterKeyHint="done" />
              </label>
            )}
            {!lyricsDraft.trim() && (
              <p className="text-xs text-destructive">
                {t("setlists.contentEdit.lyricsRequired", {
                  defaultValue: "Les paroles ne peuvent pas être vides.",
                })}
              </p>
            )}
            {pinyinMismatch && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                {t("setlists.contentEdit.pinyinMismatch", {
                  defaultValue:
                    "Attention : {{py}} mot(s) pinyin pour {{zh}} caractère(s) chinois — l'alignement sera décalé.",
                  py: pyCount,
                  zh: cjkCount,
                })}
              </p>
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 h-11" onClick={() => setMode("line")}>
                {t("common.cancel", { defaultValue: "Annuler" })}
              </Button>
              <Button
                data-action-principale
                className="flex-1 h-11"
                disabled={!lyricsDraft.trim()}
                onClick={() => {
                  setDraft((d) => ({
                    ...setLyrics(d, lyricsDraft, target.language),
                    pinyin: target.language === "zh" ? pinyinDraft.trim() || null : d.pinyin,
                  }));
                  setMode("line");
                }}
              >
                {t("common.confirm", { defaultValue: "Valider" })}
              </Button>
            </div>
          </div>
        )}

        {/* ── Mode instrumental ── */}
        {mode === "instr" && (
          <div className="space-y-3">
            <div>
              <label htmlFor="ligne-annotation" className="text-xs text-muted-foreground">
                {t("setlists.contentEdit.annotation", { defaultValue: "Annotation (x2, arpège, piano seul…)" })}
              </label>
              <Input
                id="ligne-annotation"
                value={instrAnnotation}
                onChange={(e) => setInstrAnnotation(e.target.value)}
                className="mt-1"
                placeholder="x2"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {instrAnnotation.trim() && (
                <span className="text-sm italic text-muted-foreground mr-1">({instrAnnotation.trim()})</span>
              )}
              {instrChords.map((c, i) => (
                <Chip key={i} chord={c} selected={instrPad === i} onTap={() => setInstrPad(i)} />
              ))}
              <button
                type="button"
                onClick={() => setInstrPad(-1)}
                className={`h-8 px-2.5 rounded-sm border border-dashed text-sm font-semibold flex items-center gap-1 ${
                  instrPad === -1 ? "border-foreground text-foreground" : "border-border text-muted-foreground"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                {t("setlists.contentEdit.addChord", { defaultValue: "Accord" })}
              </button>
            </div>
            {instrChords.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {t("setlists.contentEdit.instrNeedsChord", {
                  defaultValue: "Ajoute au moins un accord pour valider.",
                })}
              </p>
            )}

            {instrPad !== null && (
              <div className="border border-border rounded-xl p-3">
                {instrPad >= 0 && (
                  <div className="flex justify-end mb-2">
                    <button
                      type="button"
                      data-retirer-accord
                      className="text-xs text-destructive flex min-h-11 items-center gap-1 px-1"
                      onClick={() => {
                        setInstrChords((cs) => cs.filter((_, i) => i !== instrPad));
                        setInstrPad(null);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t("setlists.contentEdit.removeChord", { defaultValue: "Supprimer l'accord" })}
                    </button>
                  </div>
                )}
                <ChordPad
                  key={`instr-${instrPad}`}
                  initial={instrPad >= 0 ? instrChords[instrPad] : undefined}
                  onCancel={() => setInstrPad(null)}
                  onSubmit={(chord) => {
                    setInstrChords((cs) => (instrPad === -1 ? [...cs, chord] : cs.map((c, i) => (i === instrPad ? chord : c))));
                    setInstrPad(null);
                  }}
                />
              </div>
            )}

            {/* Pavé ouvert : son « Valider l'accord » d'abord, comme sur une ligne chantée ; sinon l'accord choisi se perdrait. */}
            {instrPad === null && <div className="flex gap-2 pt-1">
              {!instrNew && (
                <Button
                  variant="outline"
                  className="h-11 text-destructive"
                  aria-label={t("setlists.contentEdit.supprimerLigne")}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="outline"
                className="flex-1 h-11"
                onClick={() => (instrNew ? setMode("line") : onClose())}
              >
                {t("common.cancel", { defaultValue: "Annuler" })}
              </Button>
              <Button data-action-principale className="flex-1 h-11" disabled={instrChords.length === 0 || saving || sansPassage} onClick={handleValidate}>
                {saving ? "…" : t("common.confirm", { defaultValue: "Valider" })}
              </Button>
            </div>}
          </div>
        )}

        {/* ── Mode ligne (accords sur paroles) ── */}
        {mode === "line" && (
          <div className="space-y-3">
            <LineCanvas
              // Reset du mot déplié quand le texte change (édition des paroles)
              key={draft.text}
              draft={draft}
              language={target.language}
              padTarget={padTarget}
              onChip={(index) => setPadTarget({ kind: "edit", index })}
              onInsert={(offset) => setPadTarget({ kind: "add", offset })}
            />
            {target.language === "fr" && !padTarget && (
              <p className="text-xs text-muted-foreground -mt-1">
                {t("setlists.contentEdit.tapWordHint", {
                  defaultValue:
                    "Touche un mot pour choisir la lettre exacte où placer l'accord.",
                })}
              </p>
            )}

            {padTarget && (
              <div className="border border-border rounded-xl p-3">
                {padTarget.kind === "edit" && (
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        aria-label="◀"
                        className="h-11 w-11 rounded-sm border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
                        onClick={() => nudge(-1)}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="▶"
                        className="h-11 w-11 rounded-sm border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
                        onClick={() => nudge(1)}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      data-retirer-accord
                      className="text-xs text-destructive flex min-h-11 items-center gap-1 px-1"
                      onClick={() => {
                        setDraft((d) => removeChord(d, padTarget.index));
                        setPadTarget(null);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t("setlists.contentEdit.removeChord", { defaultValue: "Supprimer l'accord" })}
                    </button>
                  </div>
                )}
                <ChordPad
                  key={padTarget.kind === "edit" ? `edit-${padTarget.index}` : `add-${padTarget.offset}`}
                  initial={padTarget.kind === "edit" ? draft.anchors[padTarget.index]?.chord : undefined}
                  onCancel={() => setPadTarget(null)}
                  onSubmit={(chord) => {
                    setDraft((d) =>
                      padTarget.kind === "add"
                        ? addChord(d, padTarget.offset, chord)
                        : replaceChord(d, padTarget.index, chord)
                    );
                    setPadTarget(null);
                  }}
                />
              </div>
            )}

            {!padTarget && (
              <>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={actionBtn}
                    onClick={() => {
                      setLyricsDraft(draft.text);
                      setPinyinDraft(draft.pinyin ?? "");
                      setMode("lyrics");
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {t("setlists.contentEdit.editLyrics", { defaultValue: "Modifier les paroles" })}
                  </button>
                  <button
                    type="button"
                    className={actionBtn}
                    onClick={() => {
                      setInstrNew(true);
                      setInstrAnnotation("");
                      setInstrChords([]);
                      setInstrPad(-1);
                      setMode("instr");
                    }}
                  >
                    <Music className="h-3.5 w-3.5" />
                    {t("setlists.contentEdit.addInstrumental", { defaultValue: "+ Ligne instrumentale après" })}
                  </button>
                  <button
                    type="button"
                    className={`${actionBtn} text-destructive hover:text-destructive`}
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t("setlists.contentEdit.deleteLine", { defaultValue: "Supprimer la ligne" })}
                  </button>
                </div>

                <div className="flex gap-2 pt-1">
                  <Button variant="outline" className="flex-1 h-11" onClick={onClose}>
                    {t("common.cancel", { defaultValue: "Annuler" })}
                  </Button>
                  <Button data-action-principale className="flex-1 h-11" disabled={saving || sansPassage} onClick={handleValidate}>
                    {saving ? "…" : t("common.confirm", { defaultValue: "Valider" })}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Confirmation de suppression de ligne */}
        {confirmDelete && (
          <div data-confirmation-suppression className="mt-3 border border-destructive/40 bg-destructive/5 rounded-xl p-3 space-y-2">
            <p className="text-sm text-foreground">
              {/* Dans l'app (lot BC) la retouche est toujours pour moi, et il n'y a pas toujours de setlist. Sur le site, la
                  question ne dit pas où : un responsable le choisit ensuite (« Pour moi / Pour tout le culte »). */}
              {surLecteur
                ? t("setlists.contentEdit.deleteLineConfirmMoi")
                : t("setlists.contentEdit.deleteLineConfirm", { defaultValue: "Supprimer cette ligne ?" })}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 h-10" onClick={() => setConfirmDelete(false)}>
                {t("common.cancel", { defaultValue: "Annuler" })}
              </Button>
              <Button
                className="flex-1 h-10 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={saving || sansPassage}
                onClick={onDeleteLine}
              >
                {saving ? "…" : t("setlists.contentEdit.deleteLineYes", { defaultValue: "Supprimer" })}
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

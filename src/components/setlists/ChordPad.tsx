"use client";

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

// Pavé de saisie d'accord (mobile-first) : fondamentale + altération + qualité
// + basse optionnelle. Pas de clavier libre → accords toujours parsables et
// transposables (même grammaire que transposeChord).

const ROOTS = ["C", "D", "E", "F", "G", "A", "B"] as const;
// Liste exhaustive — couvre toutes les qualités utilisées dans le répertoire
// (relevé sur content/songs/*.cho), groupées par familles.
const QUALITIES = [
  "", "m", "7", "m7", "maj7", "6",
  "m6", "9", "m9", "maj9", "11", "m11",
  "13", "2", "4", "5", "sus2", "sus4",
  "7sus4", "9sus4", "add2", "add4", "add9", "m7b5",
  "dim", "dim7", "aug", "7b9",
] as const;

function parseChordParts(chord: string) {
  // Accord facultatif « (G#m) », ou parenthèse qui couvre plusieurs accords « (G » … « D) » : les parenthèses de bord
  // se mettent de côté et reviennent autour de l'accord choisi. Celles de « C7(b9) » restent dans la qualité.
  const avant = chord.startsWith("(") ? "(" : "";
  const corps = chord.slice(avant.length);
  const apres = corps.endsWith(")") && !corps.includes("(") ? ")" : "";
  const m = corps.slice(0, corps.length - apres.length).match(/^([A-G])([#b]?)(.*?)(?:\/([A-G])([#b]?))?$/);
  if (!m) return { reconnu: false, avant: "", apres: "", root: "C", acc: "", quality: "", bassRoot: null as string | null, bassAcc: "" };
  return {
    reconnu: true,
    avant,
    apres,
    root: m[1],
    acc: m[2] ?? "",
    quality: m[3] ?? "",
    bassRoot: m[4] ?? null,
    bassAcc: m[5] ?? "",
  };
}

function composeChord(root: string, acc: string, quality: string, bassRoot: string | null, bassAcc: string): string {
  return `${root}${acc}${quality}${bassRoot ? `/${bassRoot}${bassAcc}` : ""}`;
}

export function ChordPad({
  initial,
  onSubmit,
  onCancel,
  sansColonneVide = false,
}: {
  /** Accord existant à modifier (dans la tonalité affichée), sinon saisie vierge. */
  initial?: string;
  onSubmit: (chord: string) => void;
  onCancel: () => void;
  /** Sur un scan 简谱, une colonne vide ne veut rien dire : le bouton n'est pas montré. */
  sansColonneVide?: boolean;
}) {
  const { t } = useTranslation();
  const init = parseChordParts(initial ?? "C");
  // Accord « espace » `[ ]` (convention zh : colonne vide), ou texte que le pavé ne sait pas lire : conservé tel quel
  // tant que l'utilisateur ne choisit rien sur le pavé.
  const [garde, setGarde] = useState(initial !== undefined && !init.reconnu);
  const isSpacer = garde && initial!.trim() === "";
  const [root, setRoot] = useState(init.root);
  const [acc, setAcc] = useState(init.acc);
  const [quality, setQuality] = useState(init.quality);
  const [bassRoot, setBassRoot] = useState<string | null>(init.bassRoot);
  const [bassAcc, setBassAcc] = useState(init.bassAcc);
  const [showBass, setShowBass] = useState(init.bassRoot !== null);
  const basse = useRef<HTMLDivElement>(null);

  const chord = garde ? (initial as string) : init.avant + composeChord(root, acc, quality, bassRoot, bassAcc) + init.apres;
  const isKnownQuality = (QUALITIES as readonly string[]).includes(quality);

  /** Une fondamentale, une altération ou une qualité remplace ce qui était conservé ; la basse seule, non. */
  const pick = (fn: () => void) => {
    setGarde(false);
    fn();
  };

  const keyBtn = (active: boolean, small = false) =>
    `h-10 min-w-10 rounded-sm border font-bold transition-colors ${
      small ? "px-1 text-xs" : "px-2 text-sm"
    } ${
      active
        ? "border-transparent bg-primary text-primary-foreground"
        : "border-border bg-card text-foreground hover:bg-muted"
    }`;

  return (
    <div className="space-y-2.5">
      {/* Aperçu */}
      <div className="flex items-center justify-center">
        <span className="text-2xl font-bold" style={{ color: "var(--chord-color, #3f63cf)" }}>
          {isSpacer ? "␣" : chord}
        </span>
      </div>
      {isSpacer && (
        <p className="text-xs text-muted-foreground text-center">
          {t("setlists.contentEdit.spacerKept", {
            defaultValue: "Colonne vide conservée — choisis une note pour la remplacer par un accord.",
          })}
        </p>
      )}

      {/* Fondamentale */}
      <div className="grid grid-cols-7 gap-1.5">
        {ROOTS.map((r) => (
          <button key={r} type="button" className={keyBtn(!garde && root === r)} onClick={() => pick(() => setRoot(r))}>
            {r}
          </button>
        ))}
      </div>

      {/* Altération */}
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { v: "", label: "♮" },
          { v: "#", label: "♯" },
          { v: "b", label: "♭" },
        ].map((a) => (
          <button key={a.v} type="button" className={keyBtn(!garde && acc === a.v)} onClick={() => pick(() => setAcc(a.v))}>
            {a.label}
          </button>
        ))}
      </div>

      {/* Qualité */}
      <div className="grid grid-cols-6 gap-1.5">
        {QUALITIES.map((q) => (
          <button
            key={q || "maj"}
            type="button"
            className={keyBtn(!garde && quality === q, true)}
            onClick={() => pick(() => setQuality(q))}
          >
            {q || t("setlists.contentEdit.majQuality", { defaultValue: "maj" })}
          </button>
        ))}
      </div>
      {/* Qualité inconnue du pavé (accord importé) : conservée telle quelle */}
      {!isKnownQuality && (
        <p className="text-xs text-muted-foreground text-center">
          {t("setlists.contentEdit.customQuality", {
            defaultValue: "Qualité « {{quality}} » conservée",
            quality,
          })}
        </p>
      )}

      {/* Basse (slash chord) + colonne vide */}
      <div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={`h-8 px-2.5 rounded-sm border text-xs font-semibold ${
              showBass ? "border-transparent bg-secondary text-foreground" : "border-border bg-card text-muted-foreground"
            }`}
            onClick={() => {
              if (showBass) setBassRoot(null);
              // Les touches de la basse s'ouvrent sous les boutons collés quand le pavé dépasse : on les amène à l'écran.
              else requestAnimationFrame(() => basse.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
              setShowBass((s) => !s);
            }}
          >
            {t("setlists.contentEdit.bassToggle", { defaultValue: "/ basse" })}
          </button>
          {/* Colonne vide `[ ]` : détache l'accord voisin de la syllabe (levée).
              Choix terminal → insertion immédiate, sans passer par Valider. */}
          {!sansColonneVide && (
            <button
              type="button"
              className="h-8 px-2.5 rounded-sm border border-dashed border-border bg-card text-xs font-semibold text-muted-foreground hover:text-foreground"
              onClick={() => onSubmit(" ")}
            >
              ␣ {t("setlists.contentEdit.emptyColumn", { defaultValue: "colonne vide" })}
            </button>
          )}
        </div>
        {showBass && (
          // scroll-mb : la hauteur des boutons collés, pour que le défilement s'arrête au-dessus d'eux.
          <div ref={basse} className="mt-1.5 scroll-mb-20 space-y-1.5">
            <div className="grid grid-cols-7 gap-1.5">
              {ROOTS.map((r) => (
                <button key={r} type="button" className={keyBtn(bassRoot === r)} onClick={() => setBassRoot(r)}>
                  {r}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { v: "", label: "♮" },
                { v: "#", label: "♯" },
                { v: "b", label: "♭" },
              ].map((a) => (
                <button key={a.v} type="button" className={keyBtn(bassAcc === a.v)} onClick={() => setBassAcc(a.v)}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Collés au bas de la feuille quand le pavé dépasse (« / basse » ouvert sur iPad couché, Safari d'iPhone) : on
          valide sans faire défiler. Au repos rien ne change : la marge négative reprend le remplissage du parent (12 px). */}
      <div className="sticky bottom-0 z-10 -mb-3 flex gap-2 bg-background pb-3 pt-2 dark:bg-[hsl(var(--raised))]">
        <Button variant="outline" className="flex-1 h-11" onClick={onCancel}>
          {t("common.cancel", { defaultValue: "Annuler" })}
        </Button>
        <Button data-action-principale className="flex-1 h-11" onClick={() => onSubmit(chord)}>
          {t("setlists.contentEdit.confirmChord", { defaultValue: "Valider l'accord" })}
        </Button>
      </div>
    </div>
  );
}

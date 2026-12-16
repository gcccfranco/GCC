"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { noteToIndex } from "@/lib/transpose";
import { jouerNote } from "@/lib/musiciens/diapason";
import { PopoverIlot } from "./PopoverIlot";
import { Icone } from "./Icones";

export type OngletMetronome = "metronome" | "diapason";
const NOTES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

/** Popover du métronome (D11, planche bande 5) : onglets Métronome (le panneau du mode louange, en sombre) et Diapason.
 *  L'onglet choisi est gardé et l'icône de l'îlot le suit. */
export function PopoverMetronome({ onglet, setOnglet, cle, couleur, metronome, onFermer }: {
  onglet: OngletMetronome;
  setOnglet: (o: OngletMetronome) => void;
  /** Tonalité jouée du chant (sonore) ; absente : le diapason part de la. */
  cle?: string;
  /** Couleur des boutons, gardée lisible sur la surface sombre (D7). */
  couleur: string;
  metronome: ReactNode;
  onFermer: () => void;
}) {
  const { t } = useTranslation();
  return (
    <PopoverIlot id="metronome" ancre="metronome" largeur={340} label={t(`appMusiciens.ilots.${onglet}`)} onFermer={onFermer}>
      <div role="tablist" aria-label={t("appMusiciens.ilots.metronome")} className="m-1.5 flex rounded-full bg-[#2c2c2e] p-0.5">
        {(["metronome", "diapason"] as const).map((o) => (
          <button
            key={o}
            type="button"
            role="tab"
            aria-selected={onglet === o}
            data-onglet-metronome={o}
            onClick={() => setOnglet(o)}
            className={`h-[30px] flex-1 rounded-full text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${onglet === o ? "bg-white text-[#1c1c1e]" : "text-[#f2f2f7]"}`}
          >
            {t(`appMusiciens.ilots.${o}`)}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="dark text-foreground" style={{ "--couleur-icones": couleur } as React.CSSProperties}>
        {onglet === "metronome" ? metronome : <Diapason cle={cle} />}
      </div>
    </PopoverIlot>
  );
}

/** Diapason (T7) : la tonique de la tonalité jouée (les fichiers ne portent pas la première note de la mélodie),
 *  jouée d'un toucher ; une autre des douze notes se choisit dessous. */
function Diapason({ cle }: { cle?: string }) {
  const { t } = useTranslation();
  const tonique = cle ? noteToIndex(cle) : -1;
  const [note, setNote] = useState(tonique >= 0 ? tonique : 9);
  const [joue, setJoue] = useState(false);
  const couper = useRef<(() => void) | null>(null);
  useEffect(() => () => couper.current?.(), []);
  const jouer = (i: number) => {
    couper.current?.();
    setNote(i);
    setJoue(true);
    couper.current = jouerNote(i, () => { couper.current = null; setJoue(false); });
  };
  const arreter = () => { couper.current?.(); couper.current = null; setJoue(false); };
  return (
    <div data-diapason className="px-3 pb-3 pt-2 text-center">
      <p className="text-[13px] text-[#98989f]">{tonique < 0 ? t("appMusiciens.diapason.sansTonalite") : note === tonique ? t("appMusiciens.diapason.tonique", { cle }) : t("appMusiciens.diapason.autreNote")}</p>
      <p data-note-diapason className="my-1 text-[56px] font-bold leading-none tabular-nums">{NOTES[note]}</p>
      <button
        type="button"
        data-jouer-diapason
        aria-pressed={joue}
        onClick={() => (joue ? arreter() : jouer(note))}
        className="mx-auto mb-3 mt-2 flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-[#1c1c1e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <Icone nom={joue ? "fermer" : "jouer"} taille={16} />{t(joue ? "appMusiciens.diapason.arreter" : "appMusiciens.diapason.jouer")}
      </button>
      <div role="radiogroup" aria-label={t("appMusiciens.diapason.autreNote")} className="grid grid-cols-6 gap-1">
        {NOTES.map((n, i) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={i === note}
            data-note={n}
            onClick={() => jouer(i)}
            className={`h-10 rounded-[9px] text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${i === note ? "bg-white text-[#1c1c1e]" : "bg-[#2c2c2e]"}`}
          >
            {n}{i === tonique ? <span className="sr-only"> {t("appMusiciens.diapason.toniqueCourte")}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

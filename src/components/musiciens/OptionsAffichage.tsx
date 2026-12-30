"use client";

import { Pilule } from "@/components/ui/pilule";
import { INTERRUPTEUR_NUIT, Switch } from "@/components/ui/switch";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFocusModal } from "./focusModal";
import { Icone, type NomIcone } from "./Icones";
import { useMaPhase } from "./Presence";
import { ChoixNotation } from "@/components/song/ChoixNotation";
import { useNotationAccords } from "@/lib/notationAccords";

export type ThemeLecteur = "clair" | "sombre" | "sepia";
type Interrupteur = { on: boolean; set: (v: boolean) => void };

/** Options d'affichage de l'app Musiciens (D3, planche bande 4) : un dépoli plein écran (flou 30 px, voile à 55 %, blanc
 *  sur une page claire, noir sur une page sombre), une colonne de 246 px. Options (deux colonnes, demi-page) ; Thème
 *  (clair, sombre, sépia) ; Vue (tout le chant, une fois chacune, plan : les mots de GCC ; texte ou 简谱) ; Contenu
 *  (accords, paroles, pinyin) ; Couleurs (accords, boutons) et style, ouverts dans la colonne ; taille du texte.
 *  Toucher le flou ou Échap ferme. Les réglages sont ceux du mode louange, avec le même effet. */
export function OptionsAffichage(props: {
  onFermer: () => void;
  sombre: boolean;
  deuxColonnes?: { on: boolean; basculer: () => void };
  demi: { on: boolean; basculer: () => void };
  theme: ThemeLecteur;
  choisirTheme: (t: ThemeLecteur) => void;
  ordre: "played" | "unique" | "structure";
  choisirOrdre: (o: "played" | "unique" | "structure") => void;
  /** Le chant a un scan 简谱 : Texte ou 简谱. */
  jianpu?: Interrupteur;
  accords?: Interrupteur;
  /** « Toucher un accord pour voir comment le jouer » (Timothée, 17/12/2026). */
  accordsToucher?: Interrupteur;
  paroles: Interrupteur;
  pinyin?: Interrupteur;
  taille: { valeur: number; plus: () => void; moins: () => void; min: boolean; max: boolean };
  couleurAccords?: ReactNode;
  couleurBoutons: ReactNode;
  disposition: ReactNode;
  /** La couleur des icônes, lisible sur la surface sombre des Options (les choix de rôle et de partition la lisent). */
  couleurIcones: string;
  /** « Je joue », la notation des accords et la partition lue : venus de la feuille « Affichage » du site, que
   *  « Réglages » ouvrait (un seul panneau, Timothée, 16/12/2026). */
  jeJoue: { choisi: string; choix: ReactNode };
  notation: boolean;
  uid: string | null | undefined;
  lecture?: ReactNode;
}) {
  const { t } = useTranslation();
  const { onFermer, sombre } = props;
  const [sous, setSous] = useState<null | "accords" | "boutons" | "style" | "jeJoue" | "notation" | "lecture">(null);
  const fermerRef = useRef(onFermer);
  useEffect(() => { fermerRef.current = onFermer; }, [onFermer]);
  const racine = useRef<HTMLDivElement>(null);
  const colonne = useRef<HTMLDivElement>(null);
  const sort = useMaPhase() === "sort";
  // Rouvertes pendant qu'elles sortent (« Garder une copie » les ferme, on y revient aussitôt) : elles repartent de leur
  // première page, pas de la sous-page quittée (relevé le 18/12/2026 : `app-musiciens-partage` y restait bloqué).
  const [sortait, setSortait] = useState(false);
  if (sort !== sortait) {
    setSortait(sort);
    if (!sort) setSous(null);
  }
  useFocusModal(racine, !sort);
  useEffect(() => {
    if (sort) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      fermerRef.current();
    };
    document.addEventListener("keydown", h, true);
    return () => document.removeEventListener("keydown", h, true);
  }, [sort]);

  const tuile = (id: string, icone: NomIcone, label: string, on: boolean, onClick: () => void, large = false, role: "radio" | "switch" | "button" = "switch") => (
    <button
      key={id}
      type="button"
      data-option={id}
      role={role === "button" ? undefined : role}
      aria-checked={role === "button" ? undefined : on}
      onClick={onClick}
      className={`flex h-[61px] ${large ? "w-[119px]" : "w-[76px]"} flex-col items-center justify-center gap-1 rounded-[14px] px-1 text-center text-[11px] font-medium leading-[1.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff] ${on ? "bg-white text-nuit shadow-[0_0_0_1px_rgba(60,60,67,0.22)]" : "bg-nuit-groupe text-nuit-texte"}`}
    >
      <Icone nom={icone} taille={22} trait={1.6} />
      <span>{label}</span>
    </button>
  );
  const ligne = (id: string, label: string, i: Interrupteur) => (
    <div key={id} className="flex h-[38px] items-center justify-between gap-2 text-sm leading-tight">
      <span>{label}</span>
      <Switch data-option={id} checked={i.on} aria-label={label} onCheckedChange={i.set} className={`relative before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] ${INTERRUPTEUR_NUIT}`} />
    </div>
  );
  const renvoi = (id: "jeJoue" | "notation" | "lecture", label: string, valeur?: string) => (
    <div key={id}>
      <button type="button" data-option={id} onClick={() => setSous(id)} className="flex min-h-11 w-full items-center gap-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0a84ff]">
        <span className="min-w-0 flex-1">{label}</span>
        {valeur && <span className="shrink-0 text-nuit-doux">{valeur}</span>}
        <Icone nom="chevronDroite" taille={16} className="shrink-0 text-nuit-doux" />
      </button>
    </div>
  );
  const notationLue = useNotationAccords(props.uid);
  const titre = (k: string) => <h3 className={`mx-0.5 mt-1.5 text-xs font-semibold ${sombre ? "text-nuit-texte" : "text-nuit"}`}>{t(k)}</h3>;

  let contenu: ReactNode;
  if (sous) {
    contenu = (
      <div data-options-sous={sous} className="dark flex flex-col gap-2" style={{ "--couleur-icones": props.couleurIcones } as React.CSSProperties}>
        <button type="button" onClick={() => setSous(null)} className="flex h-9 items-center gap-1 self-start rounded-full bg-nuit-groupe pl-2 pr-3 text-sm font-semibold text-nuit-texte focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]">
          <Icone nom="retour" taille={18} />{t("appMusiciens.retour")}
        </button>
        <div className="rounded-[14px] bg-nuit p-3 text-nuit-texte">
          {sous === "accords" ? props.couleurAccords
            : sous === "boutons" ? props.couleurBoutons
            : sous === "jeJoue" ? props.jeJoue.choix
            : sous === "notation" ? <ChoixNotation variante="fenetre" />
            : sous === "lecture" ? props.lecture
            : props.disposition}
        </div>
      </div>
    );
  } else {
    contenu = (
      <>
        {/* « Mode d'affichage : Pages », un bouton seul sans effet, retiré (F2 n° 10, 17/12/2026). */}
        {titre("appMusiciens.options.options")}
        <div className="flex gap-2">
          {props.deuxColonnes && tuile("deuxColonnes", "deuxColonnes", t("performance.twoColumns"), props.deuxColonnes.on, props.deuxColonnes.basculer)}
          {tuile("demiPage", "demiPage", t("performance.halfPage"), props.demi.on, props.demi.basculer)}
        </div>
        {/* Thème : les trois choix visibles (F2 n° 11 ; un seul bouton en changeait à chaque toucher sans les montrer). */}
        {titre("appMusiciens.options.theme")}
        <Pilule nuit remplit haut="h-[30px]" label={t("appMusiciens.options.theme")} choisie={props.theme} onChoix={props.choisirTheme}
          valeurs={(["clair", "sombre", "sepia"] as const).map((th) => ({ id: th, nom: t(`appMusiciens.options.themes.${th}`), donnees: { "data-option": `theme-${th}` } }))} />
        {titre("appMusiciens.options.vue")}
        <div role="radiogroup" className="flex gap-2">
          {tuile("played", "ordre", t("margeAffichage.ordreJoue"), props.ordre === "played", () => props.choisirOrdre("played"), false, "radio")}
          {tuile("unique", "unique", t("margeAffichage.ordreUnique"), props.ordre === "unique", () => props.choisirOrdre("unique"), false, "radio")}
          {tuile("structure", "structure", t("margeAffichage.ordreStructure"), props.ordre === "structure", () => props.choisirOrdre("structure"), false, "radio")}
        </div>
        {props.jianpu && (
          <Pilule nuit remplit haut="h-[30px]" label={t("appMusiciens.options.partition")} choisie={props.jianpu.on ? "jianpu" : "texte"} onChoix={(v) => props.jianpu!.set(v === "jianpu")}
            valeurs={(["texte", "jianpu"] as const).map((v) => ({ id: v, nom: v === "jianpu" ? "简谱" : t("appMusiciens.options.texte"), donnees: { "data-option": v } }))} />
        )}
        {titre("appMusiciens.options.contenu")}
        <div className="rounded-[14px] bg-nuit-groupe px-3 text-nuit-texte [&>div+div]:border-t [&>div+div]:border-white/10">
          {props.accords && ligne("accords", t("performance.chords"), props.accords)}
          {props.accordsToucher && ligne("accordsToucher", t("performance.accordsToucher"), props.accordsToucher)}
          {ligne("paroles", t("performance.lyrics"), props.paroles)}
          {props.pinyin && ligne("pinyin", t("performance.pinyin"), props.pinyin)}
          {props.notation && renvoi("notation", t("notationAccords.titre"), t(`notationAccords.${notationLue}`))}
          {props.lecture && renvoi("lecture", t("performance.partition"))}
          {renvoi("jeJoue", t("margeAffichage.jeJoue"), props.jeJoue.choisi)}
        </div>
        {titre("appMusiciens.options.couleurs")}
        <div className="flex gap-2">
          {props.couleurAccords && tuile("couleurAccords", "accords", t("appMusiciens.options.couleurAccords"), false, () => setSous("accords"), false, "button")}
          {tuile("couleurBoutons", "theme", t("appMusiciens.options.couleurBoutons"), false, () => setSous("boutons"), false, "button")}
          {tuile("style", "pages", t("appMusiciens.options.style"), false, () => setSous("style"), false, "button")}
        </div>
        <div className="mt-1 flex h-11 items-center justify-between rounded-[14px] bg-nuit-groupe px-2 text-nuit-texte">
          <button type="button" data-option="moins" onClick={props.taille.moins} disabled={props.taille.min} aria-label={t("performance.textSmaller")} className="h-9 w-12 touch-manipulation rounded-full text-sm font-bold disabled:opacity-35">A−</button>
          <b data-taille className="text-[14px] tabular-nums">{Math.round(props.taille.valeur * 100)} %</b>
          <button type="button" data-option="plus" onClick={props.taille.plus} disabled={props.taille.max} aria-label={t("performance.textLarger")} className="h-9 w-12 touch-manipulation rounded-full text-base font-bold disabled:opacity-35">A+</button>
        </div>
        <p className={`text-center text-xs ${sombre ? "text-nuit-texte" : "text-nuit"}`}>{t("margeAffichage.retenuCompte")}</p>
      </>
    );
  }

  return (
    <div
      ref={racine}
      tabIndex={-1}
      data-options-affichage
      inert={sort}
      role="dialog"
      aria-modal="true"
      aria-label={t("appMusiciens.ilots.options")}
      // Pas de `items-center` : sur un écran moins haut que la colonne (iPhone couché), le centrage rejetait le haut hors
      // de la zone qui défile, « Mode d'affichage » était inatteignable (§ 8 n° 8). La colonne se centre par ses marges.
      className={`fixed inset-0 z-[10001] flex overflow-y-auto outline-none overscroll-contain backdrop-blur-[30px] ${sort ? "voile-sort" : "voile-entre"} ${sombre ? "bg-black/55" : "bg-white/55"}`}
      style={{ paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "var(--sab)", paddingLeft: "var(--sal, 0px)", paddingRight: "var(--sar, 0px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onFermer(); }}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div ref={colonne} data-options-colonne className={`${sort ? "" : "popover-entre"} m-auto py-6 flex ${sous ? "w-[min(300px,calc(100vw-32px))]" : "w-[246px]"} flex-col gap-2 text-[11px] text-nuit-texte`}>
        {contenu}
      </div>
    </div>
  );
}

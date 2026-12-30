"use client";

// Feuille « Harmonie de ce chant » (H4, docs/spec-harmonie-accords.md). Elle
// s'ouvre depuis la page d'un chant et depuis une setlist : un bloc par passage
// (grille en chiffres, fonction, idées calculées puis idées de l'équipe), puis
// les idées sans passage, les idées écartées, le formulaire d'ajout et — dans
// une setlist — la transition vers le chant suivant. En mode louange (JV-5b) : posé par-dessus la page, ouvert depuis le nom d'une section.

import { Fragment, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PointeReact } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { TOUCHER_44 } from "@/lib/toucher44";
import { ChevronDown } from "lucide-react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { EnTeteFeuille } from "@/components/ui/en-tete-feuille";
import { Popover, PopoverAnchor, PopoverArrow, PopoverContent } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ChampSelect } from "@/components/ui/champ-select";
import { useStandaloneScrollLock } from "@/hooks/useStandaloneScrollLock";
import { compter } from "@/lib/usage";
import { useProfile } from "@/lib/firebase/users";
import { isAdminUser } from "@/lib/access";
import {
  ajouterIdee, ecarterSuggestion, getIdees, getRejets, modifierIdee,
  remettreSuggestion, suggestionsEcartees, supprimerIdee, type Idee, type Rejet,
} from "@/lib/firebase/harmonie";
import { apercuDuChangement, cinqPremieres, type Suggestion } from "@/lib/harmonie/suggestions";
import { harmonieDuChant, type AccordDuPassage, type Passage, type PassageAvecIdees } from "@/lib/harmonie/passages";
import { semitonesTo, transposeLabel } from "@/lib/transpose";
import { idDeSection } from "@/lib/setlist/sectionOrigins";
import { ficheDeLaTransition, transitionEntre } from "@/lib/harmonie/transitions";
import { modulationProposee, type ModulationProposee } from "@/lib/harmonie/modulation";
import { MODULATIONS, type Modulation } from "@/lib/harmonie/regles";
import { useCatalogue } from "@/lib/harmonie/useHarmonie";
import type { Endroit } from "@/lib/harmonie/motifs";
import { formatSectionName } from "@/lib/chordpro/parser";
import type { ChordProSection } from "@/types/chordPro";
import type { Fiche, Instrument } from "@/types/harmonie";
import { ParagrapheFiche, TON_DES_FICHES } from "@/components/harmonie/TexteFiche";
import { oublierDonneesDuChant } from "@/components/accords/LigneIci";
import { AccordTouchable } from "@/components/accords/AccordTouchable";
import { useOuvrirAccord } from "@/components/accords/AccordsProvider";
import { EchecLecture } from "@/components/layout/EchecLecture";
import { useNotationDuCompte } from "@/components/song/NotationAccordsProvider";
import { NotationAccordsContext } from "@/lib/notationAccords";
import { BoutonEcouter } from "@/components/harmonie/BoutonEcouter";
import { useTexteFiche } from "@/components/harmonie/AvisLangue";
import { usePrefixeMusiciens } from "@/lib/musiciens/prefixe";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Le chant : son slug sert de clé aux idées et aux refus. */
  slug: string;
  titre: string;
  sections: ChordProSection[];
  /** Tonalité jouée (celle de la setlist si elle en impose une). */
  tonalite: string;
  /** Tonalité d'origine du chant : les idées de l'équipe s'y enregistrent,
   *  pour se relire juste quel que soit le ton choisi par chacun. */
  tonaliteOrigine?: string;
  instrument: Instrument;
  /** Dans une setlist seulement : essayer l'idée dans Ma version, dans la
   *  section choisie — `changements` : un par endroit de cette section. */
  onEssayer?: (
    s: Suggestion,
    changements: { endroit: Endroit; apres: string[] }[],
    sectionNom: string,
  ) => void;
  /** Chant suivant de la setlist, pour la transition (lecture seule). */
  suivant?: { titre: string; tonalite: string };
  /** Poser une modulation sur la setlist — seulement pour qui peut la modifier. */
  onModuler?: (m: Modulation, prop: ModulationProposee) => void;
  /** Dans une setlist : sélecteur du chant lu. Les identifiants de section se
   *  répètent d'un chant à l'autre (« chorus-3-2 ») : « Montrer » cherche là. */
  portee?: string;
  /** « colonne » : à droite de la partition, sans voile (grand écran) ; « fenetre » : mode louange dès 768 px, une
   *  fenêtre ancrée au nom touché, comme le menu Setlist (`MenuLouange`) ; sinon la feuille du bas. */
  disposition?: "feuille" | "colonne" | "fenetre";
  /** Fenêtre : l'élément touché (nom ou étiquette de section) auquel elle s'accroche. */
  ancre?: HTMLElement | null;
  /** Colonne : où elle colle (page de setlist : sous son en-tête collant) ; sinon sous l'en-tête du site. */
  styleColonne?: CSSProperties;
  /** Page chant en colonne : le titre du chant est déjà à l'écran. */
  sansTitre?: boolean;
  /** H5-2 « Ici » : le passage à montrer (la clé change à chaque appui, pour redéfiler). */
  passage?: { uid: string; cle: number; /** L'idée nommée par « Ici » : sa carte est dépliée et visible. */ idee?: string; /** JV-5a : ouvert depuis le nom de la section : feuille à mi-hauteur (téléphone, tablette portrait). */ miHauteur?: boolean };
  /** JV-5b : posé par-dessus le mode louange (z au-dessus de lui ; sans « Montrer », la page paginée ne défile pas). */
  louange?: boolean;
  /** Setlist et mode louange (Timothée, 22/11/2026) : sans les idées de forme (intro reprise de la fin du refrain,
   *  tag) ni les montées de ton ; la page d'un chant les garde. */
  sansFormes?: boolean;
};

/** La section visée, dans le chant lu : d'abord son occurrence, sinon (structure
 *  modifiée dans la setlist, qui renumérote les occurrences) la première
 *  occurrence de la même section. */
function trouverLaSection(sectionUid: string, portee?: string): HTMLElement | null {
  // Toutes les sections sous la portée (une fusion mélangée enveloppe chaque
  // section de son chant à part).
  const sections = Array.from(
    document.querySelectorAll<HTMLElement>(portee ? `${portee} [data-section-uids]` : "[data-section-uids]"),
  );
  const uids = (el: HTMLElement) => (el.dataset.sectionUids ?? "").split(" ");
  return (
    sections.find((el) => uids(el).includes(sectionUid)) ??
    sections.find((el) => uids(el).some((u) => idDeSection(u) === idDeSection(sectionUid))) ??
    null
  );
}

/** Montre l'endroit visé dans la partition affichée derrière la feuille : les
 *  sections portent déjà `data-section-uids` (le sommaire s'en sert). La
 *  feuille se ferme, la section défile au centre et s'entoure un instant. */
function montrerLEndroit(endroit: Endroit, fermer: (() => void) | undefined, portee?: string) {
  const el = trouverLaSection(endroit.sectionUid, portee);
  if (!el) return;
  fermer?.();
  requestAnimationFrame(() => {
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("harmonie-surligne");
    setTimeout(() => el.classList.remove("harmonie-surligne"), 2500);
  });
}

/** Amène `el` au début (ou au centre) de la zone qui défile autour de lui, et d'elle seule. `scrollIntoView` faisait aussi
 *  défiler la page : la colonne est collante, son bloc n'atteint jamais le haut de l'écran, et la partition descendait de
 *  254 px à chaque nom de section touché (Timothée, 23/11/2026). */
function amenerDansSaZone(el: HTMLElement, bloc: "start" | "center", behavior: ScrollBehavior) {
  let zone = el.parentElement;
  while (zone && !/auto|scroll/.test(getComputedStyle(zone).overflowY)) zone = zone.parentElement;
  if (!zone) return;
  const e = el.getBoundingClientRect();
  const z = zone.getBoundingClientRect();
  const marge = bloc === "center" ? (z.height - e.height) / 2 : parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  zone.scrollTo({ top: zone.scrollTop + e.top - z.top - marge, behavior });
}

/** JV-5a : le nom de section touché monte en haut de la zone visible (sous la barre du haut), pour rester visible au-dessus de la feuille.
 *  Une section en bas d'un chant court ne peut pas monter : la page reçoit 50 dvh de marge basse tant que la feuille est ouverte
 *  (retirée par `HarmonieDuChant` à la fermeture). */
export function defilerSousLaBarre(el: HTMLElement | null | undefined) {
  if (!el) return;
  document.body.style.paddingBottom = "50dvh";
  el.style.scrollMarginTop = "calc(var(--nav-h, 0px) + 56px)";
  el.scrollIntoView({ block: "start", behavior: "auto" });
  el.style.scrollMarginTop = "";
}

export function HarmonieDuChant(props: Props) {
  const colonne = props.disposition === "colonne";
  const fenetre = props.disposition === "fenetre";
  useStandaloneScrollLock(props.open && !colonne && !fenetre);
  const { t } = useTranslation();
  const titreId = useId();
  // JV-5a : depuis le nom d'une section, la feuille s'ouvre à 50 % de l'écran (deux crans : 50 % et tout).
  const miHauteur = !!props.passage?.miHauteur;
  const [cran, setCran] = useState<number | string | null>(0.5);
  const cleOuverture = props.passage?.cle;
  const [ouvertureVue, setOuvertureVue] = useState({ open: props.open, cle: cleOuverture });
  if (ouvertureVue.open !== props.open || ouvertureVue.cle !== cleOuverture) {
    setOuvertureVue({ open: props.open, cle: cleOuverture });
    if (props.open) setCran(0.5);
  }
  // La marge basse posée par `defilerSousLaBarre` part avec la feuille.
  useEffect(() => { if (!props.open) document.body.style.paddingBottom = ""; }, [props.open]);
  if (colonne) {
    return props.open ? <Colonne {...props} titreId={titreId} /> : null;
  }
  if (fenetre) return <Fenetre {...props} titreId={titreId} />;
  return (
    <Drawer
      open={props.open}
      onOpenChange={(o) => !o && props.onClose()}
      {...(miHauteur ? { snapPoints: [0.5, 1], activeSnapPoint: cran, setActiveSnapPoint: setCran } : {})}
    >
      <DrawerContent
        // Mode louange : toute la largeur (centrée sur 672 px, la tablette portrait laissait voir des bouts de paroles coupés de chaque côté).
        className={`group/feuille ${miHauteur ? "h-dvh max-h-dvh" : "h-[67dvh] max-h-[67dvh]"}${props.louange ? " z-[10000]" : " md:max-w-2xl md:mx-auto"}`}
        overlayClassName={props.louange ? "z-[10000]" : undefined}
        data-idees-harmonie
        // Tirée en plein écran (cran 1) : la liste n'a plus de moitié sous l'écran, sa marge basse se réduit (BC-8).
        data-plein={miHauteur && cran === 1 ? "" : undefined}
        data-chant={props.slug}
        // BC-8, vu au simulateur (iPhone) : la fiche d'un accord touché dans une carte se pose par-dessus ; un toucher dedans
        // n'est pas « hors de la feuille ». Au doigt, Radix n'en juge qu'au clic : « Fermer » avait déjà retiré la fiche, et
        // la feuille des idées partait avec elle. Même garde que la fenêtre.
        onInteractOutside={(e) => { if ((e.target as HTMLElement | null)?.closest?.("[data-accord-panneau]")) e.preventDefault(); }}
      >
        <EnTeteFeuille Titre={DrawerTitle} titre={t("harmonie.titreChant")} onFermer={props.onClose} labelFermer={t("harmonie.fermer")} className="px-4 pb-3 pt-4" />
        {props.open && <Contenu {...props} />}
      </DrawerContent>
    </Drawer>
  );
}

/** Mode louange dès 768 px (Timothée, 13/11/2026 : « Fait une fenêtre comme pour les setlists dans le mode louange ») :
 *  le même popover que le menu Setlist (`MenuLouange`), accroché au nom ou à l'étiquette touchée ; il ne pousse ni ne
 *  coupe la partition. Toucher ailleurs ou Échap le ferme (`PerformanceMode`, `VoletHarmonieLouange`). */
function Fenetre(props: Props & { titreId: string }) {
  const { t } = useTranslation();
  const { fermer: fermerAccord } = useOuvrirAccord();
  const dernier = useRef(new DOMRect());
  // R4 : lus une fois par ouverture. `grand` : déplaçable ; `aCote` : à côté du texte de la section (sinon placement d'avant : sous le nom ou l'étiquette).
  const cleOuverture = props.passage?.cle;
  const { grand, aCote, hauteurMax } = useMemo(() => {
    const g = typeof window !== "undefined" && window.innerWidth >= 768;
    const cote = g && !!props.ancre?.closest("[data-section]");
    // À côté : hauteur bornée au bas de l'écran depuis le haut du nom (sinon Radix remonte la fenêtre pour qu'elle tienne) ; plancher 50 % de l'écran.
    const max = cote ? Math.max(window.innerHeight / 2, window.innerHeight - (props.ancre?.getBoundingClientRect().top ?? 0) - 16) : undefined;
    return { grand: g, aCote: cote, hauteurMax: max };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une fois par ouverture, comme `basse` dans VoletHarmonie
  }, [props.open, cleOuverture]);
  const ancre = useRef({
    getBoundingClientRect: () => {
      const el = props.ancre;
      if (el?.isConnected) dernier.current = aCote ? boiteAncre(el) : el.getBoundingClientRect();
      return dernier.current;
    },
  });
  // R4 : décalage posé en tirant l'en-tête (≥ 768 px) ; remis à zéro à chaque ouverture.
  const [decale, setDecale] = useState<{ x: number; y: number } | null>(null);
  const contenu = useRef<HTMLDivElement>(null);
  const enDeplacement = useRef(false);
  const cleVue = `${props.open}|${cleOuverture}`;
  const [cleDecale, setCleDecale] = useState(cleVue);
  if (cleDecale !== cleVue) { setCleDecale(cleVue); setDecale(null); }
  const tirer = (e: PointeReact<HTMLDivElement>) => {
    const el = contenu.current;
    if (!el || (e.button !== undefined && e.button > 0) || (e.target as HTMLElement).closest("button")) return;
    const r = el.getBoundingClientRect();
    const hautEntete = e.currentTarget.getBoundingClientRect().height;
    const { pointerId, clientX: px, clientY: py } = e;
    const [ox, oy] = [decale?.x ?? 0, decale?.y ?? 0];
    enDeplacement.current = true;
    // Écoute en capture : en mode louange, le relâchement d'un doigt n'arrive pas jusqu'à `window` en remontée
    // (sans elle, la fenêtre restait accrochée et suivait le doigt suivant, même posé dans son contenu).
    const bouge = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return;
      const dx = Math.min(Math.max(m.clientX - px, -r.left), window.innerWidth - r.right);
      const dy = Math.min(Math.max(m.clientY - py, -r.top), window.innerHeight - r.top - hautEntete);
      setDecale({ x: ox + dx, y: oy + dy });
    };
    const fin = (u: PointerEvent) => {
      if (u.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", bouge, true);
      window.removeEventListener("pointerup", fin, true);
      window.removeEventListener("pointercancel", fin, true);
      setTimeout(() => { enDeplacement.current = false; }, 0);
    };
    window.addEventListener("pointermove", bouge, true);
    window.addEventListener("pointerup", fin, true);
    window.addEventListener("pointercancel", fin, true);
    e.preventDefault();
  };
  return (
    <Popover open={props.open} onOpenChange={(o) => !o && props.onClose()}>
      <PopoverAnchor virtualRef={ancre} />
      <PopoverContent
        ref={contenu}
        aria-labelledby={props.titreId}
        side={aCote ? "right" : "bottom"}
        align="start"
        sideOffset={decale ? 15 : 6} // la flèche ôtée, Radix retire ses 9 px d'écart : on les rend pour que la fenêtre ne saute pas
        collisionPadding={{ top: aCote ? Math.max(8, (typeof document === "undefined" ? 0 : document.querySelector("[data-performance-mode] [data-barre-haut]")?.getBoundingClientRect().bottom ?? 0) + 8) : 8, left: 8, right: 8, bottom: 16 }}
        data-idees-harmonie
        data-harmonie-fenetre
        data-chant={props.slug}
        style={{ ...(decale ? { translate: `${decale.x}px ${decale.y}px` } : null), ...(hauteurMax ? { maxHeight: hauteurMax } : null) }}
        className="z-[10000] flex max-h-[calc(var(--radix-popover-content-available-height)-2px)] w-[min(26rem,calc(100vw-1rem))] flex-col border-border bg-background p-0 dark:bg-[hsl(var(--raised))] print:hidden"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => { e.preventDefault(); props.ancre?.focus({ preventScroll: true }); }}
        // Le panneau d'un accord touché dans une carte se pose à côté : le toucher ne ferme pas la fenêtre (BC-7a,
        // les idées ne se lisent plus que dans GCC Louange) ; Échap ferme d'abord ce panneau.
        onInteractOutside={(e) => { if (enDeplacement.current || (e.target as HTMLElement | null)?.closest?.("[data-accord-panneau]")) e.preventDefault(); }}
        onEscapeKeyDown={(e) => { if (document.querySelector("[data-accord-panneau]")) { e.preventDefault(); fermerAccord(); } }}
      >
        <div data-harmonie-entete onPointerDown={grand ? tirer : undefined} style={grand ? { touchAction: "none" } : undefined} className={grand ? "cursor-grab active:cursor-grabbing" : undefined}>
          <EnTeteFeuille titre={t("harmonie.titreChant")} titreId={props.titreId} onFermer={props.onClose} labelFermer={t("harmonie.fermer")} className="px-4 pb-2 pt-3" />
        </div>
        {props.open && <Contenu {...props} />}
        {!decale && <PopoverArrow width={18} height={9} className="fill-background stroke-border dark:fill-[hsl(var(--raised))]" />}
      </PopoverContent>
    </Popover>
  );
}

/** R4 : l'ancre de la fenêtre. Dans une section : la boîte de son TEXTE (bord droit = le plus à droite des nœuds de texte,
 *  pas la pleine largeur du bloc), haut aligné sur le nom touché, bord droit borné pour que la fenêtre se cale contre le
 *  bord de l'écran quand ni la droite ni la gauche ne suffisent. Étiquette d'un scan 简谱 (sans section) : le nom touché. */
function boiteAncre(el: HTMLElement): DOMRect {
  const nom = el.getBoundingClientRect();
  const section = el.closest("[data-section]");
  if (!section) return nom;
  let [gauche, droite] = [Infinity, -Infinity];
  const marche = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
  const r = document.createRange();
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    if (!n.textContent?.trim()) continue;
    r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (!b.width) continue;
    gauche = Math.min(gauche, b.left);
    droite = Math.max(droite, b.right);
  }
  if (gauche > droite) return nom;
  const [vw, largeur, marge] = [window.innerWidth, Math.min(416, window.innerWidth - 16), 15]; // marge = sideOffset 6 + flèche 9 (Radix les additionne)
  if (vw - 8 - droite - marge < largeur && gauche - 8 - marge < largeur) droite = vw - 8 - largeur - marge;
  gauche = Math.min(gauche, droite);
  return new DOMRect(gauche, nom.top, droite - gauche, nom.height);
}

/** La colonne de grand écran : collée sous l'en-tête, sans voile ni verrou de défilement. */
function Colonne(props: Props & { titreId: string }) {
  const { t } = useTranslation();
  const { fermerSansFocus } = useOuvrirAccord();
  // La bulle d'un accord ouverte se ferme à l'ouverture de la colonne, sans déplacer le focus.
  useEffect(() => fermerSansFocus(), [fermerSansFocus]);
  // Échap ferme la colonne où que soit le focus, sauf si un panneau d'accord ou un vrai dialogue est ouvert.
  const { onClose } = props;
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector("[data-accord-panneau], [role=dialog][aria-modal=true]")) return;
      onClose();
    };
    document.addEventListener("keydown", surTouche);
    return () => document.removeEventListener("keydown", surTouche);
  }, [onClose]);
  return (
    <aside
      id="harmonie-colonne"
      aria-labelledby={props.titreId}
      data-idees-harmonie
      data-harmonie-colonne
      data-chant={props.slug}
      style={props.styleColonne}
      className="colonne-harmonie sticky top-[var(--nav-h)] mt-[48px] flex h-[calc(100dvh-var(--nav-h)-48px)] w-[400px] shrink-0 flex-col border-l border-border bg-card print:hidden"
    >
      <EnTeteFeuille titre={t("harmonie.titreChant")} titreId={props.titreId} onFermer={props.onClose} labelFermer={t("harmonie.fermer")} className="px-4 pb-3 pt-4" />
      <Contenu {...props} />
    </aside>
  );
}

type Bloc = {
  p: PassageAvecIdees;
  /** Les uid des reprises repliées dans ce bloc (le sien en premier). */
  uids: string[];
  nom: string;
  n: number;
  idees: Suggestion[];
  equipe: Idee[];
};

/** La grille d'un passage : une ligne d'accords (lettres ou chiffres selon la préférence) et les accords à écouter. */
function grilleDuPassage(p: Passage) {
  const cle = (l: AccordDuPassage[]) => l.map((a) => a.chiffre).join(" ");
  if (p.boucle) {
    const suite = p.lignes.flat().filter((a, i, tous) => a.chiffre !== tous[i - 1]?.chiffre).slice(0, p.resume.length);
    return { lignes: [suite.map((a) => a.texte)] };
  }
  const uniques = p.lignes.filter((l, i) => i === 0 || cle(l) !== cle(p.lignes[i - 1]));
  return { lignes: uniques.map((l) => l.map((a) => a.texte)) };
}

function Contenu({ slug, titre, sections, tonalite, tonaliteOrigine, instrument, onEssayer, suivant, onModuler, onClose, portee, disposition, sansTitre, passage, louange, sansFormes }: Props) {
  const { t } = useTranslation();
  const prefixe = usePrefixeMusiciens();
  const texteFiche = useTexteFiche();
  const { user, profile } = useProfile();
  const { fiches, chargement, echec: catalogueNonLu, relire: relireCatalogue } = useCatalogue();
  const notation = useNotationDuCompte();
  const notationCtx = useMemo(() => ({ notation, tonalite }), [notation, tonalite]);
  // Nombre de réponses (réussies ou non) de getRejets et getIdees : 2 = tout est là.
  const [recus, setRecus] = useState(0);
  const [rejets, setRejets] = useState<Rejet[]>([]);
  const [idees, setIdees] = useState<Idee[]>([]);
  // Les passages dont « Voir plus » est ouvert.
  const [deplies, setDeplies] = useState<string[]>([]);

  // Une lecture refusée ne dit pas « aucune idée » : elle se dit, et se relit.
  const [nonLu, setNonLu] = useState(false);
  const rejetsNonLus = useRef(false);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let vivant = true;
    rejetsNonLus.current = false;
    const rate = () => { if (vivant) setNonLu(true); };
    getRejets(slug).then((r) => vivant && setRejets(r)).catch(() => { rejetsNonLus.current = true; rate(); }).finally(() => vivant && setRecus((n) => n + 1));
    getIdees(slug).then((i) => vivant && setIdees(i)).catch(rate).finally(() => vivant && setRecus((n) => n + 1));
    return () => { vivant = false; };
  }, [slug, essai]);

  const { passages, sansPassage } = useMemo(
    () => harmonieDuChant(sections, tonalite, fiches, suggestionsEcartees(rejets), idees, sansFormes),
    [sections, tonalite, fiches, rejets, idees, sansFormes],
  );
  // Un bloc par passage ; les reprises d'une même section se replient dans le premier.
  const blocs = useMemo(() => {
    const parId = new Map<string, Bloc>();
    const sortie: Bloc[] = [];
    for (const p of passages) {
      const section = sections.find((x) => x.uid === p.uid);
      const b = parId.get(idDeSection(p.uid));
      if (!b) {
        const nouveau = { p, uids: [p.uid], nom: section ? formatSectionName(section, t) : p.nom, n: 1, idees: [...p.idees], equipe: [...p.ideesEquipe] };
        parId.set(idDeSection(p.uid), nouveau);
        sortie.push(nouveau);
        continue;
      }
      b.n++;
      b.uids.push(p.uid);
      for (const s of p.idees) if (!b.idees.some((x) => x.fiche.id === s.fiche.id)) b.idees.push(s);
      b.equipe.push(...p.ideesEquipe);
    }
    return sortie;
  }, [passages, sections, t]);

  // « Ici » : le bloc du passage défile, s'entoure 2,5 s et prend le focus. Il peut ne pas être encore là (feuille qui s'ouvre) : on réessaie ~1 s.
  // Il ne défile qu'une fois fiches, refus et idées arrivés : les blocs au-dessus grandissent sinon et repoussent la cible.
  const cle = passage?.cle;
  const uidPassage = passage?.uid;
  const ideePassage = passage?.idee;
  const charge = recus >= 2 && !chargement;
  const cleTraitee = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (cle === undefined || !uidPassage || !charge || cleTraitee.current === cle) return;
    cleTraitee.current = cle;
    const debut = performance.now();
    let image = 0;
    let fin: ReturnType<typeof setTimeout> | undefined;
    let arret: (() => void) | undefined;
    const chercher = () => {
      const el = [...document.querySelectorAll<HTMLElement>("[data-passage-uids]")].find((b) => {
        const uids = (b.dataset.passageUids ?? "").split(" ");
        return uids.includes(uidPassage) || uids.some((u) => idDeSection(u) === idDeSection(uidPassage));
      });
      if (!el) {
        if (performance.now() - debut < 1000) image = requestAnimationFrame(chercher);
        return;
      }
      // La carte de l'idée : si elle est sous « Voir plus », on déplie le bloc et on la guette (rendu suivant, ~1 s au plus).
      const carte = ideePassage ? el.querySelector<HTMLElement>(`[data-suggestion="${CSS.escape(ideePassage)}"], [data-idee="${CSS.escape(ideePassage)}"]`) : null;
      if (ideePassage && !carte && performance.now() - debut < 1000) {
        const u = el.dataset.passage;
        if (u) setDeplies((d) => (d.includes(u) ? d : [...d, u]));
        image = requestAnimationFrame(chercher);
        return;
      }
      amenerDansSaZone(el, "start", window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
      el.classList.add("harmonie-surligne");
      el.focus({ preventScroll: true });
      fin = setTimeout(() => el.classList.remove("harmonie-surligne"), 2500);
      // Tant que le contenu change de taille (1,5 s : feuille qui finit de s'ouvrir, blocs qui grandissent), le bloc est recalé ;
      // un geste de l'utilisateur dans la zone arrête tout.
      const liste = el.parentElement;
      const zone = liste?.parentElement;
      if (liste && zone) {
        // Le bloc d'abord ; la carte de l'idée ensuite, si elle n'est pas entièrement dans la zone.
        const recaler = () => {
          amenerDansSaZone(el, "start", "auto");
          if (!carte) return;
          const c = carte.getBoundingClientRect();
          const z = zone.getBoundingClientRect();
          if (c.top < z.top || c.bottom > z.bottom) amenerDansSaZone(carte, "center", "auto");
        };
        const obs = new ResizeObserver(recaler);
        const gestes = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
        const minuteur = setTimeout(() => arret?.(), 1500);
        arret = () => {
          obs.disconnect();
          clearTimeout(minuteur);
          gestes.forEach((g) => zone.removeEventListener(g, arret!));
          arret = undefined;
        };
        obs.observe(liste);
        recaler();
        gestes.forEach((g) => zone.addEventListener(g, arret!, { passive: true }));
      }
    };
    chercher();
    return () => { cancelAnimationFrame(image); clearTimeout(fin); arret?.(); };
  }, [cle, uidPassage, ideePassage, charge]);

  // Les refus, rangés par fiche (un refus par section couverte, dans Firestore).
  const lignesEcartees = useMemo(() => {
    const parFiche = new Map<string, Rejet[]>();
    for (const r of rejets) {
      const id = r.suggestion.split("__")[0];
      parFiche.set(id, [...(parFiche.get(id) ?? []), r]);
    }
    return [...parFiche].map(([id, rs]) => ({ cle: id, nom: ((f) => (f ? texteFiche(f).nom : id))(fiches.find((f) => f.id === id)), rejets: rs }));
  }, [rejets, fiches, texteFiche]);

  const nom = profile ? `${profile.firstName} ${profile.lastName}`.trim() || profile.email : user?.email ?? "";

  const geste = useGeste(slug);
  async function ecarter(s: Suggestion) {
    if (!user) return;
    // Un refus par section où la fiche s'applique, dans tout le chant : le format des refus ne change pas.
    const ids = passages.flatMap((p) => p.idees).filter((x) => x.fiche.id === s.fiche.id).map((x) => x.id);
    await geste.lancer(
      () => Promise.all(ids.map((id) => ecarterSuggestion(slug, id, { uid: user.uid, auteur: nom }))),
      () => compter("cmd.harmonie.suggestion"),
      async () => setRejets(await getRejets(slug)),
    );
  }

  const transition = suivant ? transitionEntre(tonalite, suivant.tonalite) : null;
  const ficheTransition = transition ? ficheDeLaTransition(transition, fiches) : undefined;
  const dernierAccord = passages.flatMap((p) => p.lignes.flat()).at(-1)?.texte;
  const suiteJouee = suivant && transition ? [dernierAccord, transition.approche, suivant.tonalite].filter((a): a is string => !!a) : [];

  const equipe = useEquipe({
    slug, idees, instrument, tonalite, tonaliteOrigine: tonaliteOrigine ?? tonalite,
    moi: user ? { uid: user.uid, nom } : null, admin: isAdminUser(user),
    recharger: async () => { setIdees(await getIdees(slug)); setNonLu(rejetsNonLus.current); }, geste,
  });

  const modulations = onModuler && !sansFormes
    ? MODULATIONS.flatMap((m) => {
        const prop = modulationProposee(sections, tonalite, m);
        const fiche = fiches.find((f) => f.id === m.fiche);
        return prop && fiche ? [{ m, prop, fiche }] : [];
      })
    : [];
  const carteModulation = ({ m, prop, fiche }: (typeof modulations)[number]) => (
    <li key={m.fiche} className="rounded-xl bg-card p-3" data-modulation={m.fiche}>
      <Link href={`${prefixe}/harmonie/${fiche.id}`} lang={texteFiche(fiche).lang} className="font-semibold underline-offset-4 hover:underline">
        {texteFiche(fiche).nom}
      </Link>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {t("harmonie.modulation.ou", { section: prop.sectionNom, ton: prop.tonaliteCible })}
        {prop.approche.length > 0 && (
          <>
            {" · "}
            <span className="font-chord font-semibold"><AccordTouchable etiquette={prop.approche.join(" – ")} visible /></span>
          </>
        )}
      </p>
      <Button size="sm" className="mt-2" onClick={() => onModuler?.(m, prop)}>
        {t("harmonie.appliquer")}
      </Button>
    </li>
  );
  const blocsDeModulation = (b: Bloc) => modulations.filter((x) => b.uids.includes(x.prop.sectionUid));
  // Une modulation dont la section n'a pas de bloc (cas limite) : en bas.
  const modulationsLibres = modulations.filter((x) => !blocs.some((b) => b.uids.includes(x.prop.sectionUid)));
  const titreModulation = (
    <h4 className="mb-1.5 text-sm font-semibold text-muted-foreground">{t("harmonie.modulation.titre")}</h4>
  );

  return (
    <NotationAccordsContext.Provider value={notationCtx}>
    {/* JV-5a : feuille à mi-hauteur, pleine hauteur sous l'écran : 50 dvh de marge pour que le dernier bloc monte en haut,
        plus la zone sûre du bas (BC-7, simulateur : le dernier bouton finissait sous la barre d'accueil de l'iPhone).
        BC-8, simulateur : tirée en plein écran (`data-plein`), plus rien n'est sous l'écran et ces 50 dvh laissaient la
        moitié basse vide ; la marge se réduit au rythme de la feuille qui monte (même durée, même courbe que vaul), pour
        que le bas de la liste ne saute pas. Point 8 : 0,75 rem d'air en plus à mi-hauteur, pour un bouton qui finit la liste
        (« Ajouter une idée », au ras de la zone sûre sur l'iPhone 17e). */}
    <div className={`min-h-0 overflow-y-auto overscroll-contain px-4 ${passage?.miHauteur && disposition !== "colonne" ? "pb-[calc(50dvh+0.75rem+env(safe-area-inset-bottom))] transition-[padding] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-data-[plein]/feuille:pb-[calc(2rem+env(safe-area-inset-bottom))] motion-reduce:transition-none" : "pb-8"}`}>
      {/* Collé en haut de la zone qui défile : le geste raté a pu se faire loin dans la liste. */}
      {geste.echec && <p role="alert" className="sticky top-0 z-10 mb-3 rounded-xl bg-card px-3 py-2 text-sm text-destructive">{t("harmonie.nonEnregistre")}</p>}
      {(nonLu || catalogueNonLu) && (
        <EchecLecture className="mb-3" reessayer={() => { if (nonLu) { setNonLu(false); setEssai((n) => n + 1); } if (catalogueNonLu) relireCatalogue(); }} />
      )}
      {!sansTitre && <p className="mb-3 text-sm text-muted-foreground">{titre}</p>}
      {blocs.some((b) => b.idees.length > 0) && (
        <p className="-mt-1 mb-3">
          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-xs text-muted-foreground">{t("harmonie.aVerifier")}</span>
        </p>
      )}

      <div className="space-y-5">
        {blocs.map((b) => {
          const { p } = b;
          const { lignes } = grilleDuPassage(p);
          const { premieres, suite } = cinqPremieres(b.idees, instrument, 3);
          const montrees = deplies.includes(p.uid) ? [...premieres, ...suite] : premieres;
          const dernier = p.lignes.at(-1)?.at(-1);
          const x = dernier?.chiffre;
          const modulationsDuBloc = blocsDeModulation(b);
          return (
            <section
              key={p.uid}
              data-passage={p.uid}
              data-passage-uids={b.uids.join(" ")}
              tabIndex={-1}
              className="sec-rail scroll-mt-2"
              style={{ "--sec-c": `var(--sec-${p.type}, var(--sec-other))` } as CSSProperties}
            >
              <h3 className="text-base font-semibold">
                {b.nom}
                {b.n > 1 && ` ×${b.n}`}
              </h3>
              {lignes.length > 0 && (
                <p className="mt-1 text-base">
                  <span className="font-chord font-semibold text-[var(--chord-color)]">
                    {lignes.map((l, i) => (
                      <span key={i}>
                        {i > 0 && " · "}
                        <AccordTouchable etiquette={l.join(" – ")} visible variante="nu" />
                      </span>
                    ))}
                  </span>
                  {p.boucle && <span className="ml-2 text-sm text-muted-foreground">{t("harmonie.boucle")}</span>}
                </p>
              )}
              <p className="mt-1 text-sm text-muted-foreground">
                {t(`harmonie.fonction.${{ repos: "repos", "vers-refrain": "versRefrain", suspens: "suspens", "sans-accords": "sansAccords" }[p.fonction]}`, { x })}
              </p>
              {lignes.length > 0 && <BoutonEcouter className="mt-2" accords={lignes.flat()} />}

              {montrees.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {montrees.map((s) => {
                    const apercu = apercuDuChangement(s, tonalite);
                    const changements = s.endroits.flatMap((endroit) => {
                      const a = apercuDuChangement(s, tonalite, endroit);
                      return a ? [{ endroit, apres: a.apresListe }] : [];
                    });
                    return (
                      <li key={s.id} className="rounded-xl bg-card p-3" data-suggestion={s.id}>
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <Link href={`${prefixe}/harmonie/${s.fiche.id}`} lang={texteFiche(s.fiche).lang} className="text-sm font-semibold underline-offset-4 hover:underline">
                            {texteFiche(s.fiche).nom}
                          </Link>
                        </div>
                        {/* Ressenti et usage de la fiche (Timothée, 22/11/2026 : des étiquettes pour choisir une idée), sous le nom. */}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {[...s.fiche.ressentis.map((x) => t(`harmonie.ressenti.${x}`)), ...s.fiche.usages.map((x) => t(`harmonie.usage.${x}`))].map((e) => (
                            <span key={e} data-etiquette-idee="" className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">{e}</span>
                          ))}
                        </div>
                        {apercu ? (
                          // Timothée (13/11/2026) : on distinguait mal l'ancienne progression de la nouvelle. L'ancienne en gris,
                          // la nouvelle dans la couleur des accords, « avant » et « après » au-dessus.
                          <p className="mt-1.5 flex flex-wrap items-end gap-x-1.5 gap-y-1 text-base" data-avant-apres>
                            <span className="inline-flex flex-col items-start" data-avant>
                              <span className="text-xs text-muted-foreground">{t("harmonie.avant")}</span>
                              <span className="font-chord font-semibold !text-[hsl(var(--foreground)/0.7)]"><AccordTouchable etiquette={apercu.avant} visible /></span>
                            </span>
                            <span className="pb-0.5 text-muted-foreground" aria-hidden>→</span>
                            <span className="inline-flex flex-col items-start" data-apres>
                              <span className="text-xs text-muted-foreground">{t("harmonie.apres")}</span>
                              <span className="font-chord font-semibold"><AccordTouchable etiquette={apercu.apres} visible /></span>
                            </span>
                          </p>
                        ) : (
                          // Les idées sans remplacement d'accords (tag, intro absente)
                          // disent ce qu'elles proposent, avec les mots de la fiche.
                          texteFiche(s.fiche).avantApres && (
                            <ParagrapheFiche
                              className="mt-1.5 text-base text-muted-foreground"
                              texte={texteFiche(s.fiche).avantApres!}
                              lang={texteFiche(s.fiche).avantApres === s.fiche.avantApres ? "fr" : undefined}
                              demiTons={semitonesTo(TON_DES_FICHES, tonalite)}
                              tonalite={tonalite}
                            />
                          )
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {!louange && (
                            <Button variant="secondary" size="sm" onClick={() => montrerLEndroit(s.endroits[0], disposition === "colonne" ? undefined : onClose, portee)}>
                              {t("harmonie.montrer")}
                            </Button>
                          )}
                          {onEssayer && apercu && (
                            <Button size="sm" onClick={() => onEssayer(s, changements, b.nom)}>
                              {t("harmonie.essayer")}
                            </Button>
                          )}
                          {apercu && <BoutonEcouter avant={s.endroits[0].accords} apres={apercu.apresListe} />}
                          <button
                            type="button"
                            disabled={geste.enCours}
                            onClick={() => void ecarter(s)}
                            className={`${TOUCHER_44} ml-auto text-xs text-muted-foreground no-underline hover:underline`}
                          >
                            {t("harmonie.neMarchePas")}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {!deplies.includes(p.uid) && suite.length > 0 && (
                <Button variant="secondary" size="sm" className={`${TOUCHER_44} mt-2`} onClick={() => setDeplies((d) => [...d, p.uid])}>
                  {t("harmonie.voirPlus")}
                </Button>
              )}
              {b.equipe.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {b.equipe.map((i) => <CarteIdee key={i.id} i={i} fiches={fiches} eq={equipe} />)}
                </ul>
              )}
              {modulationsDuBloc.length > 0 && (
                <div className="mt-3">
                  {titreModulation}
                  <ul className="space-y-2">{modulationsDuBloc.map(carteModulation)}</ul>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {modulationsLibres.length > 0 && (
        <section className="mt-5">
          {titreModulation}
          <ul className="space-y-2">{modulationsLibres.map(carteModulation)}</ul>
        </section>
      )}

      <section className="mt-5">
        <h3 className="mb-1.5 text-sm font-semibold text-muted-foreground">{t("harmonie.idee.titre")}</h3>
        {sansPassage.length === 0 && !equipe.ouvert && !nonLu && (
          <p className="rounded-xl bg-card px-3 py-2.5 text-sm text-muted-foreground">{t("harmonie.idee.aucune")}</p>
        )}
        <ul className="space-y-2">
          {sansPassage.map((i) => <CarteIdee key={i.id} i={i} fiches={fiches} eq={equipe} />)}
        </ul>
      </section>

      {lignesEcartees.length > 0 && (
        <details className="group mt-4">
          {/* Chevron du site au lieu du triangle du navigateur (retouche du 08/11/2026). */}
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
            {t("harmonie.ecartees", { count: lignesEcartees.length })}
            <ChevronDown aria-hidden className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <ul className="mt-2 space-y-1.5">
            {lignesEcartees.map((ligne) => {
              // Qui a écarté l'idée (une fois chacun).
              const auteurs = [...new Set(ligne.rejets.map((r) => r.auteur).filter(Boolean))];
              return (
                <li key={ligne.cle} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">
                    {/* Quelle idée, et qui l'a écartée. */}
                    {ligne.nom}
                    {auteurs.length > 0 && ` · ${auteurs.join(", ")}`}
                  </span>
                  {(isAdminUser(user) || ligne.rejets.every((r) => r.uid === user?.uid)) && (
                    <button
                      type="button"
                      className="shrink-0 underline underline-offset-4"
                      disabled={geste.enCours}
                      onClick={() => void geste.lancer(
                        () => Promise.all(ligne.rejets.map((r) => remettreSuggestion(slug, r.suggestion))),
                        () => compter("cmd.harmonie.suggestion"),
                        async () => setRejets(await getRejets(slug)),
                      )}
                    >
                      {t("harmonie.remettre")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <FormulaireIdee eq={equipe} fiches={fiches} passages={blocs.map((b) => ({ uid: b.p.uid, nom: b.nom }))} />

      {transition && suivant && (
        <section className="mt-5">
          <h3 className="mb-1.5 text-sm font-semibold text-muted-foreground">{t("harmonie.transition.titre")}</h3>
          <div className="rounded-xl bg-card p-3">
            <p className="text-base">
              {ficheTransition ? (
                <Link href={`${prefixe}/harmonie/${ficheTransition.id}`} lang={texteFiche(ficheTransition).lang} className="font-semibold underline-offset-4 hover:underline">
                  {texteFiche(ficheTransition).nom}
                </Link>
              ) : (
                t("harmonie.transition.titre")
              )}
            </p>
            {/* Dans l'ordre joué : le dernier accord du chant, l'approche s'il y en a, le 1 du chant suivant. */}
            <p className="mt-1 font-chord text-base font-semibold">
              {suiteJouee.map((a, i) => (
                <Fragment key={i}>
                  {i > 0 && <span className="mx-1.5 font-sans font-normal text-muted-foreground">→</span>}
                  <AccordTouchable etiquette={a} visible />
                </Fragment>
              ))}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">{suivant.titre} · {suivant.tonalite}</p>
            <BoutonEcouter className="mt-2" accords={suiteJouee} />
          </div>
        </section>
      )}
    </div>
    </NotationAccordsContext.Provider>
  );
}

/** Une écriture de la porte Harmonie à la fois (un second toucher est ignoré) ; un refus ou une coupure se dit. La relecture
 *  ratée ne passe pas pour un échec : l'écriture est faite. Les données gardées pour « Ici » sont relues ensuite. */
function useGeste(slug: string) {
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState(false);
  const verrou = useRef(false);
  async function lancer(ecrire: () => Promise<unknown>, reussi: () => void, relire: () => Promise<void>) {
    if (verrou.current) return;
    verrou.current = true;
    setEnCours(true);
    setEchec(false);
    try {
      await ecrire();
      reussi();
      oublierDonneesDuChant(slug);
      await relire().catch(() => { /* la prochaine lecture le montrera */ });
    } catch {
      oublierDonneesDuChant(slug);
      setEchec(true);
      await relire().catch(() => {}); // une partie a pu passer : l'écran montre ce que la base dit
    } finally {
      verrou.current = false;
      setEnCours(false);
    }
  }
  return { enCours, echec, lancer };
}
type Geste = ReturnType<typeof useGeste>;

type Equipe = ReturnType<typeof useEquipe>;

/** Ce qui est tapé dans le formulaire, gardé tant que l'app reste ouverte : toucher la partition ou Échap ferme le volet,
 *  la saisie revient à la réouverture. Par compte, chant et tonalité lue (les accords s'y écrivent). */
type Brouillon = { edite: string | null; texte: string; avant: string; apres: string; fiche: string; passage: string };
const VIDE: Brouillon = { edite: null, texte: "", avant: "", apres: "", fiche: "", passage: "" };
const brouillons = new Map<string, Brouillon>();

/** L'état des idées de l'équipe (H3) : la liste vit dans les passages, le
 *  formulaire en bas ; les deux partagent cet état. */
function useEquipe({
  slug, idees, instrument, tonalite, tonaliteOrigine, moi, admin, recharger, geste,
}: {
  slug: string;
  idees: Idee[];
  instrument: Instrument;
  tonalite: string;
  tonaliteOrigine: string;
  moi: { uid: string; nom: string } | null;
  admin: boolean;
  recharger: () => Promise<void>;
  geste: Geste;
}) {
  const cleBrouillon = `${moi?.uid ?? ""}|${slug}|${tonalite}`;
  const [ouvert, setOuvert] = useState(false);
  const [edite, setEdite] = useState<string | null>(null);
  const [texte, setTexte] = useState("");
  const [avant, setAvant] = useState("");
  const [apres, setApres] = useState("");
  const [fiche, setFiche] = useState("");
  const [passage, setPassage] = useState("");
  const poser = (b: Brouillon) => {
    setOuvert(true); setEdite(b.edite); setTexte(b.texte); setAvant(b.avant); setApres(b.apres); setFiche(b.fiche); setPassage(b.passage);
  };
  // Le compte arrive après le premier rendu : le brouillon se reprend quand sa clé est connue.
  const [cleReprise, setCleReprise] = useState<string | null>(null);
  if (moi && cleReprise !== cleBrouillon) {
    setCleReprise(cleBrouillon);
    const garde = brouillons.get(cleBrouillon);
    if (garde && !ouvert) poser(garde); // la tonalité change sous une saisie : elle reste
  }
  // Les accords s'écrivent dans la tonalité qu'on lit, et se rangent dans
  // celle du chant : l'idée reste juste pour qui le lit autrement.
  const versOrigine = semitonesTo(tonalite, tonaliteOrigine);
  const versLue = semitonesTo(tonaliteOrigine, tonalite);
  const lire = (accords?: string) =>
    accords && versLue ? transposeLabel(accords, versLue, tonalite) : accords ?? "";

  // Le formulaire tel que l'idée modifiée (ou un ajout vide) le remplit : différent, c'est une saisie à garder.
  const remplir = (i: Idee): Brouillon => ({ edite: i.id, texte: i.texte, avant: lire(i.avant), apres: lire(i.apres), fiche: i.ficheId ?? "", passage: i.passage ?? "" });
  const source = edite ? idees.find((i) => i.id === edite) : undefined;
  const depart = source ? remplir(source) : VIDE;
  const enCours = ouvert && [texte !== depart.texte, avant !== depart.avant, apres !== depart.apres, fiche !== depart.fiche, passage !== depart.passage].some(Boolean);
  useEffect(() => {
    if (enCours) brouillons.set(cleBrouillon, { edite, texte, avant, apres, fiche, passage });
    // Idées pas encore relues : le brouillon d'une modification attend la sienne.
    else if (!edite || source) brouillons.delete(cleBrouillon);
  }, [cleBrouillon, enCours, source, edite, texte, avant, apres, fiche, passage]);
  const modifier = (i: Idee) => poser(remplir(i));

  // « nouveau » tant que ce compte ne les a pas vues sur cet appareil.
  const cleVues = moi ? `harmonie-vues-${moi.uid}` : "";
  const [vues, setVues] = useState<string[]>([]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu une fois après le montage et figé : l'effet suivant réécrit le stockage
    try { setVues(JSON.parse(localStorage.getItem(cleVues) ?? "[]") as string[]); } catch { /* ignore */ }
  }, [cleVues]);
  useEffect(() => {
    if (!idees.length || !cleVues) return;
    // En plus de celles des autres chants, déjà vues.
    try {
      const deja = JSON.parse(localStorage.getItem(cleVues) ?? "[]") as string[];
      localStorage.setItem(cleVues, JSON.stringify([...new Set([...deja, ...idees.map((i) => i.id)])]));
    } catch { /* ignore */ }
  }, [idees, cleVues]);

  function reinitialiser() {
    setOuvert(false); setEdite(null); setTexte(""); setAvant(""); setApres(""); setFiche(""); setPassage("");
  }

  async function enregistrer(passages: { uid: string; nom: string }[]) {
    if (!moi || !texte.trim()) return;
    // Accords laissés tels qu'ils s'affichaient : l'idée garde son écriture (« Db7 »), sans aller et retour de transposition.
    const range = (accords: string, origine?: string) =>
      origine && accords === lire(origine) ? origine : accords.trim() && versOrigine ? transposeLabel(accords.trim(), versOrigine, tonaliteOrigine) : accords.trim();
    // L'uid d'origine reste si le choix n'a pas changé (une reprise repliée garde le sien).
    const choisi = passage ? passages.find((p) => p.uid === passage || idDeSection(p.uid) === idDeSection(passage)) : undefined;
    const values = {
      texte: texte.trim(), avant: range(avant, source?.avant), apres: range(apres, source?.apres), ficheId: fiche,
      passage: choisi ? passage : "", passageNom: choisi?.nom ?? "",
    };
    await geste.lancer(
      () => (edite ? modifierIdee(slug, edite, values) : ajouterIdee(slug, values, { uid: moi.uid, auteur: moi.nom, instrument })),
      () => { compter(edite ? "cmd.harmonie.idee.modifier" : "cmd.harmonie.idee.ajouter"); reinitialiser(); },
      recharger,
    );
  }

  return {
    slug, moi, admin, recharger, geste, ouvert, setOuvert, edite, setEdite, texte, setTexte, avant, setAvant, apres, setApres,
    fiche, setFiche, passage, setPassage, vues, lire, reinitialiser, enregistrer, enCours, modifier,
  };
}

/** Une idée écrite par l'équipe. */
function CarteIdee({ i, fiches, eq }: { i: Idee; fiches: Fiche[]; eq: Equipe }) {
  const { t } = useTranslation();
  const prefixe = usePrefixeMusiciens();
  const texteFiche = useTexteFiche();
  const { moi, lire } = eq;
  // Une idée à moitié écrite ne se remplace pas sans le dire.
  const [confirme, setConfirme] = useState(false);
  return (
    <li className="rounded-xl bg-card p-3" data-idee={i.id}>
      <p className="text-base">{i.texte}</p>
      {(i.avant || i.apres) && (
        <p className="mt-1 text-base">
          <span className="font-chord font-semibold"><AccordTouchable etiquette={lire(i.avant)} visible /></span>
          <span className="mx-1.5 text-muted-foreground">→</span>
          <span className="font-chord font-semibold"><AccordTouchable etiquette={lire(i.apres)} visible /></span>
        </p>
      )}
      {i.ficheId && fiches.some((f) => f.id === i.ficheId) && (
        <Link href={`${prefixe}/harmonie/${i.ficheId}`} lang={texteFiche(fiches.find((f) => f.id === i.ficheId)!).lang} className="mt-0.5 block text-sm underline underline-offset-4">
          {texteFiche(fiches.find((f) => f.id === i.ficheId)!).nom}
        </Link>
      )}
      <p className="mt-1 text-sm text-muted-foreground">
        {i.auteur}
        {i.instrument && ` · ${t(`harmonie.instrument.${i.instrument}`)}`}
        {!eq.vues.includes(i.id) && (
          <span className="ml-2 rounded-full bg-secondary px-1.5 py-0.5 text-xs">{t("harmonie.nouveau")}</span>
        )}
      </p>
      {(i.uid === moi?.uid || eq.admin) && (
        <div className="mt-2 flex gap-3 text-sm">
          {i.uid === moi?.uid && (
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => { if (eq.enCours) setConfirme(true); else eq.modifier(i); }}
            >
              {t("harmonie.idee.modifier")}
            </button>
          )}
          <button
            type="button"
            className="text-destructive underline underline-offset-4"
            disabled={eq.geste.enCours}
            onClick={() => void eq.geste.lancer(() => supprimerIdee(eq.slug, i.id), () => compter("cmd.harmonie.idee.supprimer"), eq.recharger)}
          >
            {t("harmonie.idee.supprimer")}
          </button>
        </div>
      )}
      {confirme && eq.enCours && (
        <div role="alert" className="mt-2 rounded-lg bg-secondary px-3 py-2 text-sm">
          <p>{t("harmonie.idee.remplacerSaisie")}</p>
          <div className="mt-1 flex flex-wrap gap-x-4">
            <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => setConfirme(false)}>{t("harmonie.idee.garderSaisie")}</button>
            <button type="button" className="min-h-11 text-destructive underline underline-offset-4" onClick={() => { setConfirme(false); eq.modifier(i); }}>{t("harmonie.idee.remplacer")}</button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Le formulaire d'ajout (ou de modification) d'une idée, avec son passage. */
function FormulaireIdee({ eq, fiches, passages }: { eq: Equipe; fiches: Fiche[]; passages: { uid: string; nom: string }[] }) {
  const { t } = useTranslation();
  const texteFiche = useTexteFiche();
  return eq.ouvert ? (
    <div className="mt-2 space-y-2 rounded-xl bg-card p-3">
      <textarea
        value={eq.texte}
        onChange={(e) => eq.setTexte(e.target.value)}
        placeholder={t("harmonie.idee.texte")}
        aria-label={t("harmonie.idee.texte")}
        rows={2}
        className="w-full rounded-lg bg-secondary px-3 py-2 text-base"
      />
      <div className="flex gap-2">
        <input
          value={eq.avant}
          onChange={(e) => eq.setAvant(e.target.value)}
          placeholder={t("harmonie.idee.avant")}
          aria-label={t("harmonie.idee.avant")}
          className="h-10 min-w-0 flex-1 rounded-lg bg-secondary px-3 text-base"
        />
        <input
          value={eq.apres}
          onChange={(e) => eq.setApres(e.target.value)}
          placeholder={t("harmonie.idee.apres")}
          aria-label={t("harmonie.idee.apres")}
          className="h-10 min-w-0 flex-1 rounded-lg bg-secondary px-3 text-base"
        />
      </div>
      <ChampSelect
        value={passages.find((p) => idDeSection(p.uid) === idDeSection(eq.passage))?.uid ?? ""}
        onChange={(e) => eq.setPassage(e.target.value)}
        aria-label={t("harmonie.idee.passage")}
      >
        <option value="">{t("harmonie.idee.toutLeChant")}</option>
        {passages.map((p) => (
          <option key={p.uid} value={p.uid}>{p.nom}</option>
        ))}
      </ChampSelect>
      <ChampSelect
        value={eq.fiche}
        onChange={(e) => eq.setFiche(e.target.value)}
        aria-label={t("harmonie.idee.fiche")}
      >
        <option value="">{t("harmonie.idee.fiche")}</option>
        {fiches.map((f) => (
          <option key={f.id} value={f.id}>{texteFiche(f).nom}</option>
        ))}
      </ChampSelect>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => eq.enregistrer(passages)} disabled={!eq.texte.trim() || eq.geste.enCours}>{t("harmonie.idee.enregistrer")}</Button>
        <Button size="sm" variant="secondary" onClick={eq.reinitialiser}>{t("harmonie.idee.annuler")}</Button>
      </div>
    </div>
  ) : (
    eq.moi && (
      <Button variant="secondary" size="sm" className={`${TOUCHER_44} mt-2`} onClick={() => eq.setOuvert(true)}>
        {t("harmonie.idee.ajouter")}
      </Button>
    )
  );
}

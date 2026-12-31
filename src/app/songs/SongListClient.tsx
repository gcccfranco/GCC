"use client";

import { GuideLien } from "@/components/guide/GuideLien";
import { Segment } from "@/components/ui/segment";
import { LienHarmonie } from "@/components/harmonie/LienHarmonie";
import { Fragment, useState, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { useFonduLateral } from "@/hooks/useFonduLateral";
import Link from "next/link";
import Fuse from "fuse.js";
import { OPTIONS_RECHERCHE_CHANTS } from "@/lib/setlist/bibliotheque";
import { ChampRecherche } from "@/components/layout/ChampRecherche";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { KeyPill } from "@/components/ui/key-pill";
import { useTranslation } from "react-i18next";
import type { SongIndexEntry, Theme } from "@/types/song";
import { ExtraitParoles } from "@/components/songs/ExtraitParoles";
import { useRechercheParoles } from "@/hooks/useRechercheParoles";
import { SongProposalDrawer } from "@/components/songs/SongProposalDrawer";
import { BoutonStatistiques } from "@/components/songs/BoutonStatistiques";
import { deuxVoletsMaintenant } from "@/hooks/useDeuxVolets";
import { compter } from "@/lib/usage";
import { comparerChants, lettreDeTri } from "@/lib/song/tri";

interface SongListClientProps {
  /** Lus dans l'index (useSongsIndex) : vide tant qu'il n'est pas arrivé. */
  songs: SongIndexEntry[];
  themes: Theme[];
  /** Chant ouvert dans le volet de droite (deux volets) : sa ligne en encre. */
  actif?: string | null;
  /** L'index n'a pas pu être lu (hors ligne) : un message et « Réessayer ». */
  erreur?: boolean;
  onReessayer?: () => void;
}

/** Sur /songs seulement (lot U5, Q15) : en deux volets, la liste reste montée sous
 *  /songs/[slug], dont l'adresse porte les réglages du chant (`?key=`). */
const surLaListe = () => /^\/songs\/?$/.test(window.location.pathname);

export function SongListClient({ songs, themes, actif = null, erreur = false, onReessayer }: SongListClientProps) {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language;
  const isZhLocale = currentLang === "zh-CN";

  const [query, setQuery] = useState("");
  const [langFilter, setLangFilter] = useState<"all" | "fr" | "zh">("all");
  const [themeFilter, setThemeFilter] = useState("");
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);

  // Récemment consultés (stockés sur l'appareil par la page détail). En deux volets, la
  // liste reste montée d'un chant à l'autre : la page détail prévient à chaque chant.
  useEffect(() => {
    const lire = () => {
      try {
        const raw = localStorage.getItem("recentSongs");
        if (raw) setRecentSlugs(JSON.parse(raw));
      } catch { /* stockage indisponible */ }
    };
    lire();
    window.addEventListener("recentSongs", lire);
    return () => window.removeEventListener("recentSongs", lire);
  }, []);

  // Load from URL search params on mount — avant la première image, pour que
  // la liste affichée (et donc la position restaurée) soit déjà la filtrée.
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q") || "";
    const lang = (params.get("lang") || "all") as "all" | "fr" | "zh";
    const theme = params.get("theme") || "";

    // eslint-disable-next-line react-hooks/set-state-in-effect -- filtres lus de l'adresse avant le premier affichage (pas d'écart d'hydratation)
    setQuery(q);
    setLangFilter(lang);
    setThemeFilter(theme);
    setIsInitialized(true);
  }, []);

  // Restore scroll position. Next.js remet la page en haut juste après le
  // rendu de la route : on repasse derrière lui dans l'image suivante, qui
  // s'affiche déjà à la bonne position (un délai fixe laissait voir le saut).
  // Une fois la liste là (l'index est lu au premier affichage). En deux volets, la
  // fenêtre est celle du chant : la liste défile dans son volet et ne se restaure pas.
  const chargee = songs.length > 0;
  useLayoutEffect(() => {
    if (!isInitialized || !chargee || deuxVoletsMaintenant()) return;
    const savedScroll = sessionStorage.getItem("songsScrollPos");
    if (!savedScroll) return;
    const frame = requestAnimationFrame(() => {
      window.scrollTo({
        top: parseInt(savedScroll, 10),
        behavior: "instant" as ScrollBehavior
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [isInitialized, chargee]);

  // Update URL search params and sessionStorage path when state changes
  useEffect(() => {
    if (!isInitialized || !surLaListe()) return;
    
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (langFilter !== "all") params.set("lang", langFilter);
    if (themeFilter) params.set("theme", themeFilter);
    
    const queryString = params.toString();
    const newUrl = window.location.pathname + (queryString ? `?${queryString}` : "");
    window.history.replaceState(null, "", newUrl);
    
    sessionStorage.setItem("lastListPath", newUrl);
  }, [query, langFilter, themeFilter, isInitialized]);

  // Aussi au clic sur un chant (capture sur toute la liste) : un défilement
  // fait avant l'hydratation — liste déjà visible, écouteur pas encore
  // branché — n'était jamais enregistré, et le retour ramenait en haut.
  function saveScrollPos() {
    if (deuxVoletsMaintenant()) return;
    sessionStorage.setItem("songsScrollPos", window.scrollY.toString());
  }

  // Save scroll position when navigating away. useLayoutEffect : l'écouteur
  // est retiré au démontage, avant que Next.js ne fasse défiler la page
  // suivante — sinon ce défilement écrasait la position enregistrée.
  useLayoutEffect(() => {
    window.addEventListener("scroll", saveScrollPos);
    return () => window.removeEventListener("scroll", saveScrollPos);
  }, []);

  const fuse = useMemo(
    () =>
      new Fuse(songs, { ...OPTIONS_RECHERCHE_CHANTS, includeScore: true }),
    [songs]
  );

  const { extraits, enCours: parolesEnCours, echec: parolesEnEchec } = useRechercheParoles(query);
  const { titres, tous: filtered } = useMemo(() => {
    // Résultats de recherche : ordre de pertinence
    const trouves = query.trim() ? fuse.search(query.trim()).map((r) => r.item) : [...songs].sort(comparerChants);
    // Puis ceux dont les paroles contiennent la recherche, dans leur groupe.
    const parTitre = new Set(trouves.map((s) => s.slug));
    const garder = (s: SongIndexEntry) => (langFilter === "all" || s.language === langFilter) && (!themeFilter || s.themes.includes(themeFilter));
    const titres = trouves.filter(garder);
    return { titres, tous: [...titres, ...songs.filter((s) => extraits.has(s.slug) && !parTitre.has(s.slug) && garder(s))] };
  }, [query, langFilter, themeFilter, fuse, songs, extraits]);

  // Récents : slugs → entrées (dans l'ordre de consultation)
  // La rangée s'estompe du côté où il reste des chants (V7) plutôt que d'en couper un.
  const recentSongs = useMemo(() => {
    const map = new Map(songs.map((s) => [s.slug, s]));
    return recentSlugs.map((slug) => map.get(slug)).filter((s): s is SongIndexEntry => !!s);
  }, [recentSlugs, songs]);
  // Les récents s'affichent quand l'index arrive : le fondu se recalcule alors.
  const rangeeRecents = useFonduLateral<HTMLDivElement>(recentSongs.length);

  // Index A–Z (hors recherche)
  const letterIndex = useMemo(() => {
    if (query.trim()) return [];
    const seen = new Map<string, string>(); // lettre → slug du premier chant
    for (const song of filtered) {
      const letter = lettreDeTri(song);
      if (!seen.has(letter)) seen.set(letter, song.slug);
    }
    return [...seen.entries()];
  }, [filtered, query]);

  // Pendant un saut piloté par l'index, les barres du haut et du bas ne
  // bougent pas (lu par useScrollDirection). Le verrou est levé après le
  // défilement, ou au relâcher du doigt.
  const pressingRef = useRef(false);
  function lockNav() { document.documentElement.setAttribute("data-nav-lock", ""); }
  function unlockNav() {
    if (pressingRef.current) return;
    document.documentElement.removeAttribute("data-nav-lock");
  }
  function scrollToLetter(slug: string) {
    lockNav();
    document.getElementById(`song-li-${slug}`)?.scrollIntoView({ block: "start" });
    // L'événement scroll part à l'image suivante ; on lève le verrou après.
    requestAnimationFrame(() => requestAnimationFrame(unlockNav));
  }

  // Balayage de l'index : la lettre sous le doigt, tant qu'il est posé,
  // affichée dans un encart (le doigt cache la colonne).
  const swipeLetterRef = useRef<string | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  // Après un saut à une lettre, Safari donne un instant aux évènements pointer un `clientY` décalé de la hauteur du saut
  // (et à l'index une place décalée) : l'index filait à A ou à Z. `touchmove` reste juste : au doigt, on suit lui, et la
  // place de l'index est celle du posé (il est fixe à l'écran).
  const placeIndexRef = useRef({ top: 0, height: 1 });
  const auDoigtRef = useRef(false);
  function followPointer(clientY: number) {
    const { top, height } = placeIndexRef.current;
    const raw = Math.floor(((clientY - top) / height) * letterIndex.length);
    const i = Math.min(Math.max(raw, 0), letterIndex.length - 1);
    const [letter, slug] = letterIndex[i];
    setActiveIndex(i);
    if (letter === swipeLetterRef.current) return;
    swipeLetterRef.current = letter;
    scrollToLetter(slug);
  }
  function releasePointer() {
    pressingRef.current = false;
    swipeLetterRef.current = null;
    setActiveIndex(null);
    // Un tap : le défilement du pointerdown n'a pas encore émis son événement.
    requestAnimationFrame(() => requestAnimationFrame(unlockNav));
  }

  // La ligne du chant ouvert à droite vient dans la vue de son volet : arrivé par une
  // adresse, ou par le retour du navigateur.
  useEffect(() => {
    if (!actif || !chargee) return;
    const ligne = document.getElementById(`song-li-${actif}`);
    const volet = ligne?.closest<HTMLElement>("[data-volet-liste]");
    // En deux volets, seule la liste défile : `scrollIntoView` faisait aussi défiler la fenêtre (58 px à 1 440 × 900),
    // et la page du chant s'ouvrait défilée, sa barre rangée, l'en-tête « Chants » coupé.
    if (ligne && volet && volet.scrollHeight > volet.clientHeight) {
      // Page en haut, la carte de la liste dépasse sous l'écran : la ligne vient au-dessus du bas visible.
      const l = ligne.getBoundingClientRect(), v = volet.getBoundingClientRect();
      const bas = Math.min(v.bottom, window.innerHeight - 24);
      if (l.top < v.top) volet.scrollTop += l.top - v.top;
      else if (l.bottom > bas) volet.scrollTop += l.bottom - bas;
      return;
    }
    ligne?.scrollIntoView({ block: "nearest" });
  }, [actif, chargee]);

  const usedThemeSlugs = new Set(songs.flatMap((s) => s.themes));
  const availableThemes = themes.filter((t) => usedThemeSlugs.has(t.slug));
  const hasFilter = query.trim() !== "" || langFilter !== "all" || themeFilter !== "";

  function reset() {
    setQuery("");
    setLangFilter("all");
    setThemeFilter("");
  }

  const showIndex = letterIndex.length > 1 && filtered.length > 30;
  // Index fixe à l'écran : même taille et même place page en haut, défilée ou en fin de liste (décision du
  // 16/11/2026, qui remplace V1 du 07/11/2026). Centré dans la bande sûre (`--index-bande-haut`,
  // `--index-bande-bas`, globals.css), à 12 px au moins de ses bords ; 24 px par lettre + py-1.
  // Nouvelle navigation (C10, docs/spec-corrections-app-installee.md B7) : l'en-tête porte l'avatar et le sélecteur
  // Setlists | Chants, et l'index passait dessus ; en deux volets, Safari le coupait au bord de la carte. Le haut de la
  // bande est alors le bas de l'en-tête, mesuré une fois (il ne suit pas le défilement : l'index garde sa taille et sa
  // place). `--index-entete` n'est lu que sous `data-nav2` (globals.css).
  const colonneIndex = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const colonne = colonneIndex.current;
    const entete = colonne?.closest(".chants-volets")?.querySelector<HTMLElement>(":scope > .chants-entete");
    if (!colonne || !entete) return;
    const poser = () => colonne.style.setProperty("--index-entete", `${Math.round(entete.getBoundingClientRect().bottom + window.scrollY)}px`);
    poser();
    const ro = new ResizeObserver(poser);
    ro.observe(entete);
    window.addEventListener("resize", poser);
    return () => { ro.disconnect(); window.removeEventListener("resize", poser); };
  }, [showIndex]);
  const bandeIndex = `(100svh - var(--index-bande-haut, 0px) - var(--index-bande-bas, 0px))`;
  const indexHeight = `min(78svh, ${letterIndex.length * 24 + 8}px, ${bandeIndex} - 24px)`;
  const indexTop = `calc(var(--index-bande-haut, 0px) + (${bandeIndex} - ${indexHeight}) / 2)`;

  return (
    // pr-7 : gouttière fixe de l'index A–Z. Elle ne dépend pas de la recherche,
    // pour que le champ ne change pas de largeur pendant la frappe.
    <div className="chants-liste-contenu relative pr-7" onClickCapture={saveScrollPos}>
      {/* Barre de recherche */}
      <ChampRecherche
        className="mb-3.5"
        value={query}
        onChange={setQuery}
        placeholder={t("songs.list.searchPlaceholder")}
        label={t("songs.list.searchLabel")}
        labelEffacer={t("songs.list.clearSearch")}
      />

      {/* Filtres */}
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        {/* Langue : une vue de la liste, dans le rail gris (R4 de docs/spec-agencement-v18.md) */}
        <Segment
          etiquette={t("songs.list.filterLanguage")}
          actif={langFilter}
          choisir={(lang) => {
            if (lang === "zh" && langFilter !== "zh") compter("cmd.chants.basculeZh");
            setLangFilter(lang as "all" | "fr" | "zh");
          }}
          onglets={[
            { id: "all", label: t("songs.list.allLanguages") },
            { id: "fr", label: t("common.languagesShort.fr") },
            { id: "zh", label: t("common.languagesShort.zh") },
          ]}
        />

        {/* Thème : un Menu (jeu de contrôles B, lot CD, T3a/T3b) */}
        <Menu
          label={t("songs.list.filterThemeLabel")}
          nom={t("songs.list.filterThemeNom")}
          value={themeFilter}
          defaultValue=""
          onChange={setThemeFilter}
          surGris
          options={[
            { valeur: "", libelle: t("songs.list.filterTheme") },
            ...availableThemes.map((themeItem) => ({ valeur: themeItem.slug, libelle: isZhLocale ? themeItem.name_zh : themeItem.name_fr })),
          ]}
        />

        {hasFilter && (
          <button
            onClick={reset}
            className="text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2 cursor-pointer"
          >
            {t("common.buttons.reset")}
          </button>
        )}
      </div>

      {/* La liste et tout ce qui la suit : la colonne de l'index A–Z s'y positionne. */}
      <div className="relative">
      {/* Récemment consultés */}
      {!hasFilter && recentSongs.length > 0 && (
        <div className="mb-4">
          <p className="text-sm font-semibold text-muted-foreground mb-1.5">
            {t("songs.list.recent", { defaultValue: "Récemment consultés" })}
          </p>
          <div ref={rangeeRecents} data-testid="recents" className="flex gap-2 overflow-x-auto pb-1 fondu-lateral" style={{ scrollbarWidth: "none" }}>
            {recentSongs.map((song) => (
              <Link
                key={song.slug}
                href={`/songs/${song.slug}`}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary text-sm font-semibold text-foreground active:bg-secondary/60 transition-colors"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: song.language === "zh" ? "var(--jianpu-color)" : "var(--chord-color)" }}
                />
                {song.title}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Compteur + proposition de chant */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3">
        <p className="text-sm text-muted-foreground">
          {!chargee
            ? "\u00a0"
            : filtered.length === songs.length
            ? t("songs.list.counter", { count: songs.length })
            : t("songs.list.counterFiltered", { count: filtered.length, filteredCount: filtered.length, totalCount: songs.length })}
        </p>
        {/* Dès 768 px, « Proposer un chant » est dans l'en-tête (ChantsVolets, agencement v18 R7). */}
        <span className="flex items-center gap-3 md:hidden">
          <BoutonStatistiques />
          <SongProposalDrawer />
        </span>
      </div>

      {/* En tête : sous une longue liste, on ne la verrait pas. */}
      <p role="status" className="text-sm text-muted-foreground">{chargee && parolesEnEchec ? t("songs.paroles.echec") : ""}</p>

      {/* Liste */}
      {!chargee ? (
        erreur && (
          <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">{t("songs.list.loadError")}</p>
            <Button variant="outline" onClick={onReessayer}>
              {t("common.retry")}
            </Button>
          </div>
        )
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10">
          {parolesEnCours ? t("common.loading") : t("songs.list.noSongsFound")}
        </p>
      ) : (
        <ul>
          {filtered.map((song, i) => {
            const ouvert = song.slug === actif;
            const extrait = i >= titres.length ? extraits.get(song.slug) : undefined;
            return (
            <Fragment key={song.slug}>
            {extrait && i === titres.length && (
              <li role="presentation" data-groupe-paroles className={`pb-1.5 text-sm font-semibold text-muted-foreground ${i > 0 ? "pt-5" : ""}`}>{t("songs.paroles.groupe")}</li>
            )}
            <li id={`song-li-${song.slug}`} className="group-row relative scroll-mt-[calc(var(--nav-h)+8px)]">
              <Link
                href={`/songs/${song.slug}`}
                onClick={() => { if (query.trim()) compter("cmd.chants.recherche"); }}
                aria-current={ouvert ? "page" : undefined}
                className={`-mx-2 flex min-h-[60px] items-center gap-3 rounded-xl px-2 py-2.5 transition-colors duration-150 ${
                  // Le chant ouvert à droite (deux volets, planche `Main`) : la ligne en encre.
                  ouvert ? "bg-foreground" : "active:bg-secondary/70"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-base font-semibold ${ouvert ? "text-background" : "text-foreground"}`}>{song.title}</span>
                  {extrait ? (
                    <ExtraitParoles extrait={extrait} className={`text-sm ${ouvert ? "text-background/70" : "text-muted-foreground"}`} />
                  ) : (
                  /* chants-6 : la ligne passe à la ligne au lieu de couper le pinyin. */
                  <span className={`flex flex-wrap text-sm ${ouvert ? "text-background/70" : "text-muted-foreground"}`}>
                    {song.titlePinyin ? (
                      <>
                        <span className="min-w-0">{song.titlePinyin}</span>
                        <span className="shrink-0 whitespace-pre"> · </span>
                      </>
                    ) : null}
                    <span className="min-w-0">{song.artist}</span>
                  </span>
                  )}
                </span>
                {/* Tonalité recommandée (sinon d'origine), à droite, teinte de la langue ; sur
                    l'encre, en blanc (planche `Main`). */}
                {ouvert ? (
                  <span
                    data-testid="tonalite"
                    className="inline-flex h-[26px] min-w-9 shrink-0 items-center justify-center rounded-[7px] px-2 text-sm font-bold leading-none tabular-nums text-background ring-1 ring-inset ring-background/50"
                  >
                    {song.recommendedKey ?? song.originalKey}
                  </span>
                ) : (
                  <KeyPill tonalite={song.recommendedKey ?? song.originalKey} langue={song.language === "zh" ? "zh" : "fr"} />
                )}
              </Link>
            </li>
            </Fragment>
            );
          })}
        </ul>
      )}

      <LienHarmonie />

      <GuideLien section="songs" />

      {/* Index A–Z (tri par titre, liste assez longue) : dans la gouttière,
          débordant sur la marge de page pour rester au bord de l'écran sur
          téléphone et collé à la liste sur ordinateur. On le balaye du doigt. */}
      {showIndex && (
        // La colonne ne sert plus qu'à placer l'index en largeur (l'index est fixe). `right` en ligne : cette colonne n'est plus
        // dans la gouttière mais dans le contenu, plus à gauche que le bord de la gouttière
        // (`padding-right` de `.chants-liste-contenu` : 1.75rem − `--index-hors`, jamais négatif) ;
        // on la retranche à la règle de globals.css, qu'elle remplace.
        <div ref={colonneIndex} className="index-az-colonne absolute top-0 bottom-0 w-11 flex justify-end pointer-events-none" style={{ right: "calc(-1rem - var(--index-hors, 0px) - max(0px, 1.75rem - var(--index-hors, 0px)))" }}>
          <nav
            aria-label={t("common.aria.indexAlphabetique")}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              pressingRef.current = true;
              lockNav();
              swipeLetterRef.current = null;
              auDoigtRef.current = false;
              placeIndexRef.current = e.currentTarget.getBoundingClientRect();
              followPointer(e.clientY);
            }}
            onPointerMove={(e) => {
              if (!auDoigtRef.current && e.currentTarget.hasPointerCapture(e.pointerId)) followPointer(e.clientY);
            }}
            onTouchStart={() => { auDoigtRef.current = true; }}
            onTouchMove={(e) => { if (pressingRef.current) followPointer(e.targetTouches[0].clientY); }}
            onPointerUp={releasePointer}
            onPointerCancel={releasePointer}
            className="index-az pointer-events-auto fixed z-30 mr-0.5 flex flex-col items-center px-0.5 py-1 rounded-full backdrop-blur-sm touch-none select-none"
            // Fixe, centré par `top` dans la bande sûre ; pas de `left`/`right` : il reste
            // horizontalement à sa place dans la colonne.
            style={{
              height: indexHeight,
              top: indexTop,
            }}
          >
            {activeIndex !== null && (
              <span
                data-testid="index-letter"
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute right-full mr-2 flex h-9 min-w-9 -translate-y-1/2 items-center justify-center rounded-sm bg-card px-2.5 text-xl font-extrabold text-foreground"
                style={{ top: `calc((${activeIndex} + 0.5) * 100% / ${letterIndex.length})` }}
              >
                {letterIndex[activeIndex][0]}
              </span>
            )}
            {letterIndex.map(([letter, slug], i) => (
              <button
                key={letter}
                onClick={() => scrollToLetter(slug)}
                aria-label={t("common.aria.allerA", { lettre: letter })}
                className={`w-8 flex-1 min-h-0 flex items-center justify-center text-xs font-bold transition-transform duration-100 hover:text-foreground active:text-foreground ${
                  i === activeIndex ? "text-foreground scale-125" : "text-muted-foreground"
                }`}
              >
                {letter}
              </button>
            ))}
          </nav>
        </div>
      )}
      </div>
    </div>
  );
}
"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useSongsIndex } from "@/hooks/useSongsIndex";
import { lireRecents } from "@/lib/musiciens/memoire";
import { comparerChants, lettreDeTri } from "@/lib/song/tri";
import type { SongIndexEntry, Theme } from "@/types/song";
import themesJson from "../../../content/themes.json";
import { Icone, type NomIcone } from "./Icones";
import { PanneauLateral } from "./PanneauLateral";
import { useMaPhase } from "./Presence";

const THEMES = (themesJson as { themes: Theme[] }).themes;
const CLES = ["C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B"];

export type FiltreChants = "tous" | "recents" | "auteurs" | "themes" | "langue" | "tonalite";
const FILTRES: { id: FiltreChants; icone: NomIcone }[] = [
  { id: "tous", icone: "tous" }, { id: "recents", icone: "recents" }, { id: "auteurs", icone: "auteurs" },
  { id: "themes", icone: "themes" }, { id: "langue", icone: "langue" }, { id: "tonalite", icone: "tonalite" },
];

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Rangées montées pendant l'entrée du panneau : de quoi remplir le plus grand écran. */
const RANGEES_ENTREE = 30;
const cleJouee = (s: SongIndexEntry) => s.recommendedKey ?? s.originalKey ?? "";

/** Panneau Chants (D2, D12, T3) : six filtres, liste groupée sous A à Z (un chant chinois par son pinyin, comme la page Chants ; Timothée, 16/12/2026), (i)
 *  des métadonnées. Toucher un chant le joue seul ; le tiroir se referme, épinglé il reste ouvert. */
export function PanneauChants({ epingle, slugCourant, montrer = 0, onFermer, onJouer }: {
  epingle: boolean;
  slugCourant?: string;
  /** Change à chaque « Afficher dans les chants » : la liste revient à « Tous », sur le chant lu. */
  montrer?: number;
  onFermer: () => void;
  /** Appelé quand un chant est touché (avant la navigation). */
  onJouer?: (slug: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const zh = i18n.language.startsWith("zh");
  const router = useRouter();
  const { songs, erreur } = useSongsIndex();
  const [filtre, setFiltre] = useState<FiltreChants>("tous");
  const [groupe, setGroupe] = useState<string | null>(null);
  const [fiche, setFiche] = useState<SongIndexEntry | null>(null);
  const liste = useRef<HTMLDivElement>(null);
  // À l'ouverture, le chant lu est en vue dans la liste (« Afficher dans les chants », menu du chant).
  const montre = useRef(-1);
  const [demande, setDemande] = useState(montrer);
  if (demande !== montrer) { setDemande(montrer); setFiltre("tous"); setGroupe(null); setFiche(null); }
  useEffect(() => {
    if (montre.current === demande || !songs || !slugCourant) return;
    montre.current = demande;
    liste.current?.querySelector(`[data-chant="${CSS.escape(slugCourant)}"]`)?.scrollIntoView({ block: "center" });
  }, [songs, slugCourant, demande]);
  // La fiche (i) prend la place de la liste, les chants d'un groupe celle des groupes : au retour, on reprend où on l'avait laissée.
  const defilement = useRef(0);
  const ouvrirFiche = (s: SongIndexEntry) => { defilement.current = liste.current?.scrollTop ?? 0; setFiche(s); };
  const [ficheVue, setFicheVue] = useState(false);
  if (ficheVue !== !!fiche) setFicheVue(!!fiche);
  useLayoutEffect(() => { if (!ficheVue && defilement.current) { liste.current?.scrollTo({ top: defilement.current }); defilement.current = 0; } }, [ficheVue]);
  const defilementGroupes = useRef(0);
  useLayoutEffect(() => { if (groupe === null && defilementGroupes.current) { liste.current?.scrollTo({ top: defilementGroupes.current }); defilementGroupes.current = 0; } }, [groupe]);
  const ordonnes = useMemo(() => (songs ? [...songs].sort(comparerChants) : []), [songs]);

  // Pendant l'entrée du panneau, seulement les rangées à l'écran, autour du chant lu ; la liste entière une fois posé
  // (monter 377 chants d'un bloc retardait l'animation). La rangée du haut ne bouge pas d'un pixel.
  const phase = useMaPhase();
  const [entiere, setEntiere] = useState(phase === "pose");
  const ancre = useRef<{ slug: string; haut: number } | null>(null);
  useEffect(() => {
    const el = liste.current;
    if (entiere || phase !== "pose" || !el) return;
    const haut = el.getBoundingClientRect().top;
    const rangee = [...el.querySelectorAll<HTMLElement>("[data-chant]")].find((r) => r.getBoundingClientRect().bottom > haut);
    ancre.current = rangee && el.scrollTop > 0 ? { slug: rangee.dataset.chant!, haut: rangee.getBoundingClientRect().top } : null;
    setEntiere(true);
  }, [phase, entiere]);
  useLayoutEffect(() => {
    const el = liste.current, a = ancre.current;
    if (!entiere || !el || !a) return;
    ancre.current = null;
    const rangee = el.querySelector(`[data-chant="${CSS.escape(a.slug)}"]`);
    if (rangee) el.scrollTop += rangee.getBoundingClientRect().top - a.haut;
  }, [entiere]);
  const debut = Math.max(0, Math.min(ordonnes.length - RANGEES_ENTREE, ordonnes.findIndex((s) => s.slug === slugCourant) - RANGEES_ENTREE / 2));

  const nomTheme = (slug: string) => { const th = THEMES.find((x) => x.slug === slug); return th ? (zh ? th.name_zh : th.name_fr) : slug; };
  // Groupes des filtres à deux niveaux : clé, libellé, chants.
  const groupes = useMemo((): { cle: string; label: string; chants: SongIndexEntry[] }[] => {
    if (filtre === "auteurs") {
      const m = new Map<string, SongIndexEntry[]>();
      for (const s of ordonnes) for (const a of (s.artist || "—").split(/\s*&\s*|\s*,\s*/)) m.set(a, [...(m.get(a) ?? []), s]);
      return [...m.entries()].sort((a, b) => sansAccents(a[0]).localeCompare(sansAccents(b[0]))).map(([cle, chants]) => ({ cle, label: cle, chants }));
    }
    if (filtre === "themes") return THEMES.map((th) => ({ cle: th.slug, label: zh ? th.name_zh : th.name_fr, chants: ordonnes.filter((s) => s.themes.includes(th.slug)) })).filter((g) => g.chants.length);
    if (filtre === "langue") return (["fr", "zh"] as const).map((l) => ({ cle: l, label: t(`appMusiciens.chants.langues.${l}`), chants: ordonnes.filter((s) => s.language === l) })).filter((g) => g.chants.length);
    if (filtre === "tonalite") {
      const cles = [...new Set(ordonnes.map(cleJouee).filter(Boolean))].sort((a, b) => (CLES.indexOf(a.replace(/m$/, "")) - CLES.indexOf(b.replace(/m$/, ""))) || a.localeCompare(b));
      return cles.map((k) => ({ cle: k, label: k, chants: ordonnes.filter((s) => cleJouee(s) === k) }));
    }
    return [];
  }, [filtre, ordonnes, zh, t]);

  const choisirFiltre = (f: FiltreChants) => { defilement.current = 0; defilementGroupes.current = 0; setFiltre(f); setGroupe(null); setFiche(null); liste.current?.scrollTo({ top: 0 }); };
  const jouer = (slug: string) => {
    onJouer?.(slug);
    if (slug !== slugCourant) router.push(`/musiciens/chants/${encodeURIComponent(slug)}`);
  };

  const ligne = (s: SongIndexEntry) => {
    const courant = s.slug === slugCourant;
    return (
      <li key={s.slug} data-chant={s.slug} className={`flex items-center gap-1 rounded-[10px] ${courant ? "bg-[#3a3a3c]" : ""}`}>
        <button type="button" onClick={() => jouer(s.slug)} aria-current={courant || undefined} className="min-w-0 flex-1 rounded-[10px] px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-[#2c2c2e]">
          <span className={`block truncate text-[15px] leading-tight ${courant ? "font-bold" : "font-medium"}`}>{s.title}</span>
          <span className="block truncate text-[13px] leading-tight text-[#98989f]">{s.artist}</span>
          <span className="mt-0.5 flex gap-2 text-[12px] leading-tight text-[#98989f]">
            {cleJouee(s) && <b className="font-bold text-[#f2f2f7]">{cleJouee(s)}</b>}
            {s.tempo ? <span>♩ {s.tempo}</span> : null}
          </span>
        </button>
        <button type="button" data-chant-info onClick={() => ouvrirFiche(s)} aria-label={t("appMusiciens.chants.infos", { titre: s.title })} title={t("appMusiciens.chants.infos", { titre: s.title })} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#98989f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
          <Icone nom="info" taille={22} trait={1.5} />
        </button>
      </li>
    );
  };

  const titreFiltre = groupe !== null ? groupes.find((g) => g.cle === groupe)?.label ?? "" : t(`appMusiciens.chants.filtres.${filtre}`);
  let corps: React.ReactNode;
  if (fiche) corps = <FicheChant chant={fiche} nomTheme={nomTheme} onRetour={() => setFiche(null)} onJouer={() => jouer(fiche.slug)} />;
  else if (!songs) corps = <p className="px-4 py-3 text-sm text-[#98989f]">{t(erreur ? "appMusiciens.chants.erreur" : "common.loading")}</p>;
  else if (filtre === "tous") corps = <ListeGroupee chants={entiere ? ordonnes : ordonnes.slice(debut, debut + RANGEES_ENTREE)} ligne={ligne} />;
  else if (filtre === "recents") {
    const recents = lireRecents().flatMap((slug) => songs.filter((s) => s.slug === slug));
    corps = recents.length ? <ul className="px-2 pb-4">{recents.map(ligne)}</ul> : <p className="px-4 py-3 text-sm text-[#98989f]">{t("appMusiciens.chants.aucunRecent")}</p>;
  } else if (groupe !== null) corps = <ul className="px-2 pb-4">{(groupes.find((g) => g.cle === groupe)?.chants ?? []).map(ligne)}</ul>;
  else corps = (
    <ul className="px-2 pb-4">
      {groupes.map((g) => (
        <li key={g.cle}>
          <button type="button" data-groupe={g.cle} onClick={() => { defilementGroupes.current = liste.current?.scrollTop ?? 0; setGroupe(g.cle); liste.current?.scrollTo({ top: 0 }); }} className="flex min-h-12 w-full items-center gap-2 rounded-[10px] px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-[#2c2c2e]">
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{g.label}</span>
            <span className="text-[13px] text-[#98989f]">{g.chants.length}</span>
            <Icone nom="chevronDroite" taille={18} className="text-[#98989f]" />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <PanneauLateral
      id="panneau-chants"
      epingle={epingle}
      onFermer={onFermer}
      labelFermer={t("appMusiciens.fermer")}
      titre={
        <>
          {(groupe !== null || fiche) && (
            <button type="button" onClick={() => (fiche ? setFiche(null) : setGroupe(null))} aria-label={t("appMusiciens.retour")} title={t("appMusiciens.retour")} className="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2c2c2e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
              <Icone nom="retour" />
            </button>
          )}
          <span className="truncate">{fiche ? fiche.title : titreFiltre}</span>
        </>
      }
    >
      <div role="radiogroup" aria-label={t("appMusiciens.chants.filtre")} className="mx-3 mb-2 flex shrink-0 rounded-full bg-[#2c2c2e] p-0.5">
        {FILTRES.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={filtre === f.id}
            data-filtre={f.id}
            onClick={() => choisirFiltre(f.id)}
            aria-label={t(`appMusiciens.chants.filtres.${f.id}`)}
            title={t(`appMusiciens.chants.filtres.${f.id}`)}
            className={`grid h-[30px] flex-1 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${filtre === f.id ? "bg-white text-[#1c1c1e]" : "text-[#f2f2f7]"}`}
          >
            <Icone nom={f.icone} />
          </button>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={liste} data-liste-chants className="h-full overflow-y-auto overscroll-contain [overflow-anchor:none]">{corps}</div>
        {filtre === "tous" && songs && !fiche && <IndexChants chants={ordonnes} conteneur={liste} />}
      </div>
    </PanneauLateral>
  );
}

/** Groupes de la liste « Tous » : par lettre. */
function grouper(chants: SongIndexEntry[]) {
  const groupes: { l: string; chants: SongIndexEntry[] }[] = [];
  for (const s of chants) {
    const l = lettreDeTri(s);
    const g = groupes.find((x) => x.l === l);
    if (g) g.chants.push(s); else groupes.push({ l, chants: [s] });
  }
  return groupes;
}

function ListeGroupee({ chants, ligne }: { chants: SongIndexEntry[]; ligne: (s: SongIndexEntry) => React.ReactNode }) {
  return (
    <div className="pb-4 pl-2 pr-7">
      {grouper(chants).map((g) => (
        <section key={g.l} data-groupe-lettre={g.l}>
          <h3 className="sticky top-0 z-[1] bg-[#1c1c1e] px-3 pb-1 pt-2 text-[13px] font-bold text-[#98989f]">{g.l}</h3>
          <ul>{g.chants.map(ligne)}</ul>
        </section>
      ))}
    </div>
  );
}

/** Index de la liste « Tous » : les lettres des groupes. */
function IndexChants({ chants, conteneur }: { chants: SongIndexEntry[]; conteneur: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useTranslation();
  const tout = grouper(chants).map((g) => g.l);
  // iPhone couché (§ 8, groupe 5) : les repères dans 330 px s'écrasaient les uns sur les autres. On n'en montre que ce
  // qui tient à 14 px l'un, pris à intervalles réguliers, le premier et le dernier toujours.
  const nav = useRef<HTMLElement>(null);
  const [hauteur, setHauteur] = useState(0);
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHauteur(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const place = hauteur ? Math.max(2, Math.floor(hauteur / 14)) : tout.length;
  const index = tout.length <= place ? tout : Array.from({ length: place }, (_, i) => tout[Math.round((i * (tout.length - 1)) / (place - 1))]);
  const aller = (l: string) => {
    const el = conteneur.current?.querySelector<HTMLElement>(`[data-groupe-lettre="${CSS.escape(l)}"]`);
    if (el) conteneur.current?.scrollTo({ top: el.offsetTop });
  };
  // On le balaye du doigt, comme l'index des chants de GCC (famille 10 : « glisser ne fait rien »).
  const suivre = (e: React.PointerEvent) => {
    const l = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-index-lettre]")?.dataset.indexLettre;
    if (l) aller(l);
  };
  return (
    <nav
      ref={nav}
      data-index-chants
      aria-label={t("appMusiciens.chants.index")}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); suivre(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) suivre(e); }}
      className="absolute bottom-0 right-0.5 top-0 flex w-6 touch-none select-none flex-col items-center justify-center text-[11px] font-semibold text-[#98989f]"
    >
      {index.map((l) => (
        <button key={l} type="button" data-index-lettre={l} onClick={() => aller(l)} className="min-h-0 shrink leading-[1.25] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/70">{l}</button>
      ))}
    </nav>
  );
}

/** Fiche (i) d'un chant : ses métadonnées (relevé, § 3, feuille « Métadonnées »), en lecture. */
function FicheChant({ chant, nomTheme, onRetour, onJouer }: { chant: SongIndexEntry; nomTheme: (s: string) => string; onRetour: () => void; onJouer: () => void }) {
  const { t } = useTranslation();
  const champs: [string, React.ReactNode][] = [
    [t("appMusiciens.chants.fiche.auteur"), chant.artist || "—"],
    [t("appMusiciens.chants.fiche.langue"), t(`appMusiciens.chants.langues.${chant.language === "zh" ? "zh" : "fr"}`)],
    [t("appMusiciens.chants.fiche.tonalite"), chant.originalKey ?? "—"],
    [t("appMusiciens.chants.fiche.recommandee"), chant.recommendedKey ?? "—"],
    [t("appMusiciens.chants.fiche.tempo"), chant.tempo ? `♩ ${chant.tempo}` : "—"],
    [t("appMusiciens.chants.fiche.themes"), chant.themes.map(nomTheme).join(", ") || "—"],
    [t("appMusiciens.chants.fiche.sections"), (chant.sections ?? []).map((s) => s.name).join(" · ") || "—"],
  ];
  return (
    <div data-fiche-chant className="px-4 pb-6">
      {chant.titlePinyin && <p className="mb-2 text-[13px] text-[#98989f]">{chant.titlePinyin}</p>}
      <dl className="divide-y divide-white/10 rounded-xl bg-[#2c2c2e]">
        {champs.map(([k, v]) => (
          <div key={k} className="flex gap-3 px-3 py-2.5 text-[14px]">
            <dt className="w-28 shrink-0 text-[#98989f]">{k}</dt>
            <dd className="min-w-0 flex-1">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={onJouer} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-[#1c1c1e]">
          <Icone nom="jouer" taille={16} />{t("appMusiciens.chants.jouer")}
        </button>
        <Link href={`/songs/${chant.slug}/`} className="flex h-10 items-center justify-center rounded-full bg-[#2c2c2e] px-4 text-[15px] font-semibold">{t("appMusiciens.chants.pageChant")}</Link>
      </div>
      <button type="button" onClick={onRetour} className="sr-only">{t("appMusiciens.retour")}</button>
    </div>
  );
}

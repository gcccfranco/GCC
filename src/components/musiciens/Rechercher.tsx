"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePathname, useRouter } from "next/navigation";
import Fuse from "fuse.js";
import { useSongsIndex } from "@/hooks/useSongsIndex";
import { useRechercheParoles } from "@/hooks/useRechercheParoles";
import { ExtraitParoles } from "@/components/songs/ExtraitParoles";
import { OPTIONS_RECHERCHE_CHANTS } from "@/lib/setlist/bibliotheque";
import { lireRecents } from "@/lib/musiciens/memoire";
import type { SongIndexEntry } from "@/types/song";
import { chercherParoles, plierIndex, requeteParoles, type ExtraitParoles as Extrait } from "@/lib/song/paroles";
import { PopoverIlot } from "./PopoverIlot";
import { Icone } from "./Icones";

/** Une section du chant ouvert, avec son texte (paroles et pinyin), pour « Ce chant ». */
export type SectionCherchable = { uid: string; nom: string; cle: string; texte: string; page: number };

const plier = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const coller = (s: string) => plier(s).replace(/[^a-z0-9]/g, "");
const tri = (s: SongIndexEntry) => plier(s.language === "zh" && s.titlePinyin ? s.titlePinyin : s.title);

/** Extrait de `texte` autour de la première occurrence de `q` (déjà plié). */
function extrait(texte: string, q: string) {
  const i = plier(texte).indexOf(q);
  if (i < 0) return texte.slice(0, 60);
  const debut = Math.max(0, i - 20);
  return `${debut > 0 ? "…" : ""}${texte.slice(debut, i + q.length + 36)}`;
}

/** Rechercher (T6) : sans requête, les chants récents puis tous les chants ; avec une requête, les sections du chant
 *  ouvert qui la contiennent (un toucher saute à la page), puis les chants (titre, pinyin, auteur ; FR et 中文), puis
 *  ceux dont les paroles la contiennent. */
export function Rechercher({ sections, debutChant, slugCourant, onAller, onFermer }: {
  sections: SectionCherchable[];
  debutChant: number;
  slugCourant?: string;
  onAller: (page: number) => void;
  onFermer: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { songs, erreur, reessayer } = useSongsIndex();
  // Le chant demandé par l'adresse : celui affiché peut encore être l'ancien, le temps que le nouveau se prépare.
  const adresse = usePathname();
  const [requete, setRequete] = useState("");
  const q = requete.trim();
  const fuse = useMemo(() => new Fuse(songs ?? [], OPTIONS_RECHERCHE_CHANTS), [songs]);
  const chants = useMemo(() => {
    if (!songs) return [];
    if (!q) return [...songs].sort((a, b) => tri(a).localeCompare(tri(b)));
    const trouves = fuse.search(q).map((r) => r.item);
    const vus = new Set(trouves.map((s) => s.slug));
    const c = coller(q);
    return [...trouves, ...(c ? songs.filter((s) => !vus.has(s.slug) && coller(s.titlePinyin ?? "").includes(c)) : [])];
  }, [songs, fuse, q]);
  const { extraits, enCours: parolesEnCours, echec: parolesEnEchec } = useRechercheParoles(requete);
  const recents = useMemo(() => (q || !songs ? [] : lireRecents().flatMap((slug) => songs.filter((s) => s.slug === slug)).slice(0, 5)), [q, songs]);
  const qPlie = plier(q);
  // Aussi sans apostrophes, espaces ni passages à la ligne, comme dans les paroles des autres chants.
  const extraitsCeChant = useMemo(() => {
    const r = requeteParoles(requete);
    return r ? chercherParoles(plierIndex(Object.fromEntries(sections.map((s) => [s.uid, s.texte]))), r) : new Map<string, Extrait>();
  }, [sections, requete]);
  const dansCeChant = q ? sections.filter((s) => extraitsCeChant.has(s.uid) || plier(`${s.nom} ${s.texte}`).includes(qPlie)) : [];
  // Le chant ouvert a déjà ses sections au-dessus.
  const vus = new Set(chants.map((s) => s.slug));
  if (dansCeChant.length > 0 && slugCourant) vus.add(slugCourant);
  const parParoles = (songs ?? []).filter((s) => extraits.has(s.slug) && !vus.has(s.slug));

  const jouer = (slug: string) => {
    onFermer();
    const vers = `/musiciens/chants/${encodeURIComponent(slug)}`;
    if (slug !== slugCourant || (adresse.startsWith("/musiciens/chants/") && adresse.replace(/\/$/, "") !== vers)) router.push(vers);
  };
  const titre = (texte: string) => <p className="px-3 pb-1 pt-3 text-sm font-semibold uppercase tracking-[0.04em] text-nuit-doux">{texte}</p>;
  const ligneChant = (s: SongIndexEntry, groupe: string, extrait?: Extrait) => (
    <li key={`${groupe}-${s.slug}`}>
      <button type="button" data-resultat-chant={s.slug} onClick={() => jouer(s.slug)} className="w-full rounded-[10px] px-3 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-nuit-groupe">
        <span className={`block truncate text-base leading-tight ${s.slug === slugCourant ? "font-bold" : "font-medium"}`}>{s.title}</span>
        {extrait
          ? <ExtraitParoles extrait={extrait} className="text-sm leading-tight text-nuit-doux" />
          : <span className="block truncate text-sm leading-tight text-nuit-doux">{s.titlePinyin || s.artist}</span>}
      </button>
    </li>
  );

  return (
    <PopoverIlot id="rechercher" ancre="rechercher" largeur={340} label={t("appMusiciens.ilots.rechercher")} onFermer={onFermer}>
      <label className="mx-1.5 mt-1 flex h-10 items-center gap-2 rounded-[10px] bg-nuit-groupe px-3 focus-within:ring-2 focus-within:ring-white/70">
        <Icone nom="rechercher" taille={18} className="shrink-0 text-nuit-doux" />
        <input
          type="search"
          data-champ-recherche
          value={requete}
          onChange={(e) => setRequete(e.target.value)}
          placeholder={t("appMusiciens.recherche.placeholder")}
          aria-label={t("appMusiciens.ilots.rechercher")}
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-nuit-doux"
        />
      </label>
      <div className="max-h-[min(60dvh,520px)] overflow-y-auto overscroll-contain pb-1">
        {dansCeChant.length > 0 && (
          <section data-groupe-recherche="ceChant">
            {titre(t("appMusiciens.recherche.ceChant"))}
            <ul>
              {dansCeChant.map((s) => (
                <li key={s.uid}>
                  <button type="button" data-resultat-section={s.uid} onClick={() => { onFermer(); onAller(s.page); }} className="flex w-full items-start gap-2.5 rounded-[10px] px-3 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-nuit-groupe">
                    <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--sec-${s.cle})` }} />
                    <span className="min-w-0 flex-1">
                      <span className="flex gap-2 text-base font-medium leading-tight"><span className="truncate">{s.nom}</span><span className="shrink-0 text-sm font-normal text-nuit-doux">{t("performance.pageShort", { n: s.page - debutChant + 1 })}</span></span>
                      {extraitsCeChant.has(s.uid)
                        ? <ExtraitParoles extrait={extraitsCeChant.get(s.uid)!} className="text-sm leading-tight text-nuit-doux" />
                        : <span className="block truncate text-sm leading-tight text-nuit-doux">{extrait(s.texte, qPlie)}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {recents.length > 0 && (
          <section data-groupe-recherche="recents">
            {titre(t("appMusiciens.chants.filtres.recents"))}
            <ul>{recents.map((s) => ligneChant(s, "r"))}</ul>
          </section>
        )}
        {!(songs && chants.length === 0 && parParoles.length > 0) && <section data-groupe-recherche="chants">
          {titre(q ? t("appMusiciens.recherche.chants") : t("appMusiciens.chants.filtres.tous"))}
          {!songs && erreur ? (
            <div role="alert" className="flex flex-wrap items-center gap-x-3 px-3 text-sm text-nuit-doux">
              <span>{t("appMusiciens.chants.erreur")}</span>
              <button type="button" data-recherche-reessayer onClick={reessayer} className="min-h-11 rounded-lg px-1 font-semibold text-white underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">{t("common.retry")}</button>
            </div>
          ) : !songs ? <p className="px-3 py-2 text-sm text-nuit-doux">{t("common.loading")}</p>
            : chants.length === 0 ? <p className="px-3 py-2 text-sm text-nuit-doux">{parolesEnCours ? t("common.loading") : t("appMusiciens.recherche.aucun")}</p>
            : <ul>{chants.map((s) => ligneChant(s, "c"))}</ul>}
        </section>}
        {parParoles.length > 0 && (
          <section data-groupe-recherche="paroles">
            {titre(t("songs.paroles.groupe"))}
            <ul>{parParoles.map((s) => ligneChant(s, "p", extraits.get(s.slug)))}</ul>
          </section>
        )}
        {parolesEnEchec && <p role="status" className="px-3 py-2 text-sm text-nuit-doux">{t("songs.paroles.echec")}</p>}
      </div>
    </PopoverIlot>
  );
}

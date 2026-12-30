"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePathname, useRouter } from "next/navigation";
import Fuse from "fuse.js";
import { useSongsIndex } from "@/hooks/useSongsIndex";
import { OPTIONS_RECHERCHE_CHANTS } from "@/lib/setlist/bibliotheque";
import { lireRecents } from "@/lib/musiciens/memoire";
import type { SongIndexEntry } from "@/types/song";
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
 *  ouvert qui la contiennent (un toucher saute à la page), puis les chants (titre, pinyin, auteur ; FR et 中文). */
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
  const recents = useMemo(() => (q || !songs ? [] : lireRecents().flatMap((slug) => songs.filter((s) => s.slug === slug)).slice(0, 5)), [q, songs]);
  const qPlie = plier(q);
  const dansCeChant = q ? sections.filter((s) => plier(`${s.nom} ${s.texte}`).includes(qPlie)) : [];

  const jouer = (slug: string) => {
    onFermer();
    const vers = `/musiciens/chants/${encodeURIComponent(slug)}`;
    if (slug !== slugCourant || (adresse.startsWith("/musiciens/chants/") && adresse.replace(/\/$/, "") !== vers)) router.push(vers);
  };
  const titre = (texte: string) => <p className="px-3 pb-1 pt-3 text-[13px] font-semibold uppercase tracking-[0.04em] text-[#98989f]">{texte}</p>;
  const ligneChant = (s: SongIndexEntry, groupe: string) => (
    <li key={`${groupe}-${s.slug}`}>
      <button type="button" data-resultat-chant={s.slug} onClick={() => jouer(s.slug)} className="w-full rounded-[10px] px-3 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-[#2c2c2e]">
        <span className={`block truncate text-[15px] leading-tight ${s.slug === slugCourant ? "font-bold" : "font-medium"}`}>{s.title}</span>
        <span className="block truncate text-[13px] leading-tight text-[#98989f]">{s.titlePinyin || s.artist}</span>
      </button>
    </li>
  );

  return (
    <PopoverIlot id="rechercher" ancre="rechercher" largeur={340} label={t("appMusiciens.ilots.rechercher")} onFermer={onFermer}>
      <label className="mx-1.5 mt-1 flex h-10 items-center gap-2 rounded-[10px] bg-[#2c2c2e] px-3 focus-within:ring-2 focus-within:ring-white/70">
        <Icone nom="rechercher" taille={18} className="shrink-0 text-[#98989f]" />
        <input
          type="search"
          data-champ-recherche
          value={requete}
          onChange={(e) => setRequete(e.target.value)}
          placeholder={t("appMusiciens.recherche.placeholder")}
          aria-label={t("appMusiciens.ilots.rechercher")}
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#98989f]"
        />
      </label>
      <div className="max-h-[min(60dvh,520px)] overflow-y-auto overscroll-contain pb-1">
        {dansCeChant.length > 0 && (
          <section data-groupe-recherche="ceChant">
            {titre(t("appMusiciens.recherche.ceChant"))}
            <ul>
              {dansCeChant.map((s) => (
                <li key={s.uid}>
                  <button type="button" data-resultat-section={s.uid} onClick={() => { onFermer(); onAller(s.page); }} className="flex w-full items-start gap-2.5 rounded-[10px] px-3 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-[#2c2c2e]">
                    <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--sec-${s.cle})` }} />
                    <span className="min-w-0 flex-1">
                      <span className="flex gap-2 text-[15px] font-medium leading-tight"><span className="truncate">{s.nom}</span><span className="shrink-0 text-[13px] font-normal text-[#98989f]">{t("performance.pageShort", { n: s.page - debutChant + 1 })}</span></span>
                      <span className="block truncate text-[13px] leading-tight text-[#98989f]">{extrait(s.texte, qPlie)}</span>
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
        <section data-groupe-recherche="chants">
          {titre(q ? t("appMusiciens.recherche.chants") : t("appMusiciens.chants.filtres.tous"))}
          {!songs && erreur ? (
            <div role="alert" className="flex flex-wrap items-center gap-x-3 px-3 text-sm text-[#98989f]">
              <span>{t("appMusiciens.chants.erreur")}</span>
              <button type="button" data-recherche-reessayer onClick={reessayer} className="min-h-11 rounded-lg px-1 font-semibold text-white underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">{t("common.retry")}</button>
            </div>
          ) : !songs ? <p className="px-3 py-2 text-sm text-[#98989f]">{t("common.loading")}</p>
            : chants.length === 0 ? <p className="px-3 py-2 text-sm text-[#98989f]">{t("appMusiciens.recherche.aucun")}</p>
            : <ul>{chants.map((s) => ligneChant(s, "c"))}</ul>}
        </section>
      </div>
    </PopoverIlot>
  );
}

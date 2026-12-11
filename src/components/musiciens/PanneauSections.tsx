"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Icone } from "./Icones";
import { PanneauLateral } from "./PanneauLateral";

export type OngletSections = "sections" | "reperes" | "setlist";

export type LigneSection = { uid: string; nom: string; cle: string; page: number };
export type LigneRepere = { page: number; nom?: string };
export type LigneSommaire = { uid: string; titre: string; sous?: string; cle?: string; rang?: number; page: number; courant: boolean };

const ONGLETS: OngletSections[] = ["sections", "reperes", "setlist"];

/** Panneau Sections (D9, planche bande 3 bis) : structure du chant en couleurs, pages marquées, sommaire de la setlist
 *  en cours. Un toucher saute à la page. Il remplace, dans l'app, le menu Repères et le tiroir Sommaire. Les numéros de
 *  page sont ceux du chant (« p. 2 » = 2ᵉ page du chant). */
export function PanneauSections({ epingle, sections, reperes, sommaire, pageCourante, debutChant, onAller, onRetirerRepere, onFermer }: {
  epingle: boolean;
  sections: LigneSection[];
  reperes: LigneRepere[];
  /** Absent : chant joué seul, sans onglet Setlist. */
  sommaire?: LigneSommaire[];
  /** Page affichée, dans la numérotation du lecteur. */
  pageCourante: number;
  /** Première page du chant en cours dans le lecteur. */
  debutChant: number;
  onAller: (page: number) => void;
  onRetirerRepere: (page: number) => void;
  onFermer: () => void;
}) {
  const { t } = useTranslation();
  const onglets = sommaire ? ONGLETS : ONGLETS.filter((o) => o !== "setlist");
  const [onglet, setOnglet] = useState<OngletSections>("sections");
  const pageDuChant = (p: number) => t("performance.pageShort", { n: p - debutChant + 1 });
  // La section en cours : la dernière qui commence au plus tard sur la page affichée.
  const pageSection = sections.reduce((m, s) => (s.page <= pageCourante && s.page > m ? s.page : m), -1);
  const sectionCourante = sections.find((s) => s.page === pageSection)?.uid;
  const ligne = "flex min-h-[50px] w-full items-center gap-3 rounded-[10px] px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-[#2c2c2e]";
  const vide = (texte: string) => <p className="px-4 py-3 text-sm text-[#98989f]">{texte}</p>;

  let corps: React.ReactNode;
  if (onglet === "sections") corps = sections.length === 0 ? vide(t("appMusiciens.sections.aucuneSection")) : (
    <ol className="px-2 pb-4">
      {sections.map((s) => {
        const courante = s.uid === sectionCourante;
        return (
          <li key={s.uid}>
            <button type="button" data-section={s.uid} aria-current={courante || undefined} onClick={() => onAller(s.page)} className={`${ligne} ${courante ? "bg-[#3a3a3c]" : ""}`}>
              <span aria-hidden="true" data-pastille={s.cle} className="h-3 w-3 shrink-0 rounded-full" style={{ background: `var(--sec-${s.cle})` }} />
              <span className={`min-w-0 flex-1 truncate text-[15px] ${courante ? "font-bold" : "font-medium"}`}>{s.nom}</span>
              <span className="shrink-0 text-[13px] tabular-nums text-[#98989f]">{pageDuChant(s.page)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
  else if (onglet === "reperes") corps = reperes.length === 0 ? vide(t("appMusiciens.sections.aucunRepere")) : (
    <ol className="px-2 pb-4">
      {reperes.map((r) => (
        <li key={r.page} data-repere={r.page - debutChant} className={`flex items-center rounded-[10px] ${r.page === pageCourante ? "bg-[#3a3a3c]" : ""}`}>
          <button type="button" onClick={() => onAller(r.page)} aria-current={r.page === pageCourante || undefined} className={`${ligne} flex-1`}>
            <Icone nom="sections" taille={18} className="shrink-0 text-[#98989f]" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{pageDuChant(r.page)}{r.nom ? <span className="font-normal text-[#98989f]"> · {r.nom}</span> : null}</span>
          </button>
          <button type="button" data-retirer-repere onClick={() => onRetirerRepere(r.page)} aria-label={t("appMusiciens.sections.retirer", { page: pageDuChant(r.page) })} title={t("appMusiciens.sections.retirer", { page: pageDuChant(r.page) })} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#98989f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
            <Icone nom="fermer" taille={16} />
          </button>
        </li>
      ))}
    </ol>
  );
  else corps = (
    <ol className="px-2 pb-4">
      {(sommaire ?? []).map((c) => (
        <li key={c.uid}>
          <button type="button" data-sommaire={c.uid} aria-current={c.courant || undefined} onClick={() => onAller(c.page)} className={`${ligne} ${c.courant ? "bg-[#3a3a3c]" : ""}`}>
            <span className="w-5 shrink-0 text-center text-[13px] font-bold tabular-nums text-[#98989f]">{c.rang ?? "+"}</span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-[15px] leading-tight ${c.courant ? "font-bold" : "font-medium"}`}>{c.titre}</span>
              {c.sous && <span className="block truncate text-[13px] leading-tight text-[#98989f]">{c.sous}</span>}
            </span>
            {c.cle && <b className="shrink-0 text-[13px] font-bold">{c.cle}</b>}
          </button>
        </li>
      ))}
    </ol>
  );

  return (
    <PanneauLateral id="panneau-sections" epingle={epingle} onFermer={onFermer} labelFermer={t("appMusiciens.fermer")} titre={t("appMusiciens.ilots.sections")}>
      <div role="tablist" aria-label={t("appMusiciens.ilots.sections")} className="mx-3 mb-2 flex shrink-0 rounded-full bg-[#2c2c2e] p-0.5">
        {onglets.map((o) => (
          <button
            key={o}
            type="button"
            role="tab"
            aria-selected={onglet === o}
            data-onglet-sections={o}
            onClick={() => setOnglet(o)}
            className={`h-[30px] flex-1 rounded-full text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${onglet === o ? "bg-white text-[#1c1c1e]" : "text-[#f2f2f7]"}`}
          >
            {t(`appMusiciens.sections.onglets.${o}`)}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{corps}</div>
    </PanneauLateral>
  );
}

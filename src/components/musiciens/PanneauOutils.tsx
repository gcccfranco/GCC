"use client";

import { DessinInterrupteur, INTERRUPTEUR_NUIT } from "@/components/ui/switch";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { useProfile } from "@/lib/firebase/users";
import { datesServies, loadPlanningData } from "@/lib/planning/names";
import { canSeeSetlist } from "@/lib/access";
import { getSetlistsFrom } from "@/lib/firebase/setlists";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { loadJianpuManifest } from "@/lib/jianpu/images";
import { copierAVenir } from "@/lib/musiciens/horsLigne";
import { entreesMusiciens, type EntreeMusiciens } from "@/lib/navigation";
import { aujourdhuiLocal } from "@/lib/setlist/liste";
import { Icone, type NomIcone } from "./Icones";
import { PanneauLateral } from "./PanneauLateral";
import { adresseGcc } from "@/lib/musiciens/retrait";
import { useLuAuNavigateur } from "@/hooks/useMonte";
import { useSetLanguage } from "@/lib/I18nProvider";

const estIPhoneInstalle = () => /iPhone/.test(navigator.userAgent) && (navigator as Navigator & { standalone?: boolean }).standalone === true;

const CHEMINS: Record<EntreeMusiciens, string> = { accords: "/accords", harmonie: "/harmonie", theorie: "/harmonie/cours", rd2000: "/harmonie/rd2000" };
const ICONES: Record<EntreeMusiciens, NomIcone> = { accords: "accords", harmonie: "harmonie", theorie: "theorie", rd2000: "rd2000" };
const ZH: Record<EntreeMusiciens, string | undefined> = { accords: "和弦", harmonie: "和声", theorie: "乐理", rd2000: undefined };

/** Outils (D4, planche bande 6) : tiroir droit de 280 px. Ce chant ; Musiciens (filtré par les accès) ; Pratique ;
 *  Réglages ; « Ouvrir GCC » tout en bas. */
export function PanneauOutils({ epingle, onAnnoter, onMaVersion, idees, onMetronome, onDiapason, onReglages, onFermer }: {
  epingle: boolean;
  onAnnoter?: () => void;
  onMaVersion?: () => void;
  /** Idées d'harmonie sur ce chant : interrupteur ; absent sans l'accès Harmonie. */
  idees?: { allume: boolean; set: (v: boolean) => void };
  onMetronome: () => void;
  onDiapason: () => void;
  onReglages: () => void;
  onFermer: () => void;
}) {
  const { t, i18n } = useTranslation();
  const zh = i18n.language.startsWith("zh");
  const setLanguage = useSetLanguage();
  const { user, profile } = useProfile();
  const acces = useAccesHarmonie();
  const [copie, setCopie] = useState<"" | "enCours" | number | "incomplet" | "echec">("");
  const gcc = useLuAuNavigateur(adresseGcc, "/planning/");
  const iPhone = useLuAuNavigateur(estIPhoneInstalle, false);

  const copier = async () => {
    if (!user) return;
    setCopie("enCours");
    try {
      const aujourdhui = aujourdhuiLocal();
      // Comme « À venir » du panneau Setlists : le planning fait aussi voir les cultes où l'on sert.
      const [lues, planning] = await Promise.all([getSetlistsFrom(aujourdhui, 30, { strict: true }), loadPlanningData().catch(() => null)]);
      const dates = planning && profile?.planningName ? datesServies(planning, profile.planningName) : undefined;
      const avenir = lues.filter((s) => !s.isDraft && (!s.isPrivate || s.ownerId === user.uid) && canSeeSetlist(user, profile, s, dates));
      const { nombre, complet } = await copierAVenir(user.uid, avenir, await loadJianpuManifest());
      setCopie(complet ? nombre : "incomplet");
    } catch {
      setCopie("echec");
    }
  };

  const ligne = (icone: NomIcone, libelle: string, sous: string | undefined, contenu: { onClick?: () => void; href?: string; droite?: ReactNode; dessous?: ReactNode; data: string }) => {
    const corps = (
      <>
        <Icone nom={icone} taille={20} trait={1.6} className="shrink-0 text-nuit-doux" />
        {/* Un libellé long (« Copier mes setlists pour le hors-ligne ») passe à la ligne plutôt que d'être coupé. La glose chinoise passe à la ligne entière, jamais coupée au milieu (« 和 » / « 声建议 »). */}
        <span className="min-w-0 flex-1 py-2.5 text-base font-medium leading-tight">{libelle}{sous && !zh ? <span className="ml-1.5 whitespace-nowrap text-sm font-normal text-nuit-doux">{sous}</span> : null}{contenu.dessous}</span>
        {contenu.droite}
      </>
    );
    const classe = "flex min-h-11 w-full items-center gap-3 px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-[#3a3a3c]";
    return (
      <li key={contenu.data}>
        {contenu.href
          ? <Link href={contenu.href} data-outil={contenu.data} onClick={onFermer} className={classe}>{corps}</Link>
          : <button type="button" data-outil={contenu.data} onClick={contenu.onClick} className={classe}>{corps}</button>}
      </li>
    );
  };
  const groupe = (titre: ReactNode, lignes: ReactNode[]) => (
    <section className="mb-4">
      {titre && <h3 className="px-4 pb-1.5 text-sm font-semibold text-nuit-doux">{titre}</h3>}
      <ul className="mx-3 divide-y divide-[#3a3a3c] overflow-hidden rounded-lg bg-nuit-groupe">{lignes}</ul>
    </section>
  );
  const entrees = entreesMusiciens(acces);
  const etatCopie = copie === "enCours" ? "…" : copie === "echec" ? t("appMusiciens.erreur") : copie === "incomplet" ? t("appMusiciens.outils.copieIncomplete") : typeof copie === "number" ? t("appMusiciens.outils.copiees", { count: copie }) : undefined;

  return (
    <PanneauLateral id="panneau-outils" cote="droite" largeur={280} epingle={epingle} onFermer={onFermer} labelFermer={t("appMusiciens.fermer")} titre={<>{t("appMusiciens.ilots.outils")}{!zh && <small className="text-sm font-normal text-nuit-doux">工具</small>}</>}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1">
        {(onAnnoter || onMaVersion || idees) && groupe(t("appMusiciens.outils.ceChant"), [
          onAnnoter && ligne("annoter", t("appMusiciens.ilots.annoter"), "标注", { onClick: () => { onFermer(); onAnnoter(); }, data: "annoter" }),
          onMaVersion && ligne("maVersion", t("appMusiciens.menuChant.maVersion"), "我的段落顺序", { onClick: () => { onFermer(); onMaVersion(); }, data: "maVersion" }),
          idees && ligne("idee", t("appMusiciens.outils.idees"), "和声建议", {
            onClick: () => idees.set(!idees.allume),
            data: "idees",
            droite: <DessinInterrupteur allume={idees.allume} className={INTERRUPTEUR_NUIT} />,
          }),
        ])}
        {entrees.length > 0 && groupe(<>{t("appMusiciens.outils.musiciens")}{!zh && <span className="ml-1 font-normal">乐手</span>}</>, entrees.map((e) =>
          ligne(ICONES[e], t(`musiciens.entrees.${e}`), ZH[e], { href: `/musiciens${CHEMINS[e]}/`, data: e })))}
        {groupe(t("appMusiciens.outils.pratique"), [
          ligne("metronome", t("appMusiciens.ilots.metronome"), "节拍器", { onClick: () => { onFermer(); onMetronome(); }, data: "metronome" }),
          ligne("diapason", t("appMusiciens.ilots.diapason"), "定音", { onClick: () => { onFermer(); onDiapason(); }, data: "diapason" }),
          // Une action, pas un interrupteur : le libellé dit ce que le toucher fait (F2 n° 9, 17/12/2026).
          ligne("horsLigne", t("appMusiciens.outils.horsLigne"), "离线", {
            onClick: () => void copier(),
            data: "horsLigne",
            // Sous le libellé : à côté, il l'écrasait sur cinq lignes dans ce tiroir de 280 px.
            dessous: etatCopie && <span role="status" className="mt-1 block text-sm font-normal text-nuit-doux">{etatCopie}</span>,
          }),
        ])}
        {groupe(null, [
          // § 8 n° 16 : l'app suivait la langue de l'appareil, sans réglage. Le même que celui du Profil de GCC.
          ligne("langue", t("moi.language"), "语言", {
            onClick: () => setLanguage(zh ? "fr" : "zh-CN"),
            data: "langue",
            droite: <span className="shrink-0 text-sm text-nuit-doux">{zh ? "中文" : t("moi.french")}</span>,
          }),
          ligne("reglages", t("appMusiciens.outils.reglages"), "设置", { onClick: () => { onFermer(); onReglages(); }, data: "reglages" }),
        ])}
      </div>
      <a href={gcc} data-ouvrir-gcc className="flex shrink-0 items-center gap-3 border-t border-[#3a3a3c] px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-white"><Image src="/logo.png" alt="" width={32} height={32} className="h-8 w-8 object-contain" /></span>
        <span className="min-w-0">
          <b className="block text-base">{t("appMusiciens.outils.ouvrirGcc")}</b>
          <small className="block text-sm text-nuit-doux">{t("appMusiciens.outils.ouvrirGccSous")}{iPhone ? <><br />{t("appMusiciens.outils.safari")}</> : null}</small>
        </span>
      </a>
    </PanneauLateral>
  );
}

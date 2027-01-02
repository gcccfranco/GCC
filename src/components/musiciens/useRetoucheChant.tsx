"use client";

import { useEffect, useInsertionEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { EditLineSheet, type EditLineTarget } from "@/components/setlists/EditLineSheet";
import { MyStructureSheet, type MyStructureTarget } from "@/components/setlists/MyStructureSheet";
import { PartagerMaPartition } from "@/components/partition/PartagerMaPartition";
import type { LigneTouchee, RetoucheLecteur } from "@/components/performance/PerformanceMode";
import type { TraitsParChant } from "@/components/performance/hooks/useTraitsAncres";
import type { SongContent } from "@/lib/api/songs";
import { decalerTraits, nbLignes } from "@/lib/annotations/decaler";
import { reposerListe } from "@/lib/partition/rebaser";
import { deleteSourceLines, insererApresLaLigne, materializeSectionCopy, replaceSourceLine } from "@/lib/chordpro/editSource";
import { parseChordPro } from "@/lib/chordpro/parser";
import type { PartitionDeChant } from "@/lib/firebase/partitions";
import { historyAuthor } from "@/lib/firebase/setlistHistory";
import type { UserProfile } from "@/types/user";
import { lire, resoudreConflit, type Lecture } from "@/lib/partition/lecture";
import { useMesPartitions } from "@/lib/partition/useMesPartitions";
import { pastillesDuPlan, type PastillePassage } from "@/lib/setlist/passages";
import { idDeSection, ordreAvecCopies, structUidAt } from "@/lib/setlist/sectionOrigins";
import { semitonesTo } from "@/lib/transpose";
import { poserLIdee } from "@/lib/harmonie/appliquer";
import { compter } from "@/lib/usage";
import type { ChordProLine } from "@/types/chordPro";
import type { ElementTrait } from "@/types/partition";
import type { SetlistItem } from "@/types/setList";

type Cible = EditLineTarget & {
  srcLine: number;
  pinyinSrcLine?: number;
  jianpuSrcLine?: number;
  /** Section jouée plusieurs fois par ma structure, et le rang du passage touché. */
  repeatedSectionId?: string;
  structIndex?: number;
  plan?: PastillePassage[];
};

/** Ma partition d'un chant joué seul dans GCC Louange (lot BC, BC-2) : ce qui se lit, « Version lue », la retouche d'une
 *  ligne par le Crayon, l'ordre de mes sections et mes traits. Il n'y a pas de setlist, donc pas de couche du culte :
 *  la couche du dessous est le chant d'origine. Sans compte ou sans chant, tout est vide. */
export function useRetoucheChant(slug: string, contenu: SongContent | null | undefined, uid: string | undefined, profile: UserProfile | null) {
  const { t } = useTranslation();
  const slugs = useMemo(() => [slug], [slug]);
  const mp = useMesPartitions(uid, slugs);
  const origine = contenu?.source;
  const mienne = mp.mes[slug] ?? null;
  const lecture: Lecture | undefined = useMemo(
    () => (uid && origine !== undefined
      ? lire({ origine, culte: null, mienne, partagees: mp.partagees.filter((p) => p.slug === slug), choix: mp.choix[slug] })
      : undefined),
    [uid, origine, slug, mienne, mp.partagees, mp.choix],
  );
  /** Le texte lu (`undefined` : le chant n'est pas chargé). */
  const sourceLue = lecture?.source ?? origine;
  const ast = useMemo(
    () => (contenu && sourceLue !== undefined ? (sourceLue === contenu.source ? contenu.ast : parseChordPro(sourceLue)) : undefined),
    [contenu, sourceLue],
  );
  /** Ma structure, quand je lis ma partition ; sinon l'ordre du chant. */
  const structure = lecture?.valeur === "mienne" && mienne?.structure?.length ? mienne.structure : null;
  const lectures = useMemo(() => (lecture ? { [slug]: lecture } : undefined), [slug, lecture]);
  /** Ce que ma partition change à l'item du lecteur. */
  const surItem: Pick<SetlistItem, "structureOverride"> & Partial<SetlistItem> = {
    ...(lecture?.source ? { contentOverride: lecture.source } : {}),
    structureOverride: structure,
    ...(structure && mienne?.sectionOrigins ? { sectionOrigins: mienne.sectionOrigins } : {}),
    // BC-7b : le calque de la partition lue (la mienne ou une partagée) ; l'origine n'en a pas.
    ...(lecture?.jianpuChords ? { jianpuChords: lecture.jianpuChords } : {}),
  };

  // Traits du Crayon (MP-5) : les miens, toujours ; ceux de la partition partagée que je lis, si son auteur les partage.
  const traits: TraitsParChant = useMemo(() => {
    const partagee = mp.partagees.find((p) => p.slug === slug && p.ownerUid === lecture?.valeur);
    return { [slug]: { miens: mienne?.traits ?? [], autres: partagee?.sharedTraits ? partagee.traits : [] } };
  }, [slug, lecture?.valeur, mienne, mp.partagees]);

  const [cible, setCible] = useState<Cible | null>(null);
  const [portee, setPortee] = useState<"all" | "one">("one");
  const [ordre, setOrdre] = useState<MyStructureTarget | null>(null);
  const [partage, setPartage] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [traitsDeplaces, setTraitsDeplaces] = useState(0);
  const [retour, setRetour] = useState<string | null>(null);
  const minuterieRetour = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dire = (texte: string) => {
    clearTimeout(minuterieRetour.current);
    setRetour(texte);
    minuterieRetour.current = setTimeout(() => setRetour(null), 2500);
  };
  useEffect(() => () => clearTimeout(minuterieRetour.current), []);

  /** Réécrit ma partition (créée au besoin), puis je la lis. `base` = le chant d'origine quand le texte change.
   *  `toutDeSuite` : la page la montre sans attendre le retour de l'écriture (« Essayer », dont le volet est déjà fermé). */
  async function ecrire(patch: Partial<Pick<PartitionDeChant, "content" | "structure" | "sectionOrigins" | "jianpuChords">>, toutDeSuite = false, retracer: (traits: ElementTrait[]) => ElementTrait[] = (traits) => traits): Promise<boolean> {
    if (!uid || origine === undefined) return false;
    // Un trait tout juste tracé part d'abord : écrit après, avec ses anciennes lignes, il écraserait les nouvelles.
    envoyerTraits.current();
    // Lecture de ma partition pas aboutie : on ne réécrit rien (le document existant perdrait son texte, ses traits et son partage).
    if (!mp.charges[slug]) { dire(t("maPartition.erreurEnregistrement")); return false; }
    // Telle qu'elle est maintenant, écritures en route comprises (un trait tout juste tracé).
    const prev = mp.lireLocale(slug);
    // Au retour, on ne ferme que les feuilles d'où l'écriture est partie, pas celle ouverte entre-temps.
    const [cibleDepart, ordreDepart] = [cible, ordre];
    setEnregistrement(true);
    // Une ligne de plus ou de moins : le lecteur oublie ses traits locaux et leur « Annuler », posés sur les anciennes lignes.
    const deplace = typeof patch.content === "string" && nbLignes(patch.content) !== nbLignes(prev?.content ?? prev?.base ?? origine);
    if (deplace && toutDeSuite) setTraitsDeplaces((n) => n + 1);
    try {
      await mp.enregistrer({
        slug,
        ownerUid: uid,
        ownerName: historyAuthor(profile)?.name ?? "",
        base: "content" in patch ? origine : prev?.base ?? origine,
        content: prev?.content ?? null,
        structure: prev?.structure ?? null,
        sectionOrigins: prev?.sectionOrigins,
        jianpuChords: prev?.jianpuChords,
        key: prev?.key ?? null,
        traits: retracer(prev?.traits ?? []),
        sharedWith: prev?.sharedWith ?? [],
        sharedTraits: prev?.sharedTraits ?? false,
        ...patch,
      }, toutDeSuite);
      if (deplace) setTraitsDeplaces((n) => n + 1);
      // Un choix posé sur autre chose que ma partition cacherait ma retouche : je la lis.
      const choisi = mp.choix[slug];
      if (choisi && choisi !== "mienne") mp.choisir(slug, "mienne");
      setCible((c) => (c === cibleDepart ? null : c));
      setOrdre((o) => (o === ordreDepart ? null : o));
      compter("cmd.chant.maVersion");
      return true;
    } catch {
      dire(t("maPartition.erreurEnregistrement"));
      return false;
    } finally {
      setEnregistrement(false);
    }
  }

  /** Une ligne touchée avec l'outil Accord ou Paroles du Crayon. */
  function toucher(ou: LigneTouchee, ligne: ChordProLine) {
    if (!ast || sourceLue === undefined || ligne.srcLine === undefined) return;
    // Pas pendant une écriture : elle n'est pas encore dans le texte lu, la retouche suivante l'effacerait.
    if (enregistrement) { dire(t("profile.saving")); return; }
    // Section jouée plusieurs fois par ma structure : la feuille propose « Seulement ce passage ».
    let repeatedSectionId: string | undefined;
    let structIndex: number | undefined;
    let plan: PastillePassage[] | undefined;
    const sec = structure && ou.sectionUid ? ast.sections.find((s) => s.lines.some((l) => l.srcLine === ligne.srcLine)) : undefined;
    if (structure && sec && structure.filter((ov) => ov === sec.id || idDeSection(ov) === sec.id).length > 1) {
      const j = structure.findIndex((ov, k) => structUidAt(ov, k) === ou.sectionUid);
      if (j !== -1) {
        repeatedSectionId = sec.id;
        structIndex = j;
        // « Une fois chacune » : on ne voit pas quel passage on touche, la feuille montre le plan et le demande.
        if (ou.unique) {
          plan = pastillesDuPlan(structure, ast.sections, mienne?.sectionOrigins, sec.id, t);
          structIndex = undefined;
        }
      }
    }
    setPortee("one");
    const originalKey = ast.metadata.key;
    setCible({
      itemIndex: 0,
      raw: sourceLue.split("\n")[ligne.srcLine] ?? "",
      pinyin: ligne.pinyin ?? null,
      language: ast.metadata.language === "zh" ? "zh" : "fr",
      semitones: semitonesTo(originalKey, ou.cle),
      targetKey: ou.cle,
      originalKey,
      srcLine: ligne.srcLine,
      pinyinSrcLine: ligne.pinyinSrcLine,
      jianpuSrcLine: ligne.jianpuSrcLine,
      repeatedSectionId,
      structIndex,
      plan,
      cible: ou.cible,
    });
  }

  /** La retouche de la ligne touchée : `fabriquer` rend le nouveau texte. « Seulement ce passage » copie d'abord la
   *  section dans mon texte et fait pointer ce passage de ma structure vers la copie. */
  function retoucher(fabriquer: (source: string, c: Cible) => string) {
    if (!cible || sourceLue === undefined) return;
    const mat = portee === "one" && structure && cible.repeatedSectionId !== undefined && cible.structIndex !== undefined
      ? materializeSectionCopy(sourceLue, cible.repeatedSectionId) : null;
    const decale = (n?: number) => (n === undefined || !mat ? n : n + mat.lineOffset);
    const c: Cible = mat ? { ...cible, srcLine: cible.srcLine + mat.lineOffset, pinyinSrcLine: decale(cible.pinyinSrcLine), jianpuSrcLine: decale(cible.jianpuSrcLine) } : cible;
    const prochain = fabriquer(mat?.source ?? sourceLue, c);
    if (prochain === sourceLue) {
      setCible(null);
      return;
    }
    void ecrire({
      content: prochain === origine ? null : prochain,
      ...(mat ? {
        structure: structure!.map((ov, k) => (k === cible.structIndex ? `${mat.newSectionId}-${k}` : ov)),
        sectionOrigins: { ...mienne?.sectionOrigins, [mat.newSectionId]: cible.repeatedSectionId! },
      } : {}),
    }, false, (traits) => decalerTraits(traits, mat?.source ?? sourceLue, prochain, mat ? { de: cible.repeatedSectionId!, vers: mat.newSectionId } : undefined));
  }

  // Écritures regroupées (≈ 800 ms), comme dans une setlist : un trait par tracé ferait une écriture par tracé.
  // `depuis` : mes traits au moment du premier geste ; l'écriture ne porte que ce que j'ai changé depuis.
  const enAttente = useRef<{ traits: ElementTrait[]; depuis: ElementTrait[]; minuterie: ReturnType<typeof setTimeout> } | null>(null);
  const [echecTraits, setEchecTraits] = useState(0);
  const enregistrerTraitsRef = useRef<(l: ElementTrait[], depuis: ElementTrait[]) => Promise<boolean>>(async () => false);
  useInsertionEffect(() => {
    enregistrerTraitsRef.current = async (l, depuis) => {
      // Lecture de ma partition pas aboutie : on ne réécrit rien (le document existant perdrait son texte et son partage).
      const rate = () => { dire(t("maPartition.erreurEnregistrement")); setEchecTraits((n) => n + 1); return false; };
      if (!uid || origine === undefined || !mp.charges[slug]) return rate();
      const prev = mp.lireLocale(slug);
      try {
        await mp.enregistrer({
          slug,
          ownerUid: uid,
          ownerName: prev?.ownerName || historyAuthor(profile)?.name || "",
          base: prev?.base ?? origine,
          content: prev?.content ?? null,
          structure: prev?.structure ?? null,
          sectionOrigins: prev?.sectionOrigins,
          jianpuChords: prev?.jianpuChords,
          key: prev?.key ?? null,
          traits: reposerListe(depuis, l, prev?.traits ?? []),
          sharedWith: prev?.sharedWith ?? [],
          sharedTraits: prev?.sharedTraits ?? false,
        });
        return true;
      } catch {
        return rate();
      }
    };
  });
  const envoyerTraits = useRef(() => {
    const en = enAttente.current;
    if (!en) return;
    clearTimeout(en.minuterie);
    enAttente.current = null;
    void enregistrerTraitsRef.current(en.traits, en.depuis);
  });
  useEffect(() => {
    // Sortie de la page, de l'onglet ou du lecteur : pas d'attente des 800 ms.
    const envoyer = envoyerTraits.current;
    const cache = () => { if (document.visibilityState === "hidden") envoyer(); };
    window.addEventListener("pagehide", envoyer);
    document.addEventListener("visibilitychange", cache);
    return () => { window.removeEventListener("pagehide", envoyer); document.removeEventListener("visibilitychange", cache); envoyer(); };
  }, []);
  function traitsChanges(_slug: string, l: ElementTrait[], immediat?: boolean): Promise<boolean> | void {
    const depuis = enAttente.current?.depuis ?? mp.lireLocale(slug)?.traits ?? [];
    if (enAttente.current) clearTimeout(enAttente.current.minuterie);
    enAttente.current = null;
    if (immediat) return enregistrerTraitsRef.current(l, depuis);
    enAttente.current = { traits: l, depuis, minuterie: setTimeout(() => { enAttente.current = null; void enregistrerTraitsRef.current(l, depuis); }, 800) };
  }

  const retouche: RetoucheLecteur = {
    onLigne: toucher,
    /** « Garder une copie » : la partition partagée que je lis devient la mienne. */
    onGarderCopie: () => {
      const p = mp.partagees.find((x) => x.slug === slug && x.ownerUid === lecture?.valeur);
      if (p) mp.garderUneCopie(p, historyAuthor(profile)?.name ?? "").catch(() => dire(t("maPartition.erreurEnregistrement")));
    },
    /** BC-7c : régler un conflit de ma partition, la même écriture qu'avait le site (`resoudreConflit`). */
    onConflit: (_slug, index, choix) => {
      if (!lecture?.modifiable) return;
      const p = resoudreConflit(lecture, index, choix, mp.lireLocale(slug) ?? undefined);
      if (p) mp.enregistrer(p).catch(() => dire(t("maPartition.erreurEnregistrement")));
    },
    /** BC-7b : les accords du calque 简谱 retouchés, dans ma partition. */
    onJianpu: (_ou, next) => ecrire({ jianpuChords: next }),
    /** BC-8 : « Essayer dans Ma version » : l'idée, dite dans la tonalité du volet, se pose dans le texte que je lis.
     *  Montrée tout de suite (point 2). Pas pendant une écriture (relecture) : une retouche en route n'est pas encore dans
     *  le texte lu, la suivante l'effacerait ; et une idée montrée puis refusée partirait avec la suivante. */
    onEssayer: enregistrement ? undefined : ({ tonalite, changements }) => {
      if (sourceLue === undefined) return;
      const prochain = poserLIdee(sourceLue, changements, tonalite);
      if (prochain !== sourceLue) void ecrire({ content: prochain === origine ? null : prochain }, true);
    },
  };

  const feuilles = (
    <>
      {retour && (
        <div role="status" data-retour-chant className="fixed bottom-[calc(1.5rem+var(--sab))] left-1/2 z-[10020] -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-sm text-background shadow-lg">
          {retour}
        </div>
      )}
      <EditLineSheet
        target={cible}
        saving={enregistrement}
        repeatScope={cible?.repeatedSectionId !== undefined && !cible.plan ? portee : undefined}
        onRepeatScope={setPortee}
        passages={cible?.plan}
        passage={cible?.plan ? (portee === "all" ? "all" : cible.structIndex ?? null) : undefined}
        onPassage={(p) => {
          setPortee(p === "all" ? "all" : "one");
          if (p !== "all") setCible((cur) => (cur ? { ...cur, structIndex: p } : cur));
        }}
        onClose={() => setCible(null)}
        onSaveLine={(newRaw) => {
          // Ligne inchangée (y compris pinyin encore sur sa ligne séparée) : rien à écrire.
          if (cible && newRaw === sourceLue?.split("\n")[cible.srcLine]) return setCible(null);
          retoucher((source, c) => {
            const next = replaceSourceLine(source, c.srcLine, newRaw);
            // Le pinyin est désormais dans la ligne : sa ligne séparée disparaît.
            return c.pinyinSrcLine !== undefined ? deleteSourceLines(next, [c.pinyinSrcLine]) : next;
          });
        }}
        onInsertAfter={(newRaw, ligne) => retoucher((source, c) => insererApresLaLigne(source, c, newRaw, ligne))}
        onDeleteLine={() => retoucher((source, c) => deleteSourceLines(source, [c.srcLine, ...(c.pinyinSrcLine !== undefined ? [c.pinyinSrcLine] : []), ...(c.jianpuSrcLine !== undefined ? [c.jianpuSrcLine] : [])]))}
        surLecteur
      />
      <MyStructureSheet target={ordre} saving={enregistrement} onClose={() => setOrdre(null)} onSave={(s) => void ecrire({ structure: s ?? ordreAvecCopies(null, ordre?.ast.sections.map((x) => x.id) ?? [], mienne?.structure ?? null, mienne?.sectionOrigins) })} surLecteur />
      {/* BC-3 : « Partager ma partition… » d'Options › Version lue. Sans setlist, l'équipe proposée est celle du prochain culte qui joue ce chant. */}
      {uid && <PartagerMaPartition surLecteur ouvert={partage} onOpenChange={setPartage} slug={slug} uid={uid} setlistId={null} mp={mp} />}
    </>
  );

  return {
    surItem,
    lectures,
    choisirLecture: (_slug: string, valeur: string) => mp.choisir(slug, valeur),
    retouche,
    /** « Ma version » du menu du chant : l'ordre de mes sections. */
    ouvrirOrdre: () => { if (ast) setOrdre({ ast, structure: mienne?.structure ?? null, presidency: null, chantSeul: true }); },
    ouvrirPartage: () => setPartage(true),
    traits,
    traitsChanges,
    echecTraits,
    traitsDeplaces,
    chantsCharges: { [slug]: !!mp.charges[slug] },
    partitionsEnEchec: mp.echecs,
    traitsEnAttente: mp.enAttente,
    feuilles,
  };
}

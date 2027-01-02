"use client";

import { Pilule } from "@/components/ui/pilule";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { useProfile } from "@/lib/firebase/users";
import { reseauMuet } from "@/lib/firebase/restauration";
import { useReessai } from "@/hooks/useReessai";
import { createSetlist, getMySetlists, getSetlist, getSetlists, getSetlistsFrom, modifierSetlist } from "@/lib/firebase/setlists";
import { canEditSetlist, canSeeSetlist, creatableCategories } from "@/lib/access";
import { datesServies, loadPlanningData } from "@/lib/planning/names";
import { listerCopies } from "@/lib/setlist/copieHorsLigne";
import { aujourdhuiLocal } from "@/lib/setlist/liste";
import { itemDeChant } from "@/lib/musiciens/ajoutSetlist";
import { rangJoue, suivreDernier } from "@/lib/musiciens/memoire";
import { formatDate, langueCourte } from "@/lib/utils/formatDate";
import { titreAffiche } from "@/lib/fetes/droits";
import { depuisGcc } from "@/lib/musiciens/retrait";
import { useLuAuNavigateur } from "@/hooks/useMonte";
import { useSongsIndex } from "@/hooks/useSongsIndex";
import { useRechercheParoles } from "@/hooks/useRechercheParoles";
import { ExtraitParoles } from "@/components/songs/ExtraitParoles";
import type { FSSetlist, SetlistItem } from "@/types/setList";
import type { SongIndexEntry } from "@/types/song";
import { useFocusModal } from "./focusModal";
import { Icone } from "./Icones";
import { PanneauLateral } from "./PanneauLateral";

export type Dossier = "aVenir" | "passees" | "miennes";
const DOSSIERS: Dossier[] = ["aVenir", "passees", "miennes"];
/** Passées : les 12 derniers mois au plus, les plus récentes d'abord. */
const PASSEES_MAX = 40;

const estChant = (it: SetlistItem) => it.type !== "transition" && it.type !== "proposition" && !!it.songSlug;
/** Les items que le lecteur compte (`?chant=<n>`, useEntreeLouange) : ni transition ni proposition, dans l'ordre de la
 *  setlist. Une fusion compte, même si le panneau ne l'affiche pas. */
const itemsLecteur = (items: SetlistItem[]) => items.filter((x) => x.type !== "transition" && x.type !== "proposition");
const rangLecteur = (items: SetlistItem[], it: SetlistItem) => itemsLecteur(items).indexOf(it) + 1;
/** L'item que joue le lecteur, cherché dans cette version de la setlist : le lecteur peut en avoir une autre (un chant
 *  inséré, un ordre changé). Même chant, au plus près de son rang `joue` ; chant inconnu : l'item de ce rang. */
export function itemJoue(items: SetlistItem[], joue: number, slug: string | undefined): { item: SetlistItem; rang: number } | null {
  const comptes = itemsLecteur(items).map((item, i) => ({ item, rang: i + 1 }));
  if (!slug) return comptes[joue - 1] ?? null;
  return comptes.filter(({ item }) => item.songSlug === slug || item.fusionSongs?.some((f) => f.songSlug === slug))
    .sort((a, b) => Math.abs(a.rang - joue) - Math.abs(b.rang - joue))[0] ?? null;
}
const memeChant = (a: SetlistItem) => (b: SetlistItem) => b.songSlug === a.songSlug && b.position === a.position;

/** Panneau Setlists (D2, D10, T4) : dossiers automatiques (À venir, Passées, Mes setlists), sans nouvelle donnée ;
 *  setlist ouverte (toucher un chant l'ouvre dans le lecteur), renommer, réordonner, ajouter un chant (feuille à
 *  deux volets), créer une setlist (privée, dans « Mes setlists »). Écritures par `src/lib/firebase/setlists.ts`. */
export function PanneauSetlists({ epingle, plein = false, setlistCourante, slugJoue, aAjouter, onFermer, onAllerChant, onModifiee }: {
  epingle: boolean;
  /** Écran d'accueil de l'app (D13) : le panneau seul, sur toute la largeur au téléphone, sans bouton Fermer. */
  plein?: boolean;
  /** Setlist jouée par le lecteur : elle s'ouvre directement dans le panneau. */
  setlistCourante?: string;
  /** Le chant qu'y joue le lecteur. */
  slugJoue?: string;
  /** Menu du chant, « Ajouter à une setlist… » (T6) : une setlist ouverte offre d'y ajouter ce chant. */
  aAjouter?: { slug: string; titre: string; cle?: string | null };
  onFermer?: () => void;
  /** Ouvre le lecteur dans cette setlist, sur son n-ième chant (1-based). */
  onAllerChant: (id: string, rang: number, item?: SetlistItem) => void;
  /** Une setlist a été écrite (titre, ordre, chant ajouté). */
  onModifiee?: (id: string, items: SetlistItem[]) => void;
}) {
  const { t, i18n } = useTranslation();
  const { user, profile, loading, echec: echecProfil } = useProfile();
  // Sans le profil, le tri par droits rendrait « aucune setlist » : on attend sa lecture, les copies en attendant.
  const profilPasLu = !profile && (loading || echecProfil);
  const [listes, setListes] = useState<Record<Dossier, FSSetlist[]> | null>(null);
  const [echec, setEchec] = useState(false);
  const [echecs, setEchecs] = useState(0);
  const [essai, setEssai] = useState(0);
  useReessai(echecs, () => setEssai((n) => n + 1));
  const listesLues = useRef(false);
  const [copies, setCopies] = useState<FSSetlist[]>([]);
  const [dossier, setDossier] = useState<Dossier | null>(plein ? "aVenir" : null);
  const [ouverte, setOuverte] = useState<FSSetlist | null>(null);
  const [idDemande, setIdDemande] = useState<string | null>(setlistCourante ?? null);
  const [mode, setMode] = useState<"lire" | "ordre" | "renommer">("lire");
  const [ajout, setAjout] = useState(false);
  // Écritures en route, l'une après l'autre : deux « + » de suite partent chacun de la setlist que l'autre a écrite.
  const [enCours, setEnCours] = useState(0);
  const fileEcritures = useRef<Promise<unknown>>(Promise.resolve());
  // Le dernier échec et ce qu'il visait (`null` : une création) : dit sur cette setlist, ou en haut du panneau si on l'a quittée.
  const [echecEcriture, setEchecEcriture] = useState<{ id: string | null; titre: string } | null>(null);
  // Compte les changements d'écran : une création qui aboutit après l'un d'eux n'ouvre pas sa setlist.
  const ecran = useRef(0);
  // Nouvelle setlist : son nom se saisit dans le panneau (avant : `window.prompt`, une fenêtre du navigateur).
  const [creation, setCreation] = useState(false);
  // Le chant que joue le lecteur, surligné dans sa setlist ; il suit les tours de page (panneau épinglé).
  const joue = useSyncExternalStore(suivreDernier, () => (setlistCourante ? rangJoue(setlistCourante) : 0), () => 0);

  // Lecture des trois dossiers (une fois par ouverture du panneau).
  useEffect(() => {
    if (!user) return;
    let vivant = true;
    const aujourdhui = aujourdhuiLocal();
    // Sans réseau, les copies gardées sur l'appareil restent jouables (n° 414) : les prochaines d'abord.
    const montrerCopies = async (siVide: boolean) => {
      const gardees = (await listerCopies(user.uid)).map((c) => c.setlist);
      const passee = (s: FSSetlist) => (s.date < aujourdhui ? 1 : 0);
      if (!vivant || (!siVide && (listesLues.current || !gardees.length))) return;
      setCopies(gardees.sort((a, b) => passee(a) - passee(b) || (passee(a) ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))));
      setEchec(true);
    };
    // Réseau qui traîne ou muet : les copies en attendant la réponse, qui les remplace.
    const lent = setTimeout(() => void montrerCopies(echecProfil), reseauMuet() ? 500 : 3_000);
    Promise.all([
      getSetlistsFrom(aujourdhui, 30, { strict: true }),
      getSetlists(true),
      getMySetlists(user.uid, true),
      loadPlanningData().catch(() => null),
    ]).then(([avenir, toutes, miennes, planning]) => {
      const dates = planning && profile?.planningName ? datesServies(planning, profile.planningName) : undefined;
      const visible = (s: FSSetlist) => !s.isDraft && (!s.isPrivate || s.ownerId === user.uid) && canSeeSetlist(user, profile, s, dates);
      const passees = toutes.filter((s) => s.date && s.date < aujourdhui && !s.isPrivate && visible(s)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, PASSEES_MAX);
      if (!vivant || profilPasLu) return;
      listesLues.current = true;
      setEchec(false);
      setEchecs(0);
      setListes({ aVenir: avenir.filter((s) => s.date >= aujourdhui && !s.isPrivate && visible(s)), passees, miennes });
    }).catch(async () => {
      await montrerCopies(true);
      if (vivant) setEchecs((n) => n + 1);
    }).finally(() => { if (!profilPasLu) clearTimeout(lent); });
    return () => { vivant = false; clearTimeout(lent); };
  }, [user, profile, profilPasLu, echecProfil, essai]);

  // La setlist demandée (celle du lecteur, ou touchée dans un dossier) : relue pour avoir ses chants à jour.
  useEffect(() => {
    if (!idDemande) return;
    let vivant = true;
    void getSetlist(idDemande).then((s) => { if (vivant) { setOuverte(s); setIdDemande(null); } }).catch(() => { if (vivant) setIdDemande(null); });
    return () => { vivant = false; };
  }, [idDemande]);

  const peutModifier = !!(user && ouverte && canEditSetlist(user, profile, ouverte));
  const chants = useMemo(() => (ouverte ? [...ouverte.items].sort((a, b) => a.position - b.position).filter(estChant) : []), [ouverte]);

  // `data` en fonction : les chants s'écrivent depuis la setlist relue à l'instant, pas depuis la copie lue à
  // l'ouverture du panneau (ce qu'un autre y a ajouté entre-temps reste). `null` : rien à écrire, la copie est rafraîchie.
  // Au retour, la setlist ouverte n'est remplacée que si c'est encore celle-là.
  const ecrire = useCallback((s: FSSetlist, data: Partial<FSSetlist> | ((frais: FSSetlist) => Partial<FSSetlist> | null)): Promise<boolean> => {
    const poser = (maj: FSSetlist) => setOuverte((o) => (o?.id === maj.id ? maj : o));
    setEchecEcriture(null);
    setEnCours((n) => n + 1);
    const suite = fileEcritures.current.then(async () => {
      try {
        const { setlist: maj, ecrit } = await modifierSetlist(s.id, typeof data === "function" ? data : () => data);
        poser(maj);
        if (!ecrit) return false;
        setListes((l) => l && (Object.fromEntries(DOSSIERS.map((d) => [d, l[d].map((x) => (x.id === s.id ? maj : x))])) as Record<Dossier, FSSetlist[]>));
        onModifiee?.(s.id, maj.items);
        return true;
      } catch {
        setEchecEcriture({ id: s.id, titre: s.title });
        return false;
      } finally {
        setEnCours((n) => n - 1);
      }
    });
    fileEcritures.current = suite;
    return suite;
  }, [onModifiee]);

  const deplacer = (i: number, sens: -1 | 1) => {
    if (!ouverte) return;
    const j = i + sens;
    if (j < 0 || j >= chants.length) return;
    // On échange les positions des deux chants ; transitions et propositions gardent la leur. Les deux chants se
    // retrouvent dans la setlist relue (même chant, même position) : s'ils ont bougé entre-temps, rien ne s'écrit.
    const a = chants[i], b = chants[j];
    void ecrire(ouverte, (frais) => {
      const fa = frais.items.find(memeChant(a)), fb = frais.items.find(memeChant(b));
      if (!fa || !fb) return null;
      const items = frais.items.map((it) => (it === fa ? { ...it, position: fb.position } : it === fb ? { ...it, position: fa.position } : it));
      // L'ordre du tableau suit les positions : le lecteur compte les chants dans l'ordre du tableau.
      return { items: items.sort((x, y) => x.position - y.position) };
    });
  };
  const ajouterSlug = (slug: string, cle?: string | null) => (ouverte
    ? ecrire(ouverte, (frais) => (frais.items.some((it) => it.songSlug === slug) ? null : { items: [...frais.items, itemDeChant(slug, cle, frais.items)] }))
    : Promise.resolve(false));
  const ajouter = (chant: SongIndexEntry) => ajouterSlug(chant.slug, chant.recommendedKey);
  const creer = async (titre: string) => {
    if (!user || !titre || enCours) return;
    const depart = ecran.current;
    setEchecEcriture(null);
    setEnCours((n) => n + 1);
    try {
      const data: Omit<FSSetlist, "id" | "createdAt"> = {
        title: titre, leader: "", category: (profile && creatableCategories(profile)[0]) || "Culte Francophone", date: aujourdhuiLocal(),
        language: "mixed", notes: "", items: [], isPrivate: true, isDraft: false, ownerId: user.uid,
      };
      const id = await createSetlist(data);
      const nouvelle: FSSetlist = { ...data, id, createdAt: new Date() };
      setListes((l) => l && { ...l, miennes: [nouvelle, ...l.miennes] });
      // Le nom saisi reste tant que la setlist n'existe pas ; ensuite il part, même si on a changé d'écran (pas de doublon).
      setCreation(false);
      if (depart !== ecran.current) return;
      setDossier("miennes");
      setOuverte(nouvelle);
    } catch {
      setEchecEcriture({ id: null, titre });
    } finally {
      setEnCours((n) => n - 1);
    }
  };

  const venuDeGcc = useLuAuNavigateur(depuisGcc, false);
  const langue = langueCourte(i18n.language);
  const changerDEcran = () => { ecran.current += 1; setEchecEcriture(null); };
  const retour = () => {
    changerDEcran();
    if (ajout) { setAjout(false); return; }
    if (ouverte) {
      // Setlist ouverte d'emblée (celle du lecteur) : le retour mène à son dossier, pas à la racine.
      if (dossier === null && listes) setDossier(DOSSIERS.find((d) => listes[d].some((x) => x.id === ouverte.id)) ?? null);
      setOuverte(null); setIdDemande(null); setMode("lire");
      return;
    }
    setDossier(null);
  };
  const alerteEchec = echecEcriture && (
    <p role="alert" data-echec-ecriture className="px-4 py-2 text-sm text-[#f26969]">
      {echecEcriture.id !== null && echecEcriture.id !== ouverte?.id ? `${echecEcriture.titre} : ` : ""}{t("appMusiciens.setlists.echecEcriture")}
    </p>
  );
  const dejaDedans = !!aAjouter && chants.some((it) => it.songSlug === aAjouter.slug);
  const echecIci = !!echecEcriture && echecEcriture.id === ouverte?.id;
  const joueIci = ouverte && ouverte.id === setlistCourante ? itemJoue(ouverte.items, joue, slugJoue)?.item : undefined;
  const auRacine = !ouverte && dossier === null;
  const titre = ouverte ? titreAffiche(ouverte, langue) : dossier ? t(`appMusiciens.setlists.dossiers.${dossier}`) : t("appMusiciens.ilots.setlists");
  const bouton = "grid h-9 w-9 place-items-center rounded-full bg-nuit-groupe text-nuit-texte focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70";

  const ligne = (s: FSSetlist) => (
    <li key={s.id}>
      <button type="button" data-setlist={s.id} onClick={() => { changerDEcran(); setOuverte(s); setIdDemande(s.id); }} className={`flex min-h-12 w-full flex-col justify-center rounded-[10px] px-3 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-nuit-groupe ${s.id === setlistCourante ? "bg-[#3a3a3c] font-bold" : ""}`}>
        <span className="truncate text-base font-medium">{titreAffiche(s, langue)}</span>
        <span className="truncate text-sm text-nuit-doux">{[s.date ? formatDate(s.date, i18n.language) : "", t("appMusiciens.setlists.nombreChants", { count: s.items.filter(estChant).length })].filter(Boolean).join(" · ")}</span>
      </button>
    </li>
  );
  let corps: React.ReactNode;
  if (idDemande && !ouverte) corps = <p className="px-4 py-3 text-sm text-nuit-doux">{t("common.loading")}</p>;
  else if (ouverte) {
    corps = (
      <div data-setlist-ouverte={ouverte.id} className="px-2 pb-6">
        <p className="px-3 pb-2 text-sm text-nuit-doux">{ouverte.date ? formatDate(ouverte.date, i18n.language) : ""}</p>
        {mode === "renommer" && (
          <form className="mx-2 mb-3 flex gap-2" onSubmit={(e) => {
            e.preventDefault();
            const v = new FormData(e.currentTarget).get("titre")?.toString().trim();
            if (v) void ecrire(ouverte, { title: v }).then((ok) => ok && setMode("lire"));
          }}>
            <input name="titre" defaultValue={ouverte.title} autoFocus aria-label={t("appMusiciens.setlists.renommer")} className="min-w-0 flex-1 rounded-lg bg-nuit-groupe px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-white/70" />
            <button type="submit" className="rounded-full bg-white px-4 text-[14px] font-semibold text-nuit">{t("appMusiciens.ok")}</button>
          </form>
        )}
        {aAjouter && (
          <button type="button" data-ajouter-ici disabled={dejaDedans || !peutModifier || enCours > 0} onClick={() => void ajouterSlug(aAjouter.slug, aAjouter.cle)} className="mx-2 mb-3 flex min-h-11 w-[calc(100%-1rem)] items-center gap-2 rounded-[10px] bg-white px-3 text-left text-[14px] font-semibold text-nuit disabled:bg-nuit-groupe disabled:text-nuit-doux">
            <Icone nom={dejaDedans ? "coche" : "plus"} taille={18} />
            <span className="min-w-0 flex-1 truncate">{t(dejaDedans ? "appMusiciens.menuChant.dejaIci" : "appMusiciens.menuChant.ajouterIci", { titre: aAjouter.titre })}</span>
          </button>
        )}
        {chants.length === 0 && <p className="px-3 py-2 text-sm text-nuit-doux">{t("appMusiciens.setlists.vide")}</p>}
        <ol>
          {chants.map((it, i) => (
            <li key={`${it.songSlug}-${it.position}`} data-chant-setlist={it.songSlug} aria-current={it === joueIci ? "true" : undefined} className="flex items-center gap-1 rounded-[10px] aria-[current=true]:bg-[#3a3a3c] aria-[current=true]:font-bold">
              <button type="button" disabled={mode === "ordre"} onClick={() => onAllerChant(ouverte.id, rangLecteur(ouverte.items, it), it)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-[10px] px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-nuit-groupe">
                <span className="w-5 shrink-0 text-right text-sm tabular-nums text-nuit-doux">{i + 1}</span>
                <TitreChant slug={it.songSlug!} cle={it.keyOverride} />
              </button>
              {mode === "ordre" && (
                <span className="flex shrink-0">
                  <button type="button" data-monter onClick={() => deplacer(i, -1)} disabled={i === 0 || enCours > 0} aria-label={t("appMusiciens.setlists.monter")} className="grid h-11 w-10 place-items-center disabled:opacity-30"><Icone nom="chevron" className="rotate-180" /></button>
                  <button type="button" data-descendre onClick={() => deplacer(i, 1)} disabled={i === chants.length - 1 || enCours > 0} aria-label={t("appMusiciens.setlists.descendre")} className="grid h-11 w-10 place-items-center disabled:opacity-30"><Icone nom="chevron" /></button>
                </span>
              )}
            </li>
          ))}
        </ol>
        {peutModifier && (
          <div className="mt-3 flex flex-wrap gap-2 px-2">
            <button type="button" data-action="ajouter" onClick={() => setAjout(true)} className="flex h-9 items-center gap-1.5 rounded-full bg-nuit-groupe px-3 text-[14px] font-semibold"><Icone nom="plus" taille={16} />{t("appMusiciens.setlists.ajouterChant")}</button>
            <button type="button" data-action="ordre" aria-pressed={mode === "ordre"} onClick={() => setMode(mode === "ordre" ? "lire" : "ordre")} className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold ${mode === "ordre" ? "bg-white text-nuit" : "bg-nuit-groupe"}`}><Icone nom="poignee" taille={16} />{t(mode === "ordre" ? "appMusiciens.setlists.ordreFini" : "appMusiciens.setlists.reordonner")}</button>
            <button type="button" data-action="renommer" onClick={() => setMode(mode === "renommer" ? "lire" : "renommer")} className="flex h-9 items-center rounded-full bg-nuit-groupe px-3 text-[14px] font-semibold">{t("appMusiciens.setlists.renommer")}</button>
          </div>
        )}
        {echecIci && !ajout && alerteEchec}
      </div>
    );
  } else if (echec) corps = (
    <>
      <p className="px-4 py-3 text-sm text-nuit-doux">{t("appMusiciens.erreur")}{copies.length > 0 && ` ${t("appMusiciens.setlists.surAppareil")}`}</p>
      {copies.length > 0 && <ul data-copies className="px-2 pb-6">{copies.map(ligne)}</ul>}
    </>
  );
  else if (!listes) corps = <p className="px-4 py-3 text-sm text-nuit-doux">{t("common.loading")}</p>;
  else if (dossier === null) corps = (
    <ul className="px-2 pt-1">
      {DOSSIERS.map((d) => (
        <li key={d}>
          <button type="button" data-dossier={d} onClick={() => setDossier(d)} className="flex min-h-12 w-full items-center gap-3 rounded-[10px] px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 active:bg-nuit-groupe">
            <Icone nom="dossier" taille={24} trait={1.5} className="text-nuit-doux" />
            <span className="min-w-0 flex-1 text-base font-medium">{t(`appMusiciens.setlists.dossiers.${d}`)}</span>
            <span className="text-sm text-nuit-doux">{t("appMusiciens.setlists.nombre", { count: listes[d].length })}</span>
            <Icone nom="chevronDroite" taille={18} className="text-nuit-doux" />
          </button>
        </li>
      ))}
    </ul>
  );
  else corps = listes[dossier].length ? (
    <ul className="px-2 pb-6">
      {listes[dossier].map(ligne)}
    </ul>
  ) : <p className="px-4 py-3 text-sm text-nuit-doux">{t("appMusiciens.setlists.aucune")}</p>;
  const noteDossier = !ouverte && dossier === "passees" && listes && listes.passees.length >= PASSEES_MAX
    ? <p data-note-passees className="px-5 pb-6 text-sm text-nuit-doux">{t("appMusiciens.setlists.passeesMax", { count: PASSEES_MAX })}</p>
    : null;
  const formulaireCreation = creation && (
    <form data-creer-setlist className="mx-4 mb-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void creer(new FormData(e.currentTarget).get("titre")?.toString().trim() ?? ""); }}>
      <input name="titre" autoFocus required aria-label={t("appMusiciens.setlists.nomNouvelle")} placeholder={t("appMusiciens.setlists.nomNouvelle")} className="min-w-0 flex-1 basis-40 rounded-lg bg-nuit-groupe px-3 py-2 text-base outline-none placeholder:text-nuit-doux focus-visible:ring-2 focus-visible:ring-white/70" />
      <button type="submit" disabled={enCours > 0} className="min-h-11 rounded-full bg-white px-4 text-[14px] font-semibold text-nuit disabled:opacity-50">{t("appMusiciens.ok")}</button>
      <button type="button" onClick={() => { changerDEcran(); setCreation(false); }} className="min-h-11 rounded-full bg-nuit-groupe px-4 text-[14px] font-semibold">{t("appMusiciens.annuler")}</button>
    </form>
  );

  return (
    <PanneauLateral
      id="panneau-setlists"
      epingle={epingle}
      plein={plein}
      onFermer={onFermer}
      labelFermer={t("appMusiciens.fermer")}
      titre={
        <>
          {!auRacine && !(plein && dossier === "aVenir" && !ouverte) && (
            <button type="button" data-retour onClick={retour} aria-label={t("appMusiciens.retour")} title={t("appMusiciens.retour")} className={`shrink-0 ${bouton}`}><Icone nom="retour" /></button>
          )}
          <span className="truncate">{titre}</span>
        </>
      }
      actions={auRacine || (dossier === "miennes" && !ouverte) || (plein && dossier === "aVenir" && !ouverte) ? (
        <button type="button" data-action="creer" onClick={() => setCreation(true)} aria-label={t("appMusiciens.setlists.creer")} title={t("appMusiciens.setlists.creer")} className={bouton}><Icone nom="plus" taille={18} /></button>
      ) : undefined}
    >
      {venuDeGcc && (
        <Link href="/moi" data-retour-gcc className="mx-2 -mt-1 flex min-h-11 items-center gap-1 self-start rounded-[10px] px-2 text-base font-semibold text-nuit-texte focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
          <Icone nom="retour" taille={18} />GCC
        </Link>
      )}
      {plein && dossier === "aVenir" && !ouverte && (
        <button type="button" data-dossier-racine onClick={() => setDossier(null)} className="mx-4 mb-1 self-start text-sm font-semibold text-nuit-doux underline-offset-2 hover:underline">{t("appMusiciens.setlists.tousDossiers")}</button>
      )}
      {formulaireCreation}
      {!echecIci && alerteEchec}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{corps}{noteDossier}</div>
      {ajout && ouverte && <FeuilleAjout setlist={ouverte} chants={chants} onAjouter={ajouter} onFermer={() => setAjout(false)} alerte={echecIci ? alerteEchec : null} />}
    </PanneauLateral>
  );
}

/** Titre d'un chant de la setlist, lu dans l'index (le titre n'est pas dans l'item). */
function TitreChant({ slug, cle }: { slug: string; cle?: string | null }) {
  const { songs } = useSongsIndex();
  const s = songs?.find((x) => x.slug === slug);
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-base font-medium">{s?.title ?? slug}</span>
      <span className="block truncate text-xs text-nuit-doux">{[cle || s?.originalKey, s?.artist].filter(Boolean).join(" · ")}</span>
    </span>
  );
}

/** Feuille « ajouter un chant » (planche, bande 3) : à gauche la setlist, à droite tous les chants avec recherche ; au
 *  téléphone un seul volet et un segmenté. Feuille centrée sombre sur voile. */
function FeuilleAjout({ setlist, chants, onAjouter, onFermer, alerte }: { setlist: FSSetlist; chants: SetlistItem[]; onAjouter: (c: SongIndexEntry) => Promise<boolean>; onFermer: () => void; alerte?: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const { songs } = useSongsIndex();
  const racine = useRef<HTMLDivElement>(null);
  useFocusModal(racine, true);
  const [requete, setRequete] = useState("");
  const [volet, setVolet] = useState<"setlist" | "chants">("chants");
  const dans = new Set(chants.map((c) => c.songSlug));
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const q = norm(requete.trim());
  const trouves = (songs ?? []).filter((s) => !q || norm(`${s.title} ${s.titlePinyin ?? ""} ${s.artist}`).includes(q)).slice(0, 80);
  // Puis, comme dans Rechercher, les chants dont les paroles contiennent la recherche.
  const { extraits, echec: parolesEnEchec } = useRechercheParoles(requete);
  const parTitre = new Set(trouves.map((s) => s.slug));
  const parParoles = (songs ?? []).filter((s) => extraits.has(s.slug) && !parTitre.has(s.slug));
  const listeSetlist = (
    <ol data-volet="setlist" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
      {chants.map((c, i) => <li key={`${c.songSlug}-${c.position}`} className="flex gap-3 px-2 py-2 text-[14px]"><span className="w-5 text-right tabular-nums text-nuit-doux">{i + 1}</span><TitreChant slug={c.songSlug!} cle={c.keyOverride} /></li>)}
    </ol>
  );
  const listeChants = (
    <div data-volet="chants" className="flex min-h-0 flex-1 flex-col">
      <input type="search" value={requete} onChange={(e) => setRequete(e.target.value)} placeholder={t("appMusiciens.setlists.chercher")} aria-label={t("appMusiciens.setlists.chercher")} className="mx-3 mb-2 rounded-lg bg-nuit-groupe px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-white/70" />
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {[...trouves, ...parParoles].map((s, i) => (
          <Fragment key={s.slug}>
          {parParoles.length > 0 && i === trouves.length && <li role="presentation" data-groupe-paroles className="px-2 pb-1 pt-3 text-sm font-semibold text-nuit-doux">{t("songs.paroles.groupe")}</li>}
          <li data-ajout-chant={s.slug} className="flex items-center gap-2 px-2 py-1.5">
            <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-medium">{s.title}</span>{i >= trouves.length ? <ExtraitParoles extrait={extraits.get(s.slug)!} className="text-xs text-nuit-doux" /> : <span className="block truncate text-xs text-nuit-doux">{s.artist}</span>}</span>
            {dans.has(s.slug)
              ? <span className="text-xs text-nuit-doux">{t("appMusiciens.setlists.dejaDedans")}</span>
              : <button type="button" onClick={() => void onAjouter(s)} aria-label={t("appMusiciens.setlists.ajouterCe", { titre: s.title })} className="grid h-9 w-9 place-items-center rounded-full bg-nuit-groupe"><Icone nom="plus" taille={18} /></button>}
          </li>
          </Fragment>
        ))}
        {parolesEnEchec && <li role="presentation" className="px-2 py-2 text-sm text-nuit-doux">{t("songs.paroles.echec")}</li>}
      </ul>
    </div>
  );
  return (
    <div className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/45 p-3" onClick={(e) => { if (e.target === e.currentTarget) onFermer(); }}>
      <div ref={racine} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("appMusiciens.setlists.ajouterChant")} data-feuille-ajout className="outline-none flex h-[min(640px,90vh)] w-[min(760px,100%)] flex-col overflow-hidden rounded-2xl bg-nuit text-nuit-texte shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
        <div className="flex min-h-[52px] items-center justify-between gap-2 px-4">
          <h3 className="truncate text-[16px] font-bold">{titreAffiche(setlist, langueCourte(i18n.language))}</h3>
          <button type="button" onClick={onFermer} className="flex h-8 items-center gap-1 rounded-full bg-white px-3 text-sm font-bold text-nuit"><Icone nom="coche" taille={16} trait={2.4} />{t("appMusiciens.ok")}</button>
        </div>
        {alerte}
        <Pilule nuit remplit haut="h-[30px]" className="mx-3 mb-2 md:hidden" label={t("appMusiciens.setlists.ajouterChant")} choisie={volet} onChoix={setVolet}
          valeurs={(["setlist", "chants"] as const).map((v) => ({ id: v, nom: t(`appMusiciens.setlists.volets.${v}`) }))} />
        <div className="flex min-h-0 flex-1">
          <div className={`min-h-0 flex-1 flex-col border-white/10 md:flex md:border-r ${volet === "setlist" ? "flex" : "hidden"}`}>{listeSetlist}</div>
          <div className={`min-h-0 flex-1 flex-col md:flex ${volet === "chants" ? "flex" : "hidden"}`}>{listeChants}</div>
        </div>
      </div>
    </div>
  );
}

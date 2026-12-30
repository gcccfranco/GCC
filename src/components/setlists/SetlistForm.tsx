"use client";

import { useState, useEffect, useInsertionEffect, useMemo, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { arrayMove } from "@dnd-kit/sortable";
import { Check } from "lucide-react";
import {
  RESTRICTED_CATEGORIES,
  ALL_CATEGORIES,
  authHeader,
  createSetlist,
  getSetlistAvecVersion,
  ErreurFirestore, SetlistModifiee,
  updateSetlist,
  deleteSetlist,
} from "@/lib/firebase/setlists";
import { useProfile } from "@/lib/firebase/users";
import { creatableCategories, isAdminUser, canDeleteSetlist, canSetSetlistTeam } from "@/lib/access";
import type { FSSetlist } from "@/types/setList";
import { notifierSetlistPrete, type RolePartage } from "@/lib/setlist/partage";
import { loadPlanningData, setlistSeances, normalizeName, type PlanningData, type SetlistSeance } from "@/lib/planning/names";
import { messageErreur } from "@/lib/refus";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  type FormItem,
  type FormFusionItem,
  type FormListItem,
  type FusionMixedSectionForm,
  isFormChant,
  isFormFusion,
  insererA,
  isFormTransition,
  buildFormItems,
  makeDefaultSections,
  changerTonaliteFusion,
} from "@/lib/setlist/formItems";
import { champsChanges, garderSaisie, lireSaisie, oublierSaisie, reprendre, type Champs, type SaisieGardee } from "@/lib/setlist/reprise";
import { formatJourMois } from "@/lib/utils/formatDate";
import { suivreEnregistrement } from "@/lib/setlist/enregistrementsEnCours";
import { Bandeau } from "@/components/layout/Bandeau";
import { buildSetlistItems, detectSetlistLanguage } from "@/lib/setlist/buildSetlistItems";
import { historyAuthor, recordCreation, recordHistory, type HistoryPass } from "@/lib/firebase/setlistHistory";
import type { SectionsOf } from "@/lib/setlist/history";
import type { SongIndexEntry } from "@/types/song";
import { nextUid } from "@/lib/uid";
import type { Preremplissage } from "@/lib/setlist/prochainsServices";
import { todayIso } from "@/lib/scene/dimanches";

import { FREE_CATEGORIES } from "@/lib/firebase/setlists";
import { useEditeurDeuxColonnes } from "@/hooks/useEditeurDeuxColonnes";
import { EditeurDeuxColonnes, type ProprietesEditeur } from "@/components/setlists/editeur/EditeurDeuxColonnes";
import type { ContexteFeteEditeur } from "@/components/setlists/editeur/EnTeteEditeur";
import { SongProposalDrawer } from "@/components/songs/SongProposalDrawer";
import { EditeurFeuilles } from "@/components/setlists/editeur/EditeurFeuilles";
import { compter } from "@/lib/usage";

export interface SetlistFormInitial {
  title: string;
  date: string;
  leader: string;
  category: string;
  moment?: "matin" | "soir";
  notes: string;
  isPrivate: boolean;
  ownerId: string | null;
  /** L'équipe de la setlist (docs/spec-partage-setlist.md). */
  editeurs?: string[];
  rolesPartage?: Record<string, RolePartage>;
  /** Setlist d'un passage de fête (docs/spec-chants-fetes.md) : ses droits ne sont pas ceux d'une setlist ordinaire. */
  fete?: FSSetlist["fete"];
  items: FormListItem[];
  /** La setlist telle que lue en base, et sa version : ce que l'enregistrement compare avant d'écrire. */
  lue: FSSetlist;
  version: string | null;
  /** Saisie d'une visite précédente, encore en attente d'un choix (les champs ci-dessus en viennent). */
  reprise?: SaisieGardee;
}

interface SetlistFormProps {
  mode: "create" | "edit";
  /** Requis en mode edit */
  setlistId?: string;
  songs: SongIndexEntry[];
  /** État initial (mode edit) — lu une seule fois au montage */
  initial?: SetlistFormInitial;
  /** Création depuis « Pour quel service ? » (lot U5 bis) : catégorie, date et
   *  moment du service ; la présidence est relue au planning. Lu au montage. */
  prefill?: Preremplissage;
  /** Mode modification d'une setlist de fête : le passage, pour l'en-tête (docs/spec-chants-fetes.md, CF19). */
  contexteFete?: ContexteFeteEditeur;
  /** « Prendre l'autre version » (mode modification) : relire la setlist et repartir d'elle. */
  onRecharger?: () => void;
}

/** Titre automatique « Catégorie JJ/MM [Soir] » (éditable). */
function titreAuto(t: TFunction, category: string, dateISO: string, mom: "matin" | "soir" | undefined): string {
  const catLabel = t("categories." + category, { defaultValue: category });
  const [, mm, dd] = dateISO.split("-");
  const m = mom ? (mom === "soir" ? " Soir" : " Matin") : "";
  return `${catLabel} ${dd}/${mm}${m}`;
}

/** Déclenche la notif « setlist prête » en mode auto après une sauvegarde.
 *  Le serveur n'envoie que si la setlist a ≥ 4 chants et n'a pas déjà prévenu
 *  l'équipe. Fire-and-forget : tout échec (réseau, droits) est silencieux. */
async function notifySetlistReady(setlistId: string): Promise<void> {
  try {
    const headers = await authHeader();
    await fetch("/api/push/notify-setlist", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ setlistId, auto: true }),
    });
  } catch {
    /* réseau indisponible */
  }
}

/** Clé de la création en cours parmi les saisies gardées sur l'appareil. */
const NOUVELLE = "nouvelle";

export function SetlistForm({ mode, setlistId, songs, initial, prefill, contexteFete, onRecharger }: SetlistFormProps) {
  // Ordinateur et tablette en paysage : la piste 2 en deux colonnes (lot U5 bis, T3) ;
  // téléphone et tablette en portrait : la liste en grand et des feuilles (T4).
  const deuxColonnes = useEditeurDeuxColonnes();
  const isEdit = mode === "edit";
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user, profile, loading: authLoading } = useProfile();
  const profileRef = useRef(profile);
  useEffect(() => { profileRef.current = profile; }, [profile]);

  // ── Form state ──────────────────────────────────────────
  const [title, setTitle] = useState(
    initial?.title ??
      (prefill?.category && prefill.date ? titreAuto(t, prefill.category, prefill.date, prefill.moment) : ""),
  );
  // Aujourd'hui = date locale (comme « Pour quel service ? ») : en UTC, la nuit donnait la veille.
  const [date, setDate] = useState(initial?.date ?? prefill?.date ?? todayIso());
  const [leader, setLeader] = useState(initial?.leader ?? "");
  const [category, setCategory] = useState(initial?.category ?? prefill?.category ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [isPrivate, setIsPrivate] = useState(initial?.isPrivate ?? false);
  const [items, setItems] = useState<FormListItem[]>(initial?.items ?? []);
  const [moment, setMoment] = useState<"matin" | "soir" | undefined>(initial?.moment ?? prefill?.moment);
  const ownerId = initial?.ownerId ?? null;
  // Setlist d'un passage de fête : jamais de « setlist prête » (CF15).
  const estFete = !!initial?.fete;
  // Chant hors répertoire : le titre cherché pendant que le tiroir « Proposer » est ouvert (CF20).
  const [propositionPour, setPropositionPour] = useState<{ titre: string; index?: number; onAjoutee?: () => void } | null>(null);
  // L'équipe (PS6) : ses champs ne partent que pour qui peut la changer, et un champ vide
  // seulement s'il a déjà existé.
  const [editeurs, setEditeurs] = useState<string[]>(initial?.editeurs ?? []);
  const [rolesPartage, setRolesPartage] = useState<Record<string, RolePartage>>(initial?.rolesPartage ?? {});
  const [equipeEcrite, setEquipeEcrite] = useState(!!initial?.editeurs);
  if (editeurs.length > 0 && !equipeEcrite) setEquipeEcrite(true);
  const peutChangerEquipe =
    !!user &&
    (!isEdit ||
      canSetSetlistTeam(user, profile, { ownerId, isPrivate: initial?.isPrivate, category: initial?.category ?? "", editeurs: initial?.editeurs, fete: initial?.fete } as FSSetlist));
  const visibiliteLecture =
    isEdit && !!user && !canDeleteSetlist(user, profile, { ownerId, isPrivate: initial?.isPrivate, category: initial?.category ?? "", editeurs: initial?.editeurs, fete: initial?.fete } as FSSetlist);

  // ── Sélecteurs planning : présidence (liste) + date (manuelle) ───────────
  const [planning, setPlanning] = useState<PlanningData | null>(null);
  const [leaderOther, setLeaderOther] = useState(false);  // présidence hors liste (saisie libre)

  // ── UI state ────────────────────────────────────────────
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // « Publier » refusé faute d'un champ : le champ manquant se relit à chaque rendu, et le message part dès qu'il est rempli.
  const [publierIncomplet, setPublierIncomplet] = useState(false);

  // ── Enregistrement automatique ──────────────────────────
  // Création : brouillon invisible (isDraft) jusqu'à « Publier ».
  // Modification : chaque changement part ~2 s après, sans bouton.
  const [autoSaveId, setAutoSaveId] = useState<string | null>(null);
  const [autoSaving, setAutoSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [autoSaveError, setAutoSaveError] = useState(false);
  // Quelqu'un d'autre a changé la même chose : la saisie attend un choix, plus rien ne s'écrit.
  const [conflit, setConflit] = useState(false);
  // Le jour d'une saisie reprise d'une visite précédente, tant que son sort n'est pas réglé.
  const [jourReprise, setJourReprise] = useState(initial?.reprise?.jour ?? null);
  const autoSaveIdRef = useRef<string | null>(null);
  useInsertionEffect(() => { autoSaveIdRef.current = autoSaveId; });
  // Id réellement publié (clic « Publier ») — distingue un brouillon publié d'un abandonné.
  const committedIdRef = useRef<string | null>(null);
  // Enregistrements du brouillon, l'un après l'autre. « Publier » attend celui en
  // cours et arrête les suivants : sinon, sur réseau lent, un brouillon parti
  // juste avant repasserait la setlist publiée en brouillon (invisible).
  const draftChainRef = useRef<Promise<void>>(Promise.resolve());
  const publishingRef = useRef(false);
  // La page a été quittée : la fin de « Publier » n'emmène plus personne sur la setlist.
  const quitteeRef = useRef(false);

  // Nettoyage au démontage : supprime le brouillon d'autosave s'il a été abandonné
  // (l'utilisateur quitte sans valider) ou si « Créer » a publié un autre document
  // (course). Évite l'accumulation de drafts orphelins invisibles en base.
  useEffect(() => {
    quitteeRef.current = false;
    return () => {
      quitteeRef.current = true;
      const draftId = autoSaveIdRef.current;
      // « Publier » en route : c'est ce document qui devient la setlist, il ne se supprime pas.
      if (!isEdit && draftId && draftId !== committedIdRef.current && !publishingRef.current) {
        // `deleteSetlist` lève désormais sur un refus (lot 10) : personne
        // n'attend ce nettoyage, on ne laisse pas la promesse rejeter seule.
        void deleteSetlist(draftId).catch(() => {});
      }
    };
  }, [isEdit]);

  const loginFrom = isEdit ? `/setlists/${setlistId}/edit` : "/setlists/new";

  // Séances de la catégorie choisie (clé = date|moment)
  const categorySeances = useMemo<(SetlistSeance & { key: string })[]>(() => {
    if (!planning || !category) return [];
    return setlistSeances(planning)
      .filter((s) => s.category === category)
      .map((s) => ({ ...s, key: `${s.date}|${s.moment ?? ""}` }));
  }, [planning, category]);

  // Présidents distincts des séances de la catégorie — alimente le champ Présidence.
  // Dédup par nom normalisé (accents/casse/ponctuation) → pas de "Paul W." ET "Paul W".
  const categoryLeaders = useMemo<string[]>(() => {
    const seen = new Map<string, string>(); // clé normalisée → première graphie
    for (const s of categorySeances) {
      const lead = s.leader.trim();
      if (!lead) continue;
      const k = normalizeName(lead);
      if (!seen.has(k)) seen.set(k, lead);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b, "fr"));
  }, [categorySeances]);

  // Édition : si la présidence enregistrée n'est pas dans la liste, saisie libre.
  const initApplied = useRef(false);
  useEffect(() => {
    if (!isEdit || !planning || initApplied.current) return;
    initApplied.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- saisie libre posée une fois, quand le planning arrive
    if (initial?.leader && !categoryLeaders.includes(initial.leader)) setLeaderOther(true);
  }, [isEdit, planning, categoryLeaders, initial]);

  // Titre auto (éditable) "Catégorie JJ/MM [Soir]" : posé tant que le titre est vide, et
  // refait tant qu'il est encore celui de la règle — il suit alors catégorie, date et moment
  // (sinon « Préparer » le 18/10 puis une autre date gardait « … 18/10 »). Un titre écrit à
  // la main ne bouge plus. `siVide` : un titre vide se remplit (date, présidence), pas au
  // seul choix d'une catégorie ou d'un moment, comme avant.
  const titreSuit = (cat: string, dateISO: string, mom: "matin" | "soir" | undefined, siVide = true) => {
    const genere = !!category && !!date && title === titreAuto(t, category, date, moment);
    if (!cat || !dateISO || !(genere || (siVide && !title.trim()))) return;
    setTitle(titreAuto(t, cat, dateISO, mom));
  };

  const onCategoryChange = (c: string) => {
    setCategory(c);
    setLeaderOther(false);
    setMoment(undefined);
    setLeader("");
    titreSuit(c, date, undefined, false);
  };

  const onMomentChange = (m: "matin" | "soir" | undefined) => {
    setMoment(m);
    titreSuit(category, date, m, false);
  };

  // Date déjà fixée — le service préparé (« Préparer »), la setlist qu'on modifie, ou une
  // date choisie à la main : choisir une présidence ne la déplace plus (sinon la setlist
  // sortait du service, son titre restant à l'ancienne date).
  const dateFixeeRef = useRef(isEdit || !!prefill?.date);

  // Présidence : un président de séance (pré-remplit la date avec sa prochaine
  // séance, modifiable, si la date n'est pas déjà fixée), ou « Autre » (saisie libre).
  const onLeaderSelect = (v: string) => {
    if (v === "__other__") { setLeaderOther(true); setLeader(""); return; }
    setLeaderOther(false);
    setLeader(v);
    if (!v || dateFixeeRef.current) return;
    const key = normalizeName(v);
    const mine = categorySeances.filter((s) => normalizeName(s.leader) === key);
    if (!mine.length) return;
    const today = todayIso();
    // Que des séances passées (les suivantes ne sont pas publiées) : la date reste celle de l'écran.
    const pick = mine.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (!pick) return;
    setDate(pick.date);
    setMoment(pick.moment);
    titreSuit(category, pick.date, pick.moment);
  };

  // Date manuelle : elle est désormais fixée ; titre auto s'il est vide ou encore celui de la règle.
  const onDateChange = (v: string) => {
    dateFixeeRef.current = true;
    setDate(v);
    titreSuit(category, v, moment);
  };

  // Premier champ obligatoire manquant ("" si complet).
  function missingField(): string {
    if (!title.trim()) return t("setlists.form.titleRequired");
    if (!date) return t("setlists.form.dateRequired");
    if (!leader.trim()) return t("setlists.form.leaderRequired");
    if (!category) return t("setlists.form.categoryRequired");
    return "";
  }

  const payload = {
    title: title.trim(),
    leader: leader.trim(),
    category,
    date,
    moment,
    language: detectSetlistLanguage(items),
    notes: notes.trim(),
    items: buildSetlistItems(items),
    isPrivate,
    // Création : le créateur devient propriétaire. Modification : on conserve le propriétaire.
    ownerId: isEdit ? ownerId : (user?.uid ?? null),
    ...(peutChangerEquipe && equipeEcrite
      ? { editeurs, rolesPartage: Object.fromEntries(editeurs.map((u) => [u, rolesPartage[u] ?? "musicien"])) }
      : {}),
  };
  const payloadJson = JSON.stringify(payload);
  const invalidReason = isEdit ? missingField() : "";
  const manquePourPublier = publierIncomplet ? missingField() : "";
  // Dernier état, lu par les minuteries et en quittant la page. L'objet
  // lui-même est envoyé (et non son JSON) : un `moment` retiré doit partir à
  // null pour effacer l'ancien.
  const latestRef = useRef({ json: payloadJson, valid: !invalidReason, payload, editeurs });
  useEffect(() => {
    latestRef.current = { json: payloadJson, valid: !invalidReason, payload, editeurs };
  });

  // Création : le brouillon part au premier changement (un chant, un champ),
  // pas au préremplissage (docs/spec-editeur-setlist.md, Q4) — ouvrir
  // « Préparer » puis fermer l'onglet ne laisse rien en base. L'état de départ
  // est repris quand la présidence arrive du planning.
  const pristineJsonRef = useRef(payloadJson);
  const rebaselineRef = useRef(false);
  const touchedRef = useRef(false);

  // Création : brouillon invisible dans les listes tant que « Publier » n'a pas été touché.
  useEffect(() => {
    if (isEdit) return;
    if (rebaselineRef.current) {
      rebaselineRef.current = false;
      pristineJsonRef.current = payloadJson;
    }
    if (!touchedRef.current && payloadJson === pristineJsonRef.current) return;
    touchedRef.current = true;
    if (!user) return;
    if (!title.trim() || !category) return;
    const timer = setTimeout(() => {
      draftChainRef.current = draftChainRef.current.then(async () => {
        if (publishingRef.current) return;
        setAutoSaving(true);
        try {
          const draft = { ...latestRef.current.payload, isDraft: true };
          if (autoSaveIdRef.current) {
            await updateSetlist(autoSaveIdRef.current, draft);
          } else {
            const id = await createSetlist(draft);
            autoSaveIdRef.current = id;
            setAutoSaveId(id);
          }
          setLastSaved(new Date());
        } catch {
          // silently ignore auto-save errors
        } finally {
          setAutoSaving(false);
        }
      });
    }, 2000);
    return () => clearTimeout(timer);
  }, [isEdit, payloadJson, title, category, user]);

  // Charge le planning pour proposer les séances. Création préremplie
  // (« Préparer ») : la présidence du service y est relue, dans la graphie de
  // la liste des présidences ; ce n'est pas un changement (pas de brouillon).
  const prefillRef = useRef(prefill);
  useEffect(() => {
    loadPlanningData().then((p) => {
      setPlanning(p);
      const pre = prefillRef.current;
      if (!pre?.category || !pre.date || latestRef.current.payload.leader) return;
      const seances = setlistSeances(p).filter((s) => s.category === pre.category);
      const nom = seances
        .find((s) => s.date === pre.date && (s.moment ?? null) === (pre.moment ?? null))
        ?.leader.trim();
      if (!nom) return;
      const graphie = seances.map((s) => s.leader.trim()).find((l) => normalizeName(l) === normalizeName(nom)) ?? nom;
      setLeader(graphie);
      rebaselineRef.current = true;
    });
  }, []);

  // Modification : état enregistré (au montage, celui qui a été chargé).
  const [depart] = useState(() => (initial?.reprise ? JSON.stringify(initial.reprise.enregistre) : payloadJson));
  const savedJsonRef = useRef(depart);
  const savedOnceRef = useRef(false);
  // Historique : le passage part de l'état chargé, écrit dans le format de
  // l'éditeur (comparer au document brut ferait apparaître de faux changements).
  const historyPassRef = useRef<HistoryPass | null>(null);
  const baselineJsonRef = useRef(depart);
  // Sections des chants (avant / après des structures), à jour des chants reçus.
  const sectionsOfRef = useRef<SectionsOf>(() => undefined);
  const songsRef = useRef(songs);
  useEffect(() => {
    songsRef.current = songs;
    sectionsOfRef.current = (slug) => songs.find((s) => s.slug === slug)?.sections;
  });

  // Deux personnes sur la même setlist (src/lib/setlist/reprise.ts). `distantRef` : la setlist en base, à la dernière
  // lecture ou écriture, et sa version. `connuRef` : l'état d'où part la saisie. `tenteRef` : un envoi dont la réponse
  // s'est peut-être perdue, qui n'est donc pas le changement d'un autre.
  const distantRef = useRef<{ champs: Champs; version: string | null }>({ champs: initial?.lue ?? {}, version: initial?.version ?? null });
  const connuRef = useRef<Champs>(initial?.reprise?.connu ?? initial?.lue ?? {});
  const tenteRef = useRef<Champs>({});
  const conflitRef = useRef(false);
  const jourSaisieRef = useRef(jourReprise);
  const abandonRef = useRef(false);
  const uid = user?.uid;

  // Création quittée avant « Publier » (le brouillon en base ne survit pas à la sortie, et n'existe pas sans titre) :
  // ses chants restent sur l'appareil, la création suivante propose de la reprendre.
  const [aReprendre, setAReprendre] = useState<SaisieGardee | null>(null);
  /** Le compte qui remplit ce formulaire : un autre, connecté dans un second onglet, n'en reçoit pas la saisie. */
  const [auteur, setAuteur] = useState<string | null>(null);
  if (!isEdit && !auteur && uid) { // le compte peut arriver après le premier rendu
    setAuteur(uid);
    setAReprendre(lireSaisie(uid, NOUVELLE));
  }
  const avecChantsRef = useRef(false);
  useEffect(() => {
    if (isEdit || !uid || uid !== auteur || publishingRef.current) return;
    if (items.length > 0) {
      const saisie = latestRef.current.payload;
      // Une création gardée attend encore sa réponse : ses chants restent, ceux d'ici à la suite.
      const avant = aReprendre?.saisie.items ?? [];
      const tous = avant.length ? { ...saisie, items: [...avant, ...saisie.items].map((it, k) => ({ ...it, position: k + 1 })) } : saisie;
      garderSaisie(uid, NOUVELLE, { saisie: tous, enregistre: {}, connu: {}, jour: todayIso() });
    } else if (avecChantsRef.current) {
      if (aReprendre) garderSaisie(uid, NOUVELLE, aReprendre);
      else oublierSaisie(uid, NOUVELLE);
    }
    avecChantsRef.current = items.length > 0;
  }, [isEdit, uid, auteur, aReprendre, payloadJson, items.length]);

  function reprendreCreation({ saisie: s }: SaisieGardee) {
    dateFixeeRef.current = true;
    const nom = s.leader ?? "";
    const auPlanning = !!planning && setlistSeances(planning).some((x) => x.category === s.category && normalizeName(x.leader) === normalizeName(nom));
    setTitle(s.title ?? "");
    setCategory(s.category ?? "");
    setDate(s.date ?? todayIso());
    setMoment(s.moment ?? undefined);
    setLeader(nom);
    setLeaderOther(!!nom && !auPlanning);
    setNotes(s.notes ?? "");
    setIsPrivate(!!s.isPrivate);
    setEditeurs(s.editeurs ?? []);
    setRolesPartage(s.rolesPartage ?? {});
    // Des chants déjà choisis ici restent, à la suite.
    setItems((ici) => [...buildFormItems(s.items ?? [], Object.fromEntries(songs.map((x) => [x.slug, x]))), ...ici]);
    setAReprendre(null);
  }

  // Les enregistrements se suivent : un envoi plus ancien ne peut pas arriver après un plus récent.
  const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const historiqueRef = useRef<Promise<void>>(Promise.resolve());

  /** Envoie ce qui a changé depuis le dernier enregistrement (modification seulement). Rend faux si un changement n'est
   *  pas enregistré : champ manquant, choix à faire, écriture refusée. */
  const saveEdit = useCallback(() => {
    const envoiDouteux = () => Object.keys(tenteRef.current).length > 0;
    saveChainRef.current = saveChainRef.current.then(async () => {
      const { json, valid, payload: next } = latestRef.current;
      if (!isEdit || !setlistId || abandonRef.current || (json === savedJsonRef.current && !envoiDouteux())) return true;
      const enregistre = JSON.parse(savedJsonRef.current) as Champs;
      /** La saisie reste à l'écran, et sur l'appareil si la page se ferme. */
      const attendre = () => {
        if (uid) garderSaisie(uid, setlistId, { saisie: next, enregistre, connu: connuRef.current, jour: jourSaisieRef.current ?? todayIso() });
      };
      if (conflitRef.current) { attendre(); return false; }
      if (!valid) return false;
      let ecrit = false;
      setAutoSaving(true);
      try {
        // Un envoi sans réponse a pu passer : ses champs repartent, même remis comme avant.
        const { isDraft: _ecrit, ...douteux } = tenteRef.current;
        const aRenvoyer = Object.fromEntries(Object.keys(douteux).map((k) => [k, next[k as keyof typeof next]])) as Champs;
        const envoi: Champs = { ...aRenvoyer, ...champsChanges(next, enregistre), isDraft: false };
        let nbAjoutes = 0;
        for (let essai = 1; ; essai++) {
          const { champs: distant, version } = distantRef.current;
          const r = reprendre(envoi, distant, connuRef.current, tenteRef.current);
          const formes = r ? buildFormItems(r.ajouts, Object.fromEntries(songsRef.current.map((x) => [x.slug, x]))) : [];
          if (!r || formes.length !== r.ajouts.length) {
            conflitRef.current = true;
            setConflit(true);
            attendre();
            return false;
          }
          if (formes.length) {
            // Des chants ajoutés à la fin par quelqu'un d'autre : à la suite des miens.
            const miens = envoi.items ?? [];
            envoi.items = [...miens, ...buildSetlistItems(formes).map((it, k) => ({ ...it, position: miens.length + k + 1 }))];
            connuRef.current = { ...connuRef.current, items: distant.items };
            nbAjoutes += formes.length;
            // Au formulaire tout de suite : si l'envoi rate, le suivant les contient encore. L'historique, lui, les compte
            // dans l'état de départ : ils ne sont pas à mon nom.
            setItems((prev) => [...prev, ...formes]);
            const recus = envoi.items.slice(-formes.length);
            const avec = <T extends { items: unknown[] }>(etat: T): T => ({ ...etat, items: [...etat.items, ...recus] });
            const passage = historyPassRef.current;
            if (passage) historiqueRef.current = historiqueRef.current.then(() => { passage.baseline = avec(passage.baseline); });
            else baselineJsonRef.current = JSON.stringify(avec(JSON.parse(baselineJsonRef.current)));
          }
          const tenteAvant = tenteRef.current;
          tenteRef.current = { ...tenteAvant, ...envoi };
          try {
            const nouvelle = await updateSetlist(setlistId, envoi, version);
            distantRef.current = { champs: { ...distant, ...envoi }, version: nouvelle };
            break;
          } catch (e) {
            if (e instanceof ErreurFirestore || e instanceof SetlistModifiee) tenteRef.current = tenteAvant; // refusé : rien n'est passé
            if (!(e instanceof SetlistModifiee) || essai >= 4) throw e;
            const lu = await getSetlistAvecVersion(setlistId);
            if (!lu) throw e;
            distantRef.current = { champs: lu.setlist, version: lu.version };
          }
        }
        connuRef.current = { ...connuRef.current, ...envoi };
        tenteRef.current = {};
        if (uid) oublierSaisie(uid, setlistId);
        jourSaisieRef.current = null;
        setJourReprise(null);
        const etatEcrit = nbAjoutes && envoi.items ? { ...next, items: envoi.items } : next;
        savedJsonRef.current = JSON.stringify(etatEcrit);
        savedOnceRef.current = true;
        ecrit = true;
        setLastSaved(new Date());
        setAutoSaveError(false);
        const author = historyAuthor(profileRef.current);
        if (author) {
          historyPassRef.current ??= { setlistId, author, baseline: JSON.parse(baselineJsonRef.current) };
          // Dans sa propre file : un historique qui traîne ne retient ni l'enregistrement suivant ni « Terminé ».
          const passage = historyPassRef.current;
          historiqueRef.current = historiqueRef.current.then(() => recordHistory(passage, etatEcrit, sectionsOfRef.current));
        }
      } catch {
        setAutoSaveError(latestRef.current.json !== savedJsonRef.current || envoiDouteux());
      } finally {
        setAutoSaving(false);
      }
      return ecrit;
    });
    if (setlistId) suivreEnregistrement(setlistId, saveChainRef.current);
    return saveChainRef.current;
  }, [isEdit, setlistId, uid]);

  /** « Garder la mienne » : ma saisie remplace, pour les champs que j'ai changés, ce qui est en base. Le reste de ce que
   *  l'autre a changé reste un changement : y toucher ensuite redemandera. */
  function garderLaMienne() {
    const miens = champsChanges(latestRef.current.payload, JSON.parse(savedJsonRef.current) as Champs);
    connuRef.current = { ...connuRef.current, ...Object.fromEntries(Object.keys(miens).map((k) => [k, distantRef.current.champs[k as keyof Champs]])) };
    conflitRef.current = false;
    setConflit(false);
    void saveEdit();
  }

  /** « Prendre l'autre » : ma saisie est abandonnée, la page repart de la base. */
  function prendreLAutre() {
    abandonRef.current = true;
    if (uid && setlistId) oublierSaisie(uid, setlistId);
    onRecharger?.();
  }

  useEffect(() => {
    if (!isEdit || invalidReason) return;
    if (payloadJson === savedJsonRef.current && Object.keys(tenteRef.current).length === 0) {
      // Remis comme en base : plus rien à enregistrer.
      setAutoSaveError(false);
      return;
    }
    const timer = setTimeout(() => void saveEdit(), jourReprise ? 0 : 2000); // une saisie reprise se compare tout de suite
    return () => clearTimeout(timer);
    // `lastSaved` : une valeur remise pendant l'envoi ne diffère de la base qu'une fois l'envoi fini.
  }, [isEdit, invalidReason, payloadJson, saveEdit, jourReprise, lastSaved]);

  // Quitter l'éditeur : le changement pas encore parti est envoyé, puis
  // l'équipe est prévenue si la setlist est prête (le serveur n'envoie qu'une fois).
  useEffect(() => {
    if (!isEdit) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!abandonRef.current && latestRef.current.valid && latestRef.current.json !== savedJsonRef.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      void saveEdit().then(() => {
        if (savedOnceRef.current && setlistId && !estFete &&
          notifierSetlistPrete({ isPrivate: JSON.parse(savedJsonRef.current).isPrivate, editeurs: latestRef.current.editeurs })) {
          void notifySetlistReady(setlistId);
        }
      });
    };
  }, [isEdit, saveEdit, setlistId, estFete]);

  async function finishEdit() {
    if (!(await saveEdit())) return; // la barre du bas dit pourquoi ; un choix à faire, le bandeau au-dessus du bouton
    // L'historique, dans sa propre file, a un instant pour arriver : la page de la setlist ne le lit qu'une fois.
    await Promise.race([historiqueRef.current, new Promise((r) => setTimeout(r, 1500))]);
    router.push(contexteFete?.depuisFete ? `/evenements/scene/${contexteFete.fete}` : `/setlists/${setlistId}`);
  }

  // ── Song actions ───────────────────────────────────────
  /** Ajoute un chant à la fin, ou à `index` (le « + » entre deux éléments, Q8). */
  function addSong(song: SongIndexEntry, index?: number) {
    compter("cmd.setlist.ajouterChant");
    // Un chant ajouté démarre dans la tonalité recommandée (la plus chantée à GCC).
    const item: FormItem = { uid: nextUid(), song, keyOverride: song.recommendedKey ?? null, notes: "", sectionItems: makeDefaultSections(song.sections ?? []) };
    setItems((prev) => insererA(prev, Math.min(index ?? prev.length, prev.length), item));
  }

  function addProposition(proposition: { id: string; titre: string }, index?: number) {
    const item: FormListItem = { uid: nextUid(), kind: "proposition", id: proposition.id, titre: proposition.titre };
    setItems((prev) => insererA(prev, Math.min(index ?? prev.length, prev.length), item));
  }

  function addTransition() {
    const uid = nextUid();
    setItems((prev) => [...prev, { uid, kind: "transition" as const, text: "" }]);
    return uid;
  }

  function patchTransition(uid: string, text: string) {
    setItems((prev) => prev.map((i) => (i.uid === uid && isFormTransition(i) ? { ...i, text } : i)));
  }

  // Une modification de ligne se compte une fois par rafale : saisir une note touche de nombreuses fois `patch`.
  const derniereModif = useRef<{ uid: string; t: number } | null>(null);
  function patch(uid: string, update: Partial<FormItem>) {
    const maintenant = Date.now();
    const d = derniereModif.current;
    if (!d || d.uid !== uid || maintenant - d.t > 3000) compter("cmd.setlist.modifierLigne");
    derniereModif.current = { uid, t: maintenant };
    setItems((prev) =>
      prev.map((i) => (i.uid === uid && isFormChant(i) ? { ...i, ...update } : i))
    );
  }

  function patchFusionSong(fusionUid: string, songUid: string, update: Partial<FormItem>) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.uid !== fusionUid || !isFormFusion(item)) return item;
        if (update.keyOverride !== undefined) return changerTonaliteFusion(item, songUid, update.keyOverride);
        return { ...item, songs: item.songs.map((s) => (s.uid === songUid ? { ...s, ...update } : s)) };
      })
    );
  }

  function patchFusionMixed(fusionUid: string, mixed: FusionMixedSectionForm[] | null) {
    setItems((prev) =>
      prev.map((item) =>
        item.uid === fusionUid && isFormFusion(item)
          ? { ...item, mixedStructure: mixed, melangeGarde: mixed === null ? item.mixedStructure ?? undefined : undefined }
          : item
      )
    );
  }

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = items.findIndex((i) => i.uid === active.id);
    const newIdx = items.findIndex((i) => i.uid === over.id);
    setItems(arrayMove(items, oldIdx, newIdx));
  }

  function unfuse(fusionUid: string) {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.uid === fusionUid);
      if (idx === -1) return prev;
      const fusion = prev[idx] as FormFusionItem;
      const next = [...prev];
      next.splice(idx, 1, ...fusion.songs);
      return next;
    });
  }

  // ── Publier (création) ─────────────────────────────────
  async function publish() {
    setError("");
    if (missingField()) { setPublierIncomplet(true); return; }
    if (!user) {
      router.push(`/login?from=${loginFrom}`);
      return;
    }

    setSaving(true);
    publishingRef.current = true;
    try {
      await draftChainRef.current;
      const published = { ...payload, isDraft: false };
      const targetId = autoSaveIdRef.current;
      let savedId: string;
      if (targetId) {
        await updateSetlist(targetId, published);
        savedId = targetId;
      } else {
        savedId = await createSetlist(published);
      }
      committedIdRef.current = savedId;
      if (uid && aReprendre) garderSaisie(uid, NOUVELLE, aReprendre); // l'autre création attend toujours sa réponse
      else if (uid) oublierSaisie(uid, NOUVELLE);
      compter("cmd.setlist.creer");
      const author = historyAuthor(profile);
      if (author) await recordCreation(savedId, author);
      // Prévient automatiquement l'équipe si la setlist est prête (≥ 4 chants),
      // une seule fois. Ne bloque pas la navigation. Une setlist privée ne prévient
      // que son équipe choisie (PS13), jamais l'équipe du planning.
      if (notifierSetlistPrete({ isPrivate, editeurs })) void notifySetlistReady(savedId);
      if (!quitteeRef.current) router.push(`/setlists/${savedId}`);
    } catch (err) {
      setError(messageErreur(t, err, t("setlists.form.errorDefault")));
      setSaving(false);
      publishingRef.current = false;
    }
  }

  const needsAuth = !user && !authLoading;

  // Catégories proposées : celles où le profil peut CRÉER (+ la catégorie actuelle en édition) — admins : toutes.
  // La régie ne peut pas créer de setlist de culte : exclue ici via creatableCategories.
  const myCats = isAdminUser(user)
    ? [...ALL_CATEGORIES]
    : profile
    ? creatableCategories(profile)
    : [];
  // Copie privée d'une setlist d'une catégorie où l'on ne crée pas (SC1.3, Q4) : elle reste privée,
  // tant qu'elle n'est pas déplacée dans une catégorie à soi.
  const resteePrivee = isEdit && isPrivate && !!initial?.isPrivate && !myCats.includes(category);
  const allowedRestricted = RESTRICTED_CATEGORIES.filter(
    (c) => myCats.includes(c) || c === initial?.category
  );
  const allowedFree = FREE_CATEGORIES.filter(
    (c) => myCats.includes(c) || c === initial?.category
  );

  // Repère d'enregistrement, à côté du bouton principal (visible aussi sur téléphone).
  function saveStatus() {
    if (error || manquePourPublier) return <span className="text-destructive">{error || manquePourPublier}</span>;
    if (invalidReason) {
      const reason = invalidReason.charAt(0).toLowerCase() + invalidReason.slice(1);
      return <span className="text-destructive">{t("setlists.form.notSaved", { reason })}</span>;
    }
    if (conflit) return <span className="text-destructive">{t("setlists.form.conflit.statut")}</span>;
    if (autoSaving) return <span className="animate-pulse">{t("setlists.form.autoSaving")}</span>;
    if (autoSaveError) return <span className="text-destructive">{t("setlists.form.errorSaveDefault")}</span>;
    if (!lastSaved) return null;
    return (
      <span className="flex items-center gap-1 text-green-700 dark:text-green-400">
        <Check className="h-3.5 w-3.5" aria-hidden />
        {t(isEdit ? "setlists.form.autoSaved" : "setlists.form.draftSaved")}
      </span>
    );
  }

  const proprietes: ProprietesEditeur = {
    isEdit,
    setlistId: isEdit ? setlistId ?? null : null,
    items,
    setItems,
    songs,
    champs: {
      isEdit,
      title,
      setTitle,
      category,
      onCategoryChange,
      categoriesReservees: allowedRestricted,
      categoriesLibres: allowedFree,
      date,
      onDateChange,
      moment,
      setMoment: onMomentChange,
      leader,
      setLeader,
      leaderOther,
      categoryLeaders,
      onLeaderSelect,
      isPrivate,
      setIsPrivate,
      visibiliteLecture,
      resteePrivee,
      equipe: {
        editeurs,
        roles: rolesPartage,
        peutChanger: peutChangerEquipe,
        categorie: category,
        ownerId: isEdit ? ownerId : (user?.uid ?? null),
        ajouter: (uid, role) => {
          setEditeurs((prev) => (prev.includes(uid) ? prev : [...prev, uid]));
          setRolesPartage((prev) => ({ ...prev, [uid]: role }));
        },
        retirer: (uid) => setEditeurs((prev) => prev.filter((u) => u !== uid)),
        changerRole: (uid, role) => setRolesPartage((prev) => ({ ...prev, [uid]: role })),
      },
      notes,
      setNotes,
      needsAuth,
      connecte: !!user,
      authLoading,
      loginFrom,
      fete: contexteFete,
    },
    actions: {
      addSong,
      addTransition,
      patch,
      patchTransition,
      patchFusionSong,
      patchFusionMixed,
      unfuse,
      onDragEnd: handleDragEnd,
    },
    statut: saveStatus(),
    alerte: conflit ? (
      <Bandeau ton="alerte" role="alert" testId="setlist-conflit">
        <p>{jourReprise ? t("setlists.form.conflit.texteReprise", { jour: formatJourMois(jourReprise, i18n.language) }) : t("setlists.form.conflit.texte")}</p>
        <div className="mt-1 flex flex-wrap gap-x-5">
          <button type="button" onClick={garderLaMienne} className="min-h-11 font-semibold underline underline-offset-4">{t("setlists.form.conflit.mienne")}</button>
          <button type="button" onClick={prendreLAutre} className="min-h-11 font-semibold underline underline-offset-4">{t("setlists.form.conflit.autre")}</button>
        </div>
      </Bandeau>
    ) : aReprendre ? (
      <Bandeau ton="info" testId="creation-a-reprendre">
        <p>{t("setlists.form.reprise.texte", { jour: formatJourMois(aReprendre.jour, i18n.language), count: aReprendre.saisie.items?.length ?? 0 })}</p>
        <div className="mt-1 flex flex-wrap gap-x-5">
          <button type="button" disabled={songs.length === 0} onClick={() => reprendreCreation(aReprendre)} className="min-h-11 font-semibold underline underline-offset-4 disabled:opacity-40">{t("setlists.form.reprise.reprendre")}</button>
          <button type="button" onClick={() => { if (uid) oublierSaisie(uid, NOUVELLE); setAReprendre(null); }} className="min-h-11 font-semibold underline underline-offset-4">{t("setlists.form.reprise.oublier")}</button>
        </div>
      </Bandeau>
    ) : null,
    saving,
    onPublier: () => void publish(),
    onTerminer: () => void finishEdit(),
    proposer: estFete ? (titre, index, onAjoutee) => setPropositionPour({ titre, index, onAjoutee }) : undefined,
  };

  return (
    <>
      {deuxColonnes ? <EditeurDeuxColonnes {...proprietes} /> : <EditeurFeuilles {...proprietes} />}
      {propositionPour !== null && setlistId && (
        <SongProposalDrawer
          controle={{
            open: true,
            onOpenChange: (o) => { if (!o) setPropositionPour(null); },
            titreInitial: propositionPour.titre,
            setlistId,
            setlistTitre: title,
            onAjoutee: (p) => { addProposition(p, propositionPour.index); propositionPour.onAjoutee?.(); },
          }}
        />
      )}
    </>
  );
}

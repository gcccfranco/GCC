"use client";

import { langueCourte } from "@/lib/utils/formatDate";
import { useState, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSetlistAvecVersion } from "@/lib/firebase/setlists";
import type { FSSetlist } from "@/types/setList";
import { chargerIndexChants, relireIndexPour } from "@/hooks/useSongsIndex";
import { getProgramme } from "@/lib/firebase/programmes";
import { anneeDe, feteDe, libelleEdition } from "@/lib/scene/fetes";
import { resoudrePropositions } from "@/lib/setlist/propositions";
import { titreAffiche } from "@/lib/fetes/droits";
import { useProfile } from "@/lib/firebase/users";
import { canEditSetlist } from "@/lib/access";
import { useTranslation } from "react-i18next";
import type { SongIndexEntry } from "@/types/song";
import { lireSaisie } from "@/lib/setlist/reprise";
import { buildFormItems, slugsInconnus } from "@/lib/setlist/formItems";
import { SetlistForm, type SetlistFormInitial } from "@/components/setlists/SetlistForm";
import type { ContexteFeteEditeur } from "@/components/setlists/editeur/EnTeteEditeur";
import type { Programme } from "@/types/programme";
import { Squelette } from "@/components/layout/Squelette";
import { EcranErreur, EcranIntrouvable } from "../_components/EcransSetlist";

export function EditSetlistClient() {
  const { t, i18n } = useTranslation();
  const params = useParams();
  const depuisFete = useSearchParams().get("depuis") === "fete";
  const id = params.id as string;
  const { user, profile, loading: authLoading } = useProfile();

  const [songs, setSongs] = useState<SongIndexEntry[]>([]);
  const [setlist, setSetlist] = useState<FSSetlist | null>(null);
  const [initial, setInitial] = useState<SetlistFormInitial | null>(null);
  const [lecture, setLecture] = useState(0);
  const [programme, setProgramme] = useState<Programme | null | undefined>(undefined);

  const [introuvable, setIntrouvable] = useState(false);
  // Lecture impossible : on propose de réessayer, et le retour du réseau réessaie seul.
  const [echec, setEchec] = useState(false);
  const [essai, setEssai] = useState(0);
  const reessayer = () => { setEchec(false); setEssai((n) => n + 1); };
  useEffect(() => {
    if (!echec) return;
    window.addEventListener("online", reessayer);
    return () => window.removeEventListener("online", reessayer);
  }, [echec]);

  useEffect(() => {
    if (authLoading || !user) return;
    let vivant = true;
    Promise.all([getSetlistAvecVersion(id), chargerIndexChants()]).then(async ([lu, lus]) => {
      if (!vivant) return;
      if (!lu) { setIntrouvable(true); return; }
      const lue = lu.setlist;
      // Une saisie qui attendait un choix (quelqu'un d'autre avait changé la même chose) : l'éditeur la remontre.
      const reprise = lireSaisie(user.uid, id) ?? undefined;
      const sl: FSSetlist = { ...lue, ...reprise?.saisie };
      const parSlug = (index: SongIndexEntry[]) => Object.fromEntries(index.map((s) => [s.slug, s])) as Record<string, SongIndexEntry>;
      let index = lus;
      let songsMap = parSlug(index);
      // Un chant mis en ligne après l'index gardé ici : relu sur le réseau. Toujours inconnu, il reste tel quel dans la setlist.
      const [manquant] = slugsInconnus(sl.items, songsMap);
      if (manquant) {
        index = await relireIndexPour(manquant).catch(() => lus);
        songsMap = parSlug(index);
        if (!vivant) return;
      }
      setSongs(index);
      setSetlist(lue);
      setInitial({
        lue,
        version: lu.version,
        reprise,
        title: sl.title,
        date: sl.date,
        leader: sl.leader,
        category: sl.category,
        moment: sl.moment,
        notes: sl.notes,
        isPrivate: sl.isPrivate ?? false,
        ownerId: sl.ownerId ?? null,
        editeurs: sl.editeurs,
        fete: sl.fete,
        rolesPartage: sl.rolesPartage,
        // Une proposition dont le `.cho` est arrivé devient le chant (CF21) ; l'éditeur l'écrit ainsi.
        items: buildFormItems(resoudrePropositions(sl.items, index), songsMap),
      });
      if (sl.fete) setProgramme(await getProgramme(sl.fete.programme).catch(() => null));
    }).catch(() => { if (vivant) setEchec(true); });
    return () => { vivant = false; };
  }, [id, authLoading, user, lecture, essai]);

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3 px-4">
        <p className="text-sm text-muted-foreground">{t("setlists.detail.loginRequired")}</p>
        <Link href={`/login?from=/setlists/${id}/edit`} className="text-sm text-foreground hover:underline">
          {t("common.header.login")}
        </Link>
      </div>
    );
  }

  // Une fois l'éditeur ouvert, une relecture ratée ne le ferme pas.
  if (!initial && introuvable) return <EcranIntrouvable backPath="/setlists" />;
  if (!initial && echec) return <EcranErreur onRetry={reessayer} />;

  if (!initial || !setlist || !user || (setlist.fete && programme === undefined)) {
    return <Squelette />;
  }

  // Modification : créateur de la setlist + musiciens du même service
  if (!canEditSetlist(user, profile, setlist)) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3 px-4">
        <p className="text-sm text-muted-foreground">{t("setlists.detail.noEditAccess")}</p>
        <Link href={`/setlists/${id}`} className="text-sm text-foreground hover:underline">
          {t("setlists.detail.back")}
        </Link>
      </div>
    );
  }

  const langue = langueCourte(i18n.language);
  const fete = programme && feteDe(programme);
  const annee = programme && anneeDe(programme);
  const passage = programme?.passages.findIndex((p) => p.id === setlist.fete?.passage) ?? -1;
  const contexteFete: ContexteFeteEditeur | undefined = setlist.fete && {
    titreFete: fete && annee ? libelleEdition(fete, annee, langue) : setlist.title,
    fete: fete ?? (setlist.category === "Pâques" ? "paques" : "noel"),
    categorie: setlist.category,
    jour: setlist.date,
    numero: passage >= 0 ? passage + 1 : null,
    titrePassage: passage >= 0 ? programme!.passages[passage].titre : "",
    titreAffiche: titreAffiche(setlist, langue),
    depuisFete,
  };

  return <SetlistForm key={lecture} mode="edit" setlistId={id} songs={songs} initial={initial} contexteFete={contexteFete} onRecharger={() => { setInitial(null); setLecture((n) => n + 1); }} />;
}

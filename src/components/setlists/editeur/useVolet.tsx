"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  fusionner,
  isFormChant,
  isFormFusion,
  isFormInconnu,
  isFormProposition,
  isFormTransition,
  type FormItem,
  type FormListItem,
  type FusionMixedSectionForm,
} from "@/lib/setlist/formItems";
import type { SongIndexEntry } from "@/types/song";
import { numerosDesElements } from "@/components/setlists/editeur/ListeCourte";
import type { ContexteBibliotheque } from "@/lib/stats/chantsJoues";
import { Bibliotheque } from "@/components/setlists/editeur/Bibliotheque";
import { VoletEquipe, type EtatEquipe } from "@/components/setlists/editeur/VoletEquipe";
import { ChoixFusion, VoletChant, VoletFusion, VoletInconnu, VoletProposition, VoletTransition } from "@/components/setlists/editeur/Volets";

// Ce que montre le volet de l'éditeur (lot U5 bis) : les réglages de l'élément
// choisi, le choix des chants à fusionner, ou la bibliothèque. Partagé par les deux
// dispositions — la colonne de droite (T3) et la feuille des petits écrans (T4) —
// qui ne décident que de l'endroit où le contenu se pose.

export interface ActionsEditeur {
  /** Ajoute un chant à la fin, ou à `index` (« + » entre deux éléments). */
  addSong: (song: SongIndexEntry, index?: number) => void;
  /** Ajoute une transition à la fin ; rend son uid. */
  addTransition: () => string;
  patch: (uid: string, update: Partial<FormItem>) => void;
  patchTransition: (uid: string, text: string) => void;
  patchFusionSong: (fusionUid: string, songUid: string, update: Partial<FormItem>) => void;
  patchFusionMixed: (fusionUid: string, mixed: FusionMixedSectionForm[] | null) => void;
  unfuse: (fusionUid: string) => void;
  onDragEnd: (e: DragEndEvent) => void;
}

type Vue = { nom: "reglages" } | { nom: "bibliotheque" } | { nom: "equipe" } | { nom: "fusionner"; depart: string };

export function useVolet({
  items,
  setItems,
  songs,
  actions,
  feuille,
  equipe,
  proposer,
  contexte,
}: {
  items: FormListItem[];
  setItems: (items: FormListItem[]) => void;
  songs: SongIndexEntry[];
  actions: ActionsEditeur;
  /** Petits écrans : le volet est une feuille ; « Retirer » et « Terminé » la ferment. */
  feuille: { fermer: () => void } | null;
  /** L'équipe de la setlist (docs/spec-partage-setlist.md) : la vue « Équipe » du volet. */
  equipe: EtatEquipe;
  /** Setlist de fête : la bibliothèque propose un chant absent du répertoire (CF20). */
  proposer?: (titre: string, index?: number, onAjoutee?: () => void) => void;
  /** Service, date et id de la setlist : les statistiques de la bibliothèque (lot ST, ST5). */
  contexte: ContexteBibliotheque;
}) {
  const { t } = useTranslation();
  // Grand écran : le premier élément choisi à l'ouverture de « Modifier » (Q7), la
  // bibliothèque ouverte d'office sur une setlist vide (Q8). Feuilles : rien d'ouvert.
  const [choisi, setChoisi] = useState<string | null>(() => (feuille ? null : items[0]?.uid ?? null));
  const [vue, setVue] = useState<Vue>(() => (!feuille && items.length === 0 ? { nom: "bibliotheque" } : { nom: "reglages" }));
  const [ajoutes, setAjoutes] = useState<Set<string>>(new Set());
  /** « + » entre deux éléments (ordinateur, Q8) : index où va le prochain ajout de la
   *  bibliothèque ; null = à la fin. Il avance à chaque ajout (« à la suite »). */
  const [insertion, setInsertion] = useState<number | null>(null);

  const numeros = useMemo(() => numerosDesElements(items), [items]);
  const pris = useMemo(() => {
    const slugs = new Set<string>();
    for (const item of items) {
      if (isFormTransition(item) || isFormProposition(item)) continue;
      if (isFormInconnu(item)) { if (item.item.songSlug) slugs.add(item.item.songSlug); continue; }
      if (isFormFusion(item)) item.songs.forEach((s) => slugs.add(s.song.slug));
      else slugs.add(item.song.slug);
    }
    return slugs;
  }, [items]);
  const chantsSeuls = items.filter(isFormChant);
  const element = items.find((i) => i.uid === choisi) ?? null;

  /** Clé du contenu : le volet repart du haut quand elle change. */
  const cle = vue.nom === "reglages" ? `r-${choisi}` : vue.nom === "fusionner" ? `f-${vue.depart}` : vue.nom === "equipe" ? "e" : "b";

  /** « Ajouter des chants » : la bibliothèque, ajouts à la fin. */
  function ouvrirBibliotheque() {
    setAjoutes(new Set());
    setInsertion(null);
    setVue({ nom: "bibliotheque" });
  }

  /** « + » entre deux éléments : la bibliothèque (ouverte ou gardée), ajouts à `index`. */
  function insererIci(index: number) {
    if (vue.nom !== "bibliotheque") setAjoutes(new Set());
    setInsertion(index);
    setVue({ nom: "bibliotheque" });
  }

  /** La puce « Équipe » : la vue de l'équipe de la setlist. */
  function ouvrirEquipe() {
    setInsertion(null);
    setVue({ nom: "equipe" });
  }

  function choisir(uid: string) {
    setChoisi(uid);
    setInsertion(null);
    setVue({ nom: "reglages" });
  }

  function changerVue(v: Vue) {
    if (v.nom !== "bibliotheque") setInsertion(null);
    setVue(v);
  }

  /** Retire un élément. Grand écran : le suivant est choisi (sinon le précédent, sinon
   *  la bibliothèque). Feuille : elle se ferme. */
  function retirer(uid: string) {
    const i = items.findIndex((x) => x.uid === uid);
    const reste = items.filter((x) => x.uid !== uid);
    setItems(reste);
    if (feuille) {
      setChoisi(null);
      feuille.fermer();
      return;
    }
    const suivant = reste[i] ?? reste[i - 1] ?? null;
    setChoisi(suivant?.uid ?? null);
    if (!suivant) setVue({ nom: "bibliotheque" });
  }

  function confirmerFusion(uids: string[]) {
    const fusionne = fusionner(items, uids);
    const fusion = fusionne.find((x) => !items.includes(x));
    setItems(fusionne);
    if (fusion) setChoisi(fusion.uid);
    setVue({ nom: "reglages" });
  }

  function contenu(onTermineBibliotheque: () => void): ReactNode {
    if (vue.nom === "bibliotheque") {
      return (
        <Bibliotheque
          songs={songs}
          contexte={contexte}
          pris={pris}
          ajoutes={ajoutes}
          onAjouter={(song) => {
            if (insertion === null) actions.addSong(song);
            else {
              actions.addSong(song, insertion);
              setInsertion(Math.min(insertion, items.length) + 1);
            }
            setAjoutes((prev) => new Set(prev).add(song.slug));
          }}
          onTermine={onTermineBibliotheque}
          // Ajoutée, la proposition prend la place visée : l'ajout suivant va après elle.
          proposer={proposer && ((titre) => proposer(titre, insertion ?? undefined, () => setInsertion((i) => (i === null ? null : i + 1))))}
        />
      );
    }
    if (vue.nom === "equipe") return <VoletEquipe equipe={equipe} />;
    if (vue.nom === "fusionner") {
      const depart = chantsSeuls.find((c) => c.uid === vue.depart);
      return depart ? (
        <ChoixFusion
          depart={depart}
          autres={chantsSeuls.filter((c) => c.uid !== depart.uid)}
          numeros={numeros}
          onAnnuler={() => setVue({ nom: "reglages" })}
          onFusionner={confirmerFusion}
        />
      ) : null;
    }
    if (!element) {
      return <p className="pt-16 text-center text-sm text-muted-foreground">{t("setlists.editeur.choisirElement")}</p>;
    }
    if (isFormTransition(element)) {
      return (
        <VoletTransition
          item={element}
          onTexte={(texte) => actions.patchTransition(element.uid, texte)}
          onRetirer={() => retirer(element.uid)}
        />
      );
    }
    if (isFormProposition(element)) return <VoletProposition item={element} onRetirer={() => retirer(element.uid)} />;
    if (isFormInconnu(element)) return <VoletInconnu item={element} onRetirer={() => retirer(element.uid)} />;
    if (isFormFusion(element)) {
      return (
        <VoletFusion
          numero={numeros.get(element.uid) ?? 0}
          item={element}
          onPatchSong={(songUid, update) => actions.patchFusionSong(element.uid, songUid, update)}
          onChangeMixed={(mixed) => actions.patchFusionMixed(element.uid, mixed)}
          onDefusionner={() => {
            actions.unfuse(element.uid);
            setChoisi(element.songs[0]?.uid ?? null);
          }}
          onRetirer={() => retirer(element.uid)}
        />
      );
    }
    return (
      <VoletChant
        numero={numeros.get(element.uid) ?? 0}
        item={element}
        peutFusionner={chantsSeuls.length >= 2}
        onPatch={(update) => actions.patch(element.uid, update)}
        onFusionner={() => setVue({ nom: "fusionner", depart: element.uid })}
        onRetirer={() => retirer(element.uid)}
      />
    );
  }

  /** Point d'insertion montré dans la liste, tant que la bibliothèque est ouverte. */
  const insertionActive = vue.nom === "bibliotheque" ? insertion : null;

  return { choisi, vue, setVue: changerVue, cle, choisir, ouvrirBibliotheque, ouvrirEquipe, insererIci, insertionActive, contenu };
}

import { useState, useEffect, useInsertionEffect, useMemo, useRef } from "react";
import { type AnnotationData, ANCIEN_RAPPEL, memeEcran, recaler, deserializeAnnotations } from "@/lib/annotations/strokes";
import { loadAnnotation } from "@/lib/firebase/annotations";

type Params = {
  user: { uid: string } | null;
  setlistId: string;
  currentPageKey: string | undefined;
  clesAnciennes: string[];
  /** Lot CV : sur une page `v2`, les clés de composition d'avant (lecture seule, pour le seul bandeau). */
  anciennesCompositions: string[];
  /** Hauteur du rappel de la page (px écran, retenue barre ouverte : négative possible barre escamotée) ; null sans rappel. */
  rappelEcran: number | null;
  affichageVu: string;
  fontScale: number;
  /** Demi-page : clé de la page suivante (traits lus en lecture seule, sans repli sur les anciennes clés) et son rappel (px écran). */
  clePageSuivante?: string;
  rappelSuivantEcran?: number;
};

/** Anciennes annotations par page (avant MP-5) : chargement et recalage, en lecture seule — plus rien ne s'y écrit. */
export function useAnnotationsPage({
  user, setlistId, currentPageKey, clesAnciennes, anciennesCompositions, rappelEcran, affichageVu, fontScale, clePageSuivante, rappelSuivantEcran = 0,
}: Params) {
  // Les traits de la page n'ont pas pu être lus (réseau, 5xx) : page non initialisée, rien n'est enregistré.
  const [annotationsIndispo, setAnnotationsIndispo] = useState(false);
  // Lot CV : des traits existent sous une ancienne composition de la page, aucun sous la nouvelle.
  const [ancienneCompositionTraits, setAncienneCompositionTraits] = useState(false);
  const anciennesStr = anciennesCompositions.join("\n");
  const anciennesClesStr = clesAnciennes.join("\n");
  const [pageAnnotations, setPageAnnotations] = useState<AnnotationData | null>(null);
  // Demi-page : traits de la page suivante, lus seulement (jamais enregistrés ni modifiés).
  const [suivanteLue, setSuivante] = useState<AnnotationData | null>(null);
  const suivante = suivanteLue && memeEcran(suivanteLue, window.innerWidth, window.innerHeight) ? suivanteLue : null;
  // Clé du document ancien réellement lu pour la page (la sienne ou l'ancienne clé) : « Recopier » le supprime.
  const [cleLue, setCleLue] = useState<string | null>(null);
  // S1 : dessinée sur un écran d'une autre taille, l'annotation ne s'affiche pas (étirée, elle tombe à côté du texte)
  // et ne se recopie pas ; l'appelant le dit. Le document n'est ni modifié ni effacé.
  const autreEcran = pageAnnotations && pageAnnotations.strokes.length > 0 && !memeEcran(pageAnnotations, window.innerWidth, window.innerHeight)
    ? { w: Math.round(pageAnnotations.w), h: Math.round(pageAnnotations.h) } : null;
  const cachee = autreEcran !== null;
  // Annotations d'avant le lot : Sections uniques avec rappel = ancienne réserve, sinon 0.
  const annotations = useMemo(
    () =>
      pageAnnotations
        ? cachee ? { ...pageAnnotations, strokes: [] } : recaler(pageAnnotations, rappelEcran ?? 0, affichageVu === "unique" && rappelEcran !== null ? ANCIEN_RAPPEL * fontScale : 0, window.innerHeight)
        : null,
    [pageAnnotations, cachee, rappelEcran, affichageVu, fontScale],
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement : l'état suit la requête lancée ici
    setSuivante(null);
    if (!user || !clePageSuivante) return;
    let stale = false;
    const minuterie = setTimeout(() => {
      loadAnnotation(user.uid, setlistId, clePageSuivante)
        .then((raw) => { if (!stale && raw) setSuivante(deserializeAnnotations(raw)); })
        .catch(() => { /* lecture d'agrément : sans trait, la demi-page reste lisible */ });
    }, 150);
    return () => { stale = true; clearTimeout(minuterie); };
  }, [user, setlistId, clePageSuivante]);
  const annotationsSuivante = useMemo(
    () => (suivante ? recaler(suivante, rappelSuivantEcran, affichageVu === "unique" && rappelSuivantEcran > 0 ? ANCIEN_RAPPEL * fontScale : 0, window.innerHeight) : null),
    [suivante, rappelSuivantEcran, affichageVu, fontScale],
  );

  // Charger les traits de la page courante (toujours — affichage permanent)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement : l'état suit la requête lancée ici
    setAnnotationsIndispo(false);
    setAncienneCompositionTraits(false);
    setCleLue(null);
    if (!user || !currentPageKey) { setPageAnnotations(null); return; }
    let stale = false;
    setPageAnnotations(null);
    // Temporisé : glisser le curseur de page change la clé à chaque cran, une requête par page serait perdue.
    const minuterie = setTimeout(() => {
      loadAnnotation(user.uid, setlistId, currentPageKey).then(async (lu) => {
        let raw = lu;
        let cle: string | null = lu === null ? null : currentPageKey;
        // Rien sous la nouvelle clé : l'annotation de l'ancienne page (jamais effacée), première clé trouvée.
        for (const ancienne of anciennesClesStr ? anciennesClesStr.split("\n") : []) {
          if (raw !== null) break;
          raw = await loadAnnotation(user.uid, setlistId, ancienne);
          if (raw !== null) cle = ancienne;
        }
        return { raw, cle };
      }).then(({ raw, cle }) => {
        if (stale) return;
        setCleLue(cle);
        const parsed = raw ? deserializeAnnotations(raw) : null;
        setPageAnnotations(
          parsed ?? { w: window.innerWidth, h: window.innerHeight, strokes: [] },
        );
        // Page `v2` sans trait : les anciens traits ne s'affichent pas, on sait seulement s'il en existe (lecture seule).
        // Lue après la publication des traits de la page : sur réseau lent, elle ne retarde ni l'affichage ni l'annotation.
        if (raw === null && anciennesStr) {
          void (async () => {
            for (const cle of anciennesStr.split("\n")) {
              if (stale) return;
              try {
                const ancien = await loadAnnotation(user.uid, setlistId, cle);
                if (ancien && (deserializeAnnotations(ancien)?.strokes.length ?? 0) > 0) {
                  if (!stale) setAncienneCompositionTraits(true);
                  return;
                }
              } catch {
                // Lecture d'information seulement : un échec ne rend pas la page indisponible.
              }
            }
          })();
        }
      }).catch(() => {
        // Lecture impossible ≠ page vide : sans calque, ni canvas ni enregistrement.
        if (!stale) setAnnotationsIndispo(true);
      });
    }, 150);
    return () => { stale = true; clearTimeout(minuterie); };
  }, [user, setlistId, currentPageKey, anciennesClesStr, anciennesStr]);

  /** Après « Recopier dans ma partition » : l'ancien calque se vide (le document est supprimé par l'appelant). */
  const cleLueRef = useRef(cleLue);
  useInsertionEffect(() => { cleLueRef.current = cleLue; });
  const viderAnciennes = (cle: string) => {
    if (cleLueRef.current !== cle) return; // page tournée pendant l'écriture : ce calque-là est celui d'une autre page
    setPageAnnotations((p) => p && { ...p, strokes: [] });
    setCleLue(null);
  };

  return { annotationsIndispo, annotations, annotationsSuivante, ancienneCompositionTraits, cleLue, viderAnciennes, autreEcran };
}

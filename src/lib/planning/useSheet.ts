"use client";

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { echecsSheet } from "./sheets";
import { useLectures } from "./useLectures";

type SheetStatus = "loading" | "fresh" | "stale";

/**
 * Charge un planning depuis Google Sheets en distinguant trois états :
 * - `loading` : requête en cours (on affiche le fallback compilé) ;
 * - `fresh`   : données en ligne reçues ;
 * - `stale`   : requête échouée ou vide → on reste sur le fallback, qui peut
 *   être périmé ; ou lignes reçues dont une lecture du Sheet a échoué
 *   (`echecsSheet` a avancé pendant la lecture). À signaler à l'utilisateur (cf. StaleBanner) pour qu'il ne
 *   lise pas un planning faux sans le savoir.
 *
 * `grille` : la grille de l'app dont ces lignes viennent aussi ; `lue` dit si elle a répondu. Le Google Sheet seul
 * suffirait sinon à dire « fresh », et une grille en panne passerait pour vide.
 *
 * `fetcher` est supposé stable (fonction module-level) ; il est appelé au montage
 * et par `relire`.
 */
export function useSheet<T>(fetcher: () => Promise<T[]>, fallback: T[], grille?: string): {
  rows: T[];
  /** Met à jour les lignes affichées, après une écriture. */
  setRows: Dispatch<SetStateAction<T[]>>;
  status: SheetStatus;
  lue: boolean;
  illisible: boolean;
  relire: () => void;
} {
  const [rows, setRows] = useState<T[]>(fallback);
  const [status, setStatus] = useState<SheetStatus>("loading");
  const [essai, setEssai] = useState(0);
  const relire = useCallback(() => setEssai((n) => n + 1), []);
  const { suivre, lue, illisible } = useLectures();

  useEffect(() => {
    let alive = true;
    const copiesAvant = echecsSheet();
    void suivre(grille ? [grille] : [], () => fetcher()
      .then((d) => {
        if (!alive) return;
        if (d.length) {
          setRows(d);
          setStatus(echecsSheet() > copiesAvant ? "stale" : "fresh");
        } else {
          setStatus("stale");
        }
      })
      .catch(() => {
        if (alive) setStatus("stale");
      }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [essai]);

  const cles = grille ? [grille] : [];
  return { rows, setRows, status: illisible(...cles) ? "stale" : status, lue: lue(...cles), illisible: illisible(...cles), relire };
}

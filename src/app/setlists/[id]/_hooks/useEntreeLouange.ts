import { useEffect, useRef } from "react";
import type { FSSetlist, SetlistItem } from "@/types/setList";
import { adresseApp, RETRAIT_LOUANGE } from "@/lib/musiciens/retrait";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";

/** « Mode louange » de l'accueil (lot U4 bis, B1, docs/spec-pages-en-grand.md, Q14) : arrive
 *  avec `?louange=1`. `entrerEnLouange` est lue dans le corps de l'effet, version du rendu
 *  où il s'exécute (comme avant l'extraction). */
export function useEntreeLouange({ setlist, loadContents, entrerEnLouange, ouvrirSurChant, app = false }: {
  setlist: FSSetlist | null;
  loadContents: (items: SetlistItem[]) => Promise<string[]>;
  entrerEnLouange: (pleinEcran: boolean) => Promise<boolean>;
  /** Reçoit la `position` de l'item du chant demandé par `?chant=<n>` (valide seulement). */
  ouvrirSurChant: (position: number) => void;
  /** App Musiciens : le mode louange s'ouvre sans `?louange=1` (`?chant=<n>` reste lu). */
  app?: boolean;
}) {
  // « Mode louange » de l'accueil (lot U4 bis, B1, docs/spec-pages-en-grand.md, Q14) arrive
  // avec `?louange=1` : le mode louange s'ouvre dès la setlist lue, sans plein écran natif
  // (il faut un geste sur cette page) ; l'adresse perd le paramètre, retour arrière ne le relance pas.
  const louangeDemandee = useRef(false);
  // T9 (docs/spec-app-musiciens.md, § 4.5) : le retrait en place, `?louange=1` mène à la setlist dans l'app Musiciens,
  // `?chant=<n>` compris, sans attendre la setlist. Aux seuls musiciens : l'app refuse les autres (« Réservé aux
  // musiciens »), qui restent sur la page de la setlist, l'adresse sans le paramètre.
  const { musicien, chargement } = useAccesHarmonie();
  useEffect(() => {
    if (!RETRAIT_LOUANGE || app || chargement) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("louange") !== "1") return;
    if (!musicien) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
      return;
    }
    const chant = params.get("chant");
    const id = window.location.pathname.split("/").filter(Boolean)[1] ?? "";
    window.location.replace(adresseApp(`/musiciens/setlists/${id}/${chant ? `?chant=${encodeURIComponent(chant)}` : ""}`));
  }, [app, musicien, chargement]);
  useEffect(() => {
    if (RETRAIT_LOUANGE && !app) return;
    if (!setlist || louangeDemandee.current) return;
    const params = new URLSearchParams(window.location.search);
    if (!app && params.get("louange") !== "1") return;
    louangeDemandee.current = true;
    // `chant=<n>` (1-based, hors transitions) : entier de 1 au nombre de chants, sinon ignoré (chant 1).
    const brut = params.get("chant") ?? "";
    const n = /^\d+$/.test(brut) ? Number(brut) : 0;
    const chants = setlist.items.filter((it) => it.type !== "transition" && it.type !== "proposition");
    if (n >= 1 && n <= chants.length) ouvrirSurChant(chants[n - 1].position);
    window.history.replaceState(window.history.state, "", window.location.pathname);
    // Même contrôle que le bouton : chants non chargés, scans 简谱 absents du cache hors ligne.
    requestAnimationFrame(() => { void entrerEnLouange(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lancé une fois (louangeDemandee), sur la setlist lue
  }, [setlist, loadContents]);
}

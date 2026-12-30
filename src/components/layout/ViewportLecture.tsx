"use client";

import { useEffect } from "react";
import { usePathname, useSelectedLayoutSegments } from "next/navigation";

const BASE = "width=device-width, initial-scale=1, viewport-fit=cover";
const FIGE = `${BASE}, maximum-scale=1, user-scalable=no`;

/** Pages de lecture : /songs/<slug>/ et /setlists/<id>/ (pas la liste, « new » ni « edit »). */
function estPageDeLecture(chemin: string): boolean {
  const seg = chemin.split("/").filter(Boolean);
  if (seg[0] === "songs") return seg.length === 2;
  if (seg[0] === "setlists") return seg.length === 2 && seg[1] !== "new";
  return false;
}

/** Le lecteur de l'app Musiciens : son accueil, un chant, une setlist ; pas ses pages Outils ni Connexion. Lu par
 *  segments : sur `musiciens.<domaine>`, l'accueil de l'app est servi à `/`. */
function estLecteurMusiciens(segments: string[]): boolean {
  return segments[0] === "musiciens" && (segments.length === 1 || segments[1] === "chants" || segments[1] === "setlists");
}

/**
 * Zoom pincé interdit sur les seules pages de lecture : sur iOS, un zoom y décroche la barre
 * fixe (C5). Partout ailleurs il est permis (WCAG 1.4.4). Réécrit le `content` du meta viewport
 * selon la route, car l'export `viewport` de layout.tsx vaut pour tout le site.
 * Le lecteur de l'app Musiciens en fait partie (docs/spec-corrections-app-installee.md, B1) : un zoom gardé y coupait
 * les îlots, bloquait le tour de page au doigt et avalait les touchers rapides (A+).
 */
export function ViewportLecture() {
  const chemin = usePathname() || "";
  const segments = useSelectedLayoutSegments();
  const fige = estPageDeLecture(chemin) || estLecteurMusiciens(segments);
  useEffect(() => {
    const contenu = fige ? FIGE : BASE;
    const poser = () => {
      const meta = document.querySelector('meta[name="viewport"]');
      if (meta && meta.getAttribute("content") !== contenu) meta.setAttribute("content", contenu);
    };
    poser();
    // Next remplace la balise au chargement, parfois après cet effet : la neuve reprend le zoom de la page.
    const veille = new MutationObserver(poser);
    veille.observe(document.head, { childList: true });
    return () => veille.disconnect();
  }, [fige, chemin]);
  return null;
}

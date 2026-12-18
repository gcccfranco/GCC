"use client";

import { useEffect, useRef, useState } from "react";
import { adresseDernier, lireDernier } from "@/lib/musiciens/memoire";

/** La bande unie de 8 px qui donne sa couleur à la bande de l'heure des apps installées, et ôte le flou d'iOS dessous
 *  (globals.css, `data-bande-heure` ; B8, docs/spec-corrections-app-installee.md). iOS lit sa couleur quand l'élément
 *  paraît, puis plus jamais : à chaque changement de couleur (page, thème, panneau), signalé par sa transition de 1 ms,
 *  l'élément est remplacé par un neuf.
 *  iPad : après le premier toucher, toute nouvelle lecture échoue et le flou revient jusqu'au prochain lancement, alors
 *  qu'une bande inchangée tient. Sa couleur se fige donc à ce moment-là ; elle se relit quand l'iPad passe en sombre.
 *  iPad encore : au retour d'une fenêtre ouverte par-dessus l'app (« Ouvrir GCC »), iOS repose son flou et rien dans la
 *  page ne l'ôte (essayé au simulateur le 18/12/2026 : bande retirée puis remise, bande de 12 px, défilement, navigation
 *  sur place, balise viewport) ; seul un rechargement le fait. Ce retour est le seul à donner `pagehide` puis `pageshow`
 *  sans quitter la page (l'écran d'accueil ne donne que `visibilitychange`). Le lecteur rouvre son chant, à sa page. */
export function BandeHeure() {
  const [cle, setCle] = useState(0);
  const [figee, setFigee] = useState<string>();
  const bande = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bande.current;
    const neuf = () => setCle((c) => c + 1);
    el?.addEventListener("transitionend", neuf);
    return () => el?.removeEventListener("transitionend", neuf);
  }, [cle]);
  useEffect(() => {
    const installee = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!installee || Math.min(window.screen.width, window.screen.height) < 700) return;
    const figer = () => { if (bande.current) setFigee(getComputedStyle(bande.current).backgroundColor); };
    const liberer = () => setFigee(undefined);
    const sombre = window.matchMedia("(prefers-color-scheme: dark)");
    let partie = false;
    const part = () => { partie = true; };
    const chemin = (a: string) => decodeURIComponent(a.split("?")[0]).replace(/\/$/, "");
    const revient = () => {
      if (!partie) return;
      const d = lireDernier();
      const lecteur = d ? adresseDernier(d) : "";
      if (lecteur && chemin(lecteur) === chemin(location.pathname)) location.replace(lecteur);
      else location.reload();
    };
    window.addEventListener("pointerdown", figer, { capture: true, once: true });
    sombre.addEventListener("change", liberer);
    window.addEventListener("pagehide", part);
    window.addEventListener("pageshow", revient);
    return () => {
      window.removeEventListener("pointerdown", figer, { capture: true }); sombre.removeEventListener("change", liberer);
      window.removeEventListener("pagehide", part); window.removeEventListener("pageshow", revient);
    };
  }, []);
  return <div key={cle} ref={bande} data-bande-heure aria-hidden="true" style={figee ? { backgroundColor: figee } : undefined} />;
}

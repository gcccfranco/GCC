"use client";

import { useEffect, useRef, useState } from "react";

/** La bande unie de 8 px qui donne sa couleur à la bande de l'heure des apps installées, et ôte le flou d'iOS dessous
 *  (globals.css, `data-bande-heure` ; B8, docs/spec-corrections-app-installee.md). iOS lit sa couleur quand l'élément
 *  paraît, puis plus jamais : à chaque changement de couleur (page, thème, panneau), signalé par sa transition de 1 ms,
 *  l'élément est remplacé par un neuf. */
export function BandeHeure() {
  const [cle, setCle] = useState(0);
  const bande = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bande.current;
    const neuf = () => setCle((c) => c + 1);
    el?.addEventListener("transitionend", neuf);
    return () => el?.removeEventListener("transitionend", neuf);
  }, [cle]);
  return <div key={cle} ref={bande} data-bande-heure aria-hidden="true" />;
}

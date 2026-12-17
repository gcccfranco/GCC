"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { cleDeTransition } from "@/lib/deuxVolets";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // App Musiciens : ni remontée ni fondu. Le lecteur et son panneau restent en place d'un chant à l'autre, et le fondu
  // (une opacité, donc une pile à part) laissait passer les barres du site par-dessus l'app. Le segment, pas l'adresse :
  // sur `musiciens.<domaine>`, l'accueil de l'app est à `/`.
  const musiciens = useSelectedLayoutSegment() === "musiciens";
  // Une section en deux volets (lot U4 bis, Q2 ; Chants, lot U5, Q15) n'est remontée qu'en la
  // quittant : sa liste reste montée d'un élément à l'autre ; `DeuxVolets` (ou `ChantsVolets`)
  // fait le fondu de ses volets.
  const cle = musiciens ? "/musiciens" : cleDeTransition(pathname);

  // Une page s'ouvre en haut (D1, 17/12/2026). Next ne s'en charge pas toujours : il saute une page dont le volet est
  // caché (Chants, Évènements… en un volet) et laisse celle dont le début est déjà à l'écran ; venue du bas d'une autre
  // page, la nouvelle gardait son défilement. Pas au retour du navigateur (il rend la position), ni vers une ancre. Les
  // pages qui retiennent leur position (Chants, Setlists) ou visent une ligne (Planning) passent après.
  const avant = useRef(cle);
  const retourVers = useRef<string | null>(null);
  useEffect(() => {
    const noter = () => { retourVers.current = window.location.pathname; };
    window.addEventListener("popstate", noter);
    return () => window.removeEventListener("popstate", noter);
  }, []);
  useLayoutEffect(() => {
    if (avant.current === cle) return;
    avant.current = cle;
    const retour = retourVers.current === window.location.pathname;
    retourVers.current = null;
    if (!retour && !window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [cle]);

  return (
    <div key={cle} className={musiciens ? undefined : "page-fade"}>
      {children}
    </div>
  );
}

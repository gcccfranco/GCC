"use client";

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
  return (
    <div key={musiciens ? "/musiciens" : cleDeTransition(pathname)} className={musiciens ? undefined : "page-fade"}>
      {children}
    </div>
  );
}

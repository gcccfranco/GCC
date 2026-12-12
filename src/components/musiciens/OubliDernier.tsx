"use client";

import { useEffect } from "react";
import { oublierDernier } from "@/lib/musiciens/memoire";

/** Adresse du panneau Setlists de l'app, sans reprise du dernier chant. */
export const LISTE_APP = "/musiciens?liste=1";

/** App Musiciens, devant une setlist ou un chant disparu (ou dont l'accès est retiré) : le « dernier chant » qui y
 *  menait s'oublie, sinon chaque lancement de l'app revient buter sur le même écran. Sans réseau, on ne conclut
 *  rien : un chant jamais gardé sur l'appareil se lit « introuvable » alors qu'il existe. Ne rend rien. */
export function OubliDernier({ setlistId, slug }: { setlistId?: string; slug?: string }) {
  useEffect(() => {
    if (!navigator.onLine) return;
    if (setlistId) oublierDernier({ setlistId });
    else if (slug) oublierDernier({ slug });
  }, [setlistId, slug]);
  return null;
}

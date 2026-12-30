"use client";

// Navigation 2.0 : retient, à chaque page, le segment de Louange et le planning vus, que rouvrent l'onglet et `/planning`.
import { useEffect, useLayoutEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { chantDeLAdresse, retenirAdresseNav2, retenirOrigineChant } from "@/lib/navigation2";

export function RetenirNav2() {
  const pathname = usePathname() || "";
  // La requête suit aussi : un groupe choisi dans la page (`?groupe=`) ne change pas le chemin.
  const requete = useSearchParams()?.toString() ?? "";
  useEffect(() => { retenirAdresseNav2(pathname, requete); }, [pathname, requete]);
  // BUG-04 : un lien vers un chant retient la page d'où on l'ouvre (capture, avant la navigation du client).
  useEffect(() => {
    const surClic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.origin !== window.location.origin) return;
      const slug = chantDeLAdresse(a.pathname);
      if (!slug || chantDeLAdresse(window.location.pathname) === slug) return;
      // Depuis une autre fiche de chant (deux volets), l'origine reste celle de la liste.
      if (chantDeLAdresse(window.location.pathname)) return;
      // Le dictionnaire d'accords s'ouvre depuis un chant et y ramène : ce n'est pas de là que le chant vient.
      if (/^(\/musiciens)?\/accords\/?$/.test(window.location.pathname)) return;
      retenirOrigineChant(slug, window.location.pathname + window.location.search);
    };
    document.addEventListener("click", surClic, true);
    return () => document.removeEventListener("click", surClic, true);
  }, []);
  // `data-bo` : le Back-Office garde sa barre du haut (globals.css, bloc « Lot AY ») ; posé d'abord par SCRIPT_NAV2.
  useLayoutEffect(() => {
    if (pathname.startsWith("/back-office")) document.documentElement.dataset.bo = "";
    else delete document.documentElement.dataset.bo;
  }, [pathname]);
  return null;
}

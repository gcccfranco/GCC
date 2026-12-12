"use client";

// Navigation 2.0 : retient, à chaque page, le segment de Louange et le planning vus, que rouvrent l'onglet et `/planning`.
import { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { retenirAdresseNav2 } from "@/lib/navigation2";

export function RetenirNav2() {
  const pathname = usePathname() || "";
  useEffect(() => { retenirAdresseNav2(pathname, window.location.search); }, [pathname]);
  // `data-bo` : le Back-Office garde sa barre du haut (globals.css, bloc « Lot AY ») ; posé d'abord par SCRIPT_NAV2.
  useLayoutEffect(() => {
    if (pathname.startsWith("/back-office")) document.documentElement.dataset.bo = "";
    else delete document.documentElement.dataset.bo;
  }, [pathname]);
  return null;
}

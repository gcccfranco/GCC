"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { suivreTraitsNonGardes, traitsNonGardes } from "@/lib/partition/copieTraits";

let dit = false;

/** Appareil plein : la setlist est gardée, pas les traits du Crayon. Dit une fois par ouverture de l'app. */
export function AvisTraitsNonGardes() {
  const { t } = useTranslation();
  const refuses = useSyncExternalStore(suivreTraitsNonGardes, traitsNonGardes, () => false);
  const [fini, setFini] = useState(() => dit);
  useEffect(() => {
    if (!refuses || fini) return;
    const id = setTimeout(() => { dit = true; setFini(true); }, 8000);
    return () => clearTimeout(id);
  }, [refuses, fini]);
  if (!refuses || fini) return null;
  return <div data-traits-non-gardes className="material-panel rounded-xl px-4 py-2 text-sm text-foreground [box-shadow:var(--shadow-flottant)]">{t("performance.traitsNonGardes")}</div>;
}

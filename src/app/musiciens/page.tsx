"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { PanneauSetlists } from "@/components/musiciens/PanneauSetlists";
import { adresseDernier, lireDernier } from "@/lib/musiciens/memoire";

// Accueil de l'app Musiciens (D13) : on rouvre le dernier chant, à sa page ; sinon (toute première ouverture, ou retour
// volontaire `?liste=1`), le panneau Setlists sur le dossier « À venir ». La garde d'accès est dans layout.tsx.
export default function MusiciensPage() {
  const { t } = useTranslation();
  const router = useRouter();
  // `undefined` : on ne sait pas encore ; `null` : on reste sur le panneau.
  const [reprise, setReprise] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("liste") !== "1" ? lireDernier() : null;
    const cible = d ? adresseDernier(d) : null;
    if (cible) router.replace(cible);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- décidé une fois après le montage, avec la redirection (lu du stockage)
    setReprise(cible);
  }, [router]);

  if (reprise !== null) return null;
  return (
    <>
      {/* Grand écran : la place à droite du panneau dit quoi faire. */}
      <p className="fixed inset-y-0 left-[323px] right-0 hidden items-center justify-center px-8 text-center text-sm text-muted-foreground md:flex">{t("appMusiciens.accueil")}</p>
      <PanneauSetlists epingle plein onAllerChant={(id, rang) => router.push(`/musiciens/setlists/${encodeURIComponent(id)}?chant=${rang}`)} />
    </>
  );
}

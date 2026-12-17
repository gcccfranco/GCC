"use client";

import { useLuAuNavigateur } from "@/hooks/useMonte";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { adresseDernier, lireDernier } from "@/lib/musiciens/memoire";
import { Icone } from "./Icones";
import { usePlacePastilles } from "./pastilles";

const adresseDuLecteur = () => { const d = lireDernier(); return d ? adresseDernier(d) : "/musiciens/"; };

/** Pages Outils de l'app Musiciens (Accords, Harmonie) : « ‹ Lecteur » ramène au dernier chant ouvert (T8). */
export function BarreRetourLecteur() {
  const { t } = useTranslation();
  const pastilles = usePlacePastilles(); // iPad, app en fenêtre : le bouton reste à droite des pastilles d'iPadOS (C11)
  const retour = useLuAuNavigateur(adresseDuLecteur, "/musiciens/");
  return (
    <div data-retour-lecteur className="sticky top-0 z-30 flex h-12 items-center border-b border-border bg-background/90 px-2 backdrop-blur" style={{ paddingTop: "env(safe-area-inset-top, 0px)", paddingLeft: pastilles || undefined }}>
      <Link href={retour} className="flex h-10 items-center gap-1 rounded-full pl-1 pr-3 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Icone nom="retour" />{t("appMusiciens.outils.retourLecteur")}
      </Link>
    </div>
  );
}

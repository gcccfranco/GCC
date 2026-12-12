"use client";

// Navigation 2.0, § 2.4 (règles 1 et 7) : à droite de l'en-tête des pages principales (Accueil, Planning, Louange,
// Église, Mes dates, Profil), la cloche puis le cercle du profil, à toutes les tailles. Le cercle porte l'initiale ;
// il ouvre le Profil (`/moi`).
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/firebase/auth";
import { Cloche } from "@/components/layout/Cloche";
import { useNomDuMembre } from "@/components/layout/MenuCompte";
import { useARemplir } from "@/components/navigation2/useARemplir";

/** Bouton rond de l'en-tête (cloche, « … », +) : 44 px, en relief, comme sur la planche. */
export const ROND_ENTETE =
  "raised h-11 w-11 shrink-0 rounded-full text-foreground/85 hover:text-foreground flex items-center justify-center transition-[color,transform] duration-150 active:scale-[.94] cursor-pointer";

export function OutilsCompte() {
  const { t } = useTranslation();
  const { user, loading, probablementConnecte } = useAuth();
  const { displayName, initial } = useNomDuMembre();
  // Règle 7 : un point rouge pour un responsable qui a des plannings à remplir.
  const aRemplir = useARemplir();
  const point = (aRemplir?.length ?? 0) > 0;
  if (!user) {
    // Pendant la lecture de la session d'un membre : les deux places, sans rien de cliquable.
    return loading && probablementConnecte ? (
      <span aria-hidden className="flex shrink-0 gap-2">
        <span className={`${ROND_ENTETE} pointer-events-none`} />
        <span className="h-11 w-11 shrink-0 rounded-full bg-secondary" />
      </span>
    ) : null;
  }
  return (
    <span data-testid="outils-compte" className="flex shrink-0 items-center gap-2">
      <Cloche boutonClassName={ROND_ENTETE} />
      <Link
        href="/moi"
        aria-label={point ? `${t("nav2.profil")} · ${t("nav2.aRemplir.titre")}` : t("nav2.profil")}
        title={displayName}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground text-base font-bold text-background transition-transform duration-150 active:scale-[.94]"
      >
        {initial}
        {point && <span data-testid="point-a-remplir" aria-hidden className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-destructive ring-2 ring-background" />}
      </Link>
    </span>
  );
}

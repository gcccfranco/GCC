"use client";

import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Impasse } from "@/components/layout/Impasse";
import { EchecLecture } from "@/components/layout/EchecLecture";
import { useProfile } from "@/lib/firebase/users";
import type { AccesHarmonie } from "@/lib/harmonie/useHarmonie";

/** « Cette page est réservée aux musiciens » : « Se connecter » pour un visiteur, sinon « Voir les chants ».
 *  Profil non lu : la page ne refuse rien, elle propose de relire. */
export function ImpasseHarmonie({ acces }: { acces: AccesHarmonie }) {
  const { t } = useTranslation();
  const { user } = useProfile();
  const chemin = usePathname() || "/harmonie";
  if (acces.echec) return <EchecLecture reessayer={acces.relire} className="justify-center px-[var(--marge-page)] py-16" />;
  const sortie = user
    ? { href: "/songs", label: t("common.notFound.cta") }
    : { href: `/login?from=${chemin}`, label: t("mesServices.login") };
  return <Impasse icone={Lock} titre={t("common.noAccess")} aide={user ? t("common.noAccessAide") : undefined} sortie={sortie} />;
}

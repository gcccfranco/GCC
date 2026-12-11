"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { envoyerDepuisGcc } from "@/lib/performance/reglagesCompte";

/** GCC, à la première ouverture qui suit T5 (docs/spec-app-musiciens.md, § 4.3) : les réglages du mode louange de
 *  l'appareil partent sur le compte d'un musicien, pour que l'app Musiciens (autre adresse, autre stockage) les
 *  retrouve. Une fois par compte et par appareil, quand la page s'est posée (rien ne presse). Ne rend rien. */
export function EnvoiReglagesCompte() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { musicien, chargement } = useAccesHarmonie();
  const dansApp = pathname.startsWith("/musiciens");
  useEffect(() => {
    if (!user || chargement || !musicien || dansApp) return;
    const id = setTimeout(() => void envoyerDepuisGcc(user.uid), 15_000);
    return () => clearTimeout(id);
  }, [user, musicien, chargement, dansApp]);
  return null;
}

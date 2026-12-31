"use client";

import { useEffect } from "react";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { EVENEMENT_REGLAGES } from "@/hooks/useReglagesAffichage";
import { envoyerDepuisGcc } from "@/lib/performance/reglagesCompte";
import { suivreRole } from "@/lib/performance/roleSurCompte";

/** GCC, à la première ouverture qui suit T5 (docs/spec-app-musiciens.md, § 4.3) : les réglages du mode louange de
 *  l'appareil partent sur le compte d'un musicien, pour que l'app Musiciens (autre adresse, autre stockage) les
 *  retrouve. Une fois par compte et par appareil, quand la page s'est posée (rien ne presse). « Je joue » suit le compte
 *  dans les deux sens, pour tout le monde (dans l'app, `synchroniser` s'en charge). Ne rend rien. */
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
  // Le segment, pas l'adresse : sur `musiciens.<domaine>`, l'accueil de l'app est à `/`.
  const app = useSelectedLayoutSegment() === "musiciens";
  const uid = user?.uid;
  useEffect(() => {
    if (!uid || app) return;
    return suivreRole(uid, () => {
      // Pendant qu'on joue, rien ne bouge à l'écran ; en quittant le mode louange, la page relit ses réglages.
      if (!document.querySelector("[data-performance-mode]")) window.dispatchEvent(new Event(EVENEMENT_REGLAGES));
    });
  }, [uid, app]);
  return null;
}

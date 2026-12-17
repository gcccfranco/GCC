"use client";

// Navigation 2.0, § 2.5 (Timothée, 12/12 : « quand on arrive sur le site faudra directement se connecter ») : sans
// session, toute page de l'app ouvre la connexion, puis revient à l'adresse demandée. La garde est côté navigateur
// (la session Firebase n'est connue que là), comme `RequireAuth` ; pendant la lecture de la session, un squelette,
// jamais la page d'un visiteur. Montée par layout.tsx seulement quand `NAVIGATION_2` est allumé.
import { useEffect } from "react";
import { usePathname, useRouter, useSelectedLayoutSegment } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth";
import { estOuverteSansSession } from "@/lib/navigation2";
import { Squelette } from "@/components/layout/Squelette";

export function PorteConnexion({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || "/";
  // Une adresse inconnue dit qu'elle n'existe pas (not-found.tsx) au lieu de demander la connexion (D2, 17/12/2026).
  const inconnue = useSelectedLayoutSegment()?.replace("/", "") === "_not-found";
  const ouverte = inconnue || estOuverteSansSession(pathname);

  useEffect(() => {
    if (ouverte || loading || user) return;
    const ici = pathname + window.location.search;
    router.replace(ici === "/" ? "/login" : `/login?from=${encodeURIComponent(ici)}`);
  }, [ouverte, loading, user, pathname, router]);

  if (ouverte || user) return <>{children}</>;
  return loading ? <Squelette /> : null;
}

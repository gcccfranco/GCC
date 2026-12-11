"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { useProfile } from "@/lib/firebase/users";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { useEffect, useState } from "react";
import { synchroniser } from "@/lib/performance/reglagesCompte";
import { adresseGcc } from "@/lib/musiciens/retrait";

/** Garde d'accès de /musiciens et /musiciens/setlists/[id] (§ 4.2) : côté client, comme `canSeeSetlist`.
 *  Plein écran : couvre la barre de navigation, la barre latérale et la barre d'onglets du layout racine. */
export function GardeMusiciens({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { user, loading } = useProfile();
  const { musicien, chargement } = useAccesHarmonie();
  // D19 : les réglages du compte sont posés dans le cache de l'appareil avant que le lecteur les lise (4 s au plus).
  // Prêts pour quel compte : une connexion par-dessus une autre (autre uid) attend de nouveau la lecture du compte.
  const [pretsPour, setPretsPour] = useState<string | null>(null);
  const uid = user && musicien ? user.uid : null;
  const reglagesPrets = pretsPour === uid;
  useEffect(() => {
    if (!uid) return;
    const delai = setTimeout(() => setPretsPour(uid), 4000);
    const arreter = synchroniser(uid, () => setPretsPour(uid));
    return () => { clearTimeout(delai); arreter(); };
  }, [uid]);

  const ecran = (contenu: React.ReactNode) => (
    <div data-garde-musiciens className="fixed inset-0 z-[9998] overflow-auto bg-background">{contenu}</div>
  );
  const message = (texte: string, lien: { href: string; label: string }) => (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 px-4">
      <p className="text-sm text-muted-foreground">{texte}</p>
      <Link href={lien.href} className="text-sm text-foreground hover:underline">{lien.label}</Link>
    </div>
  );

  if (loading || (user && chargement) || (uid && !reglagesPrets)) return ecran(<div className="flex min-h-full items-center justify-center"><p className="text-sm text-muted-foreground">{t("common.loading")}</p></div>);
  // Non connecté : la connexion habituelle (lien vers /login, comme les autres pages protégées).
  if (!user) return ecran(message(t("setlists.detail.loginRequired"), { href: "/login?from=/musiciens", label: t("common.header.login") }));
  if (!musicien) return ecran(message(t("appMusiciens.reserve"), { href: adresseGcc(), label: t("appMusiciens.ouvrirGcc") }));
  return ecran(children);
}

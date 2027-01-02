"use client";

import Link from "next/link";
import { useSelectedLayoutSegments } from "next/navigation";
import { useTranslation } from "react-i18next";
import { EchecLecture } from "@/components/layout/EchecLecture";
import { useProfile } from "@/lib/firebase/users";
import { reseauMuet } from "@/lib/firebase/restauration";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { useEffect, useState } from "react";
import { synchroniser } from "@/lib/performance/reglagesCompte";
import { adresseGcc } from "@/lib/musiciens/retrait";
import { poserFondApp, retirerFondApp } from "@/lib/musiciens/fondApp";

/** Compte reconnu musicien à sa dernière visite en ligne (son uid), gardé sur l'appareil. */
const RECONNU = "musiciens-reconnu";
const lireReconnu = () => { try { return localStorage.getItem(RECONNU); } catch { return null; } };

/** Garde d'accès de /musiciens et /musiciens/setlists/[id] (§ 4.2) : côté client, comme `canSeeSetlist`.
 *  Plein écran : couvre la barre de navigation, la barre latérale et la barre d'onglets du layout racine.
 *  Hors ligne (relecture du 12/12) : le profil ne se lit pas (`echec`) et le planning non plus ; le compte reconnu
 *  musicien à sa dernière visite en ligne entre quand même. La garde n'ouvre aucune donnée : elle affiche l'app. */
export function GardeMusiciens({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  // La page Connexion de l'app (`/musiciens/connexion`) s'affiche sans session ni contrôle d'accès.
  const surConnexion = useSelectedLayoutSegments()[0] === "connexion";
  const { user, loading, echec } = useProfile();
  const acces = useAccesHarmonie({ relireSiNon: true });
  const { chargement } = acces;
  // Planning non lu (Google occupé) : comme hors ligne, on ne sait pas s'il est encore musicien.
  const horsLigne = echec || acces.planningEnEchec || (typeof navigator !== "undefined" && !navigator.onLine);
  // Lancement (docs/spec-corrections-app-installee.md, A2) : le compte reconnu entre sans attendre le planning (un
  // Google Sheet, plusieurs secondes) ; la vérification se fait derrière, et il ressort s'il n'est plus musicien.
  // Une première visite sur l'appareil attend comme avant.
  const reconnu = !!user && lireReconnu() === user.uid;
  const musicien = acces.musicien || (reconnu && (chargement || horsLigne));
  useEffect(() => {
    if (!user || loading || chargement) return;
    try {
      if (acces.musicien) localStorage.setItem(RECONNU, user.uid);
      else if (!horsLigne) localStorage.removeItem(RECONNU); // lu en ligne : il n'est plus musicien
    } catch { /* stockage refusé */ }
  }, [user, loading, chargement, acces.musicien, horsLigne]);
  // D19 : les réglages du compte sont posés dans le cache de l'appareil avant que le lecteur les lise (4 s au plus ; réseau muet : ceux de l'appareil, sans attendre).
  // Compte reconnu : ils se lisent en même temps que le profil, pas après.
  // Prêts pour quel compte : une connexion par-dessus une autre (autre uid) attend de nouveau la lecture du compte.
  const [pretsPour, setPretsPour] = useState<string | null>(null);
  const uid = user && musicien ? user.uid : null;
  const reglagesPrets = pretsPour === uid;
  useEffect(() => {
    if (!uid) return;
    const delai = setTimeout(() => setPretsPour(uid), reseauMuet() ? 500 : 4000);
    const arreter = synchroniser(uid, () => setPretsPour(uid));
    return () => { clearTimeout(delai); arreter(); };
  }, [uid]);

  // Bandeau de l'heure (C6) : le fond de la page est celui du thème du lecteur tant que l'app est à l'écran (arrivée
  // sans rechargement comprise), et le site retrouve le sien en sortant.
  useEffect(() => { poserFondApp(); return retirerFondApp; }, []);

  const ecran = (contenu: React.ReactNode) => (
    <div data-garde-musiciens className="fixed inset-0 z-[9998] overflow-auto bg-background">{contenu}</div>
  );
  const message = (texte: string, lien: { href: string; label: string }) => (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 px-4">
      <p className="text-sm text-muted-foreground">{texte}</p>
      <Link href={lien.href} className="text-sm text-foreground hover:underline">{lien.label}</Link>
    </div>
  );

  if (surConnexion) return ecran(children);
  // Un profil qui se fait attendre : le compte reconnu entre, un autre peut réessayer.
  if ((loading && !acces.traine) || (user && chargement && !reconnu && !acces.traine) || (uid && !reglagesPrets)) return ecran(<div className="flex min-h-full items-center justify-center"><p className="attente-lente text-sm text-muted-foreground">{t("common.loading")}</p></div>);
  // Non connecté : un écran à lui, et la connexion dans l'app (`/musiciens/connexion`, dans la portée du manifeste).
  // `from` : la page demandée (une setlist, un chant, `/` sur l'hôte de l'app), pas toujours l'accueil de l'app.
  if (!user) return ecran(
    <div data-ecran-deconnecte className="flex min-h-full flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-base text-foreground">{t("appMusiciens.deconnecte")}</p>
      <Link href={`/musiciens/connexion?from=${encodeURIComponent(window.location.pathname + window.location.search)}`} className="inline-flex min-h-11 items-center rounded-full bg-foreground px-6 text-[15px] font-semibold text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">{t("common.header.login")}</Link>
    </div>,
  );
  // Profil ou planning non lu, compte jamais reconnu ici : on ne sait pas encore ; ce n'est pas un refus.
  if (!musicien && (acces.echec || acces.planningEnEchec || acces.traine)) return ecran(<div className="flex min-h-full items-center justify-center px-4"><EchecLecture reessayer={acces.echec || acces.traine ? acces.relire : () => window.location.reload()} /></div>);
  if (!musicien) return ecran(message(t("appMusiciens.reserve"), { href: adresseGcc(), label: t("appMusiciens.ouvrirGcc") }));
  return ecran(children);
}

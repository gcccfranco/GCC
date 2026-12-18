"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { PerformanceMode } from "@/components/performance/PerformanceMode";
import { usePreferencesAffichage } from "@/app/setlists/[id]/_hooks/usePreferencesAffichage";
import { fetchSongAST, type SongContent } from "@/lib/api/songs";
import { useProfile } from "@/lib/firebase/users";
import { vueMusicien } from "@/lib/planning/rolePlanning";
import { ecrireDernier } from "@/lib/musiciens/memoire";
import { LISTE_APP, OubliDernier } from "./OubliDernier";
import { SignalPret } from "./contexteCoquille";
import { useRetoucheChant } from "./useRetoucheChant";
import type { SetlistItem } from "@/types/setList";

/** Un chant joué seul dans l'app Musiciens (D12) : le lecteur sur une setlist d'un seul chant, qui n'existe pas en base.
 *  Tonalité recommandée par défaut (CLAUDE.md, « Tonalité recommandée »). Il lit ma partition et la retouche (lot BC). */
export function LecteurChantSeul({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, profile, loading, echec } = useProfile();
  const [contenu, setContenu] = useState<SongContent | null | undefined>(undefined);
  const { layout, jianpuPref, changeLayout, changeJianpuPref } = usePreferencesAffichage(user?.uid ?? null, loading);

  useEffect(() => {
    let vivant = true;
    void fetchSongAST(slug).then((c) => { if (vivant) setContenu(c); });
    return () => { vivant = false; };
  }, [slug]);
  useEffect(() => { if (contenu) ecrireDernier({ slug }); }, [contenu, slug]);
  const mienne = useRetoucheChant(slug, contenu, user?.uid, profile);

  // Couche cachée pendant ce temps (Coquille).
  if (contenu === undefined) return null;
  if (contenu === null) return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 px-4">
      <SignalPret />
      <OubliDernier slug={slug} />
      <p className="text-sm text-muted-foreground">{t("appMusiciens.chantIntrouvable")}</p>
      <Link href={LISTE_APP} className="text-sm text-foreground hover:underline">{t("appMusiciens.ilots.setlists")}</Link>
    </div>
  );
  const item: SetlistItem = {
    songSlug: slug, position: 1, keyOverride: contenu.ast.metadata.recommendedKey ?? null, showChords: true, showPinyin: true,
    useJianpu: false, jianpuSheet: false, sectionNotes: {}, notes: "", ...mienne.surItem,
  };
  return (
    <>
    <PerformanceMode
      uid={user?.uid ?? null}
      items={[item]}
      contents={{ [slug]: contenu }}
      setlistId={`chant-${slug}`}
      setlistTitle={contenu.ast.metadata.title ?? slug}
      affichage={layout}
      onAffichageChange={changeLayout}
      jianpuPref={jianpuPref}
      onJianpuPrefChange={changeJianpuPref}
      // F2 n° 3 : la vue part quand le profil est connu ; avant, le lecteur garde ses choix.
      // Profil illisible (hors ligne) : vue inconnue, rien ne s'applique (relecture de F2, 17/12/2026).
      app={{ chantSeul: true, vue: loading || echec ? undefined : vueMusicien(null, profile?.joue) }}
      // Lot BC : ma partition de ce chant (version lue, retouche par le Crayon, ordre de mes sections, traits).
      {...(user ? {
        lectures: mienne.lectures,
        onChoisirLecture: mienne.choisirLecture,
        retouche: mienne.retouche,
        onMaVersion: mienne.ouvrirOrdre,
        onPartager: mienne.ouvrirPartage,
        traits: mienne.traits,
        onTraitsChange: mienne.traitsChanges,
        echecTraits: mienne.echecTraits,
        chantsCharges: mienne.chantsCharges,
        partitionsEnEchec: mienne.partitionsEnEchec,
        traitsEnAttente: mienne.traitsEnAttente,
      } : {})}
      onOuvrirSetlist={(id) => router.push(`/musiciens/setlists/${id}`)}
      onClose={() => router.push("/musiciens?liste=1")}
    />
    {mienne.feuilles}
    </>
  );
}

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
import type { SetlistItem } from "@/types/setList";

/** Un chant joué seul dans l'app Musiciens (D12) : le lecteur sur une setlist d'un seul chant, qui n'existe pas en base.
 *  Tonalité recommandée par défaut (CLAUDE.md, « Tonalité recommandée »). */
export function LecteurChantSeul({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, profile, loading } = useProfile();
  const [contenu, setContenu] = useState<SongContent | null | undefined>(undefined);
  const { layout, jianpuPref, changeLayout, changeJianpuPref } = usePreferencesAffichage(user?.uid ?? null, loading);

  useEffect(() => {
    let vivant = true;
    void fetchSongAST(slug).then((c) => { if (vivant) setContenu(c); });
    return () => { vivant = false; };
  }, [slug]);
  useEffect(() => { if (contenu) ecrireDernier({ slug }); }, [contenu, slug]);

  if (contenu === undefined) return <div className="flex min-h-full items-center justify-center"><p className="text-sm text-muted-foreground">{t("common.loading")}</p></div>;
  if (contenu === null) return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 px-4">
      <OubliDernier slug={slug} />
      <p className="text-sm text-muted-foreground">{t("appMusiciens.chantIntrouvable")}</p>
      <Link href={LISTE_APP} className="text-sm text-foreground hover:underline">{t("appMusiciens.ilots.setlists")}</Link>
    </div>
  );
  const item: SetlistItem = {
    songSlug: slug, position: 1, keyOverride: contenu.ast.metadata.recommendedKey ?? null, showChords: true, showPinyin: true,
    useJianpu: false, jianpuSheet: false, structureOverride: null, sectionNotes: {}, notes: "",
  };
  return (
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
      app={{ chantSeul: true, vue: vueMusicien(null, profile?.joue) }}
      onOuvrirSetlist={(id) => router.push(`/musiciens/setlists/${id}`)}
      onClose={() => router.push("/musiciens?liste=1")}
    />
  );
}

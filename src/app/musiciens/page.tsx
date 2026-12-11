"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useProfile } from "@/lib/firebase/users";
import { getSetlistsFrom } from "@/lib/firebase/setlists";
import { canSeeSetlist } from "@/lib/access";
import { datesServies, loadPlanningData } from "@/lib/planning/names";
import { aujourdhuiLocal } from "@/lib/setlist/liste";
import { formatDate, langueCourte } from "@/lib/utils/formatDate";
import { titreAffiche } from "@/lib/fetes/droits";
import type { FSSetlist } from "@/types/setList";

// Écran provisoire : le panneau Setlists (T4) le remplace. La garde d'accès est dans layout.tsx.
export default function MusiciensPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user, profile } = useProfile();
  // `undefined` : on ne sait pas encore ; `null` : on reste sur la liste.
  const [reprise, setReprise] = useState<string | null | undefined>(undefined);
  const [liste, setListe] = useState<FSSetlist[] | null>(null);
  const [echec, setEchec] = useState(false);

  // D13 : on rouvre le dernier chant, sauf retour volontaire à la liste (`?liste=1`).
  useEffect(() => {
    let cible: string | null = null;
    if (new URLSearchParams(window.location.search).get("liste") !== "1") {
      try {
        const d = JSON.parse(localStorage.getItem("musiciens-dernier") ?? "null");
        if (d && typeof d.setlistId === "string" && Number.isInteger(d.chant) && d.chant >= 1) cible = `/musiciens/setlists/${encodeURIComponent(d.setlistId)}?chant=${d.chant}`;
      } catch { /* valeur illisible : la liste */ }
    }
    if (cible) router.replace(cible);
    setReprise(cible);
  }, [router]);

  useEffect(() => {
    if (!user || reprise !== null) return;
    let vivant = true;
    Promise.all([getSetlistsFrom(aujourdhuiLocal(), 30, { strict: true }), loadPlanningData().catch(() => null)])
      .then(([toutes, planning]) => {
        const dates = planning && profile?.planningName ? datesServies(planning, profile.planningName) : undefined;
        if (vivant) setListe(toutes.filter((s) => !s.isPrivate && !s.isDraft && canSeeSetlist(user, profile, s, dates)));
      })
      .catch(() => { if (vivant) setEchec(true); });
    return () => { vivant = false; };
  }, [user, profile, reprise]);

  if (reprise !== null) return null;
  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="mb-4 text-xl font-semibold">{t("appMusiciens.aVenir")}</h1>
      {echec ? <p className="text-sm text-muted-foreground">{t("appMusiciens.erreur")}</p>
        : !liste ? <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        : !liste.length ? <p className="text-sm text-muted-foreground">{t("appMusiciens.aucune")}</p>
        : (
          <ul className="divide-y divide-border">
            {liste.map((s) => (
              <li key={s.id}>
                <Link href={`/musiciens/setlists/${s.id}`} className="flex flex-col py-3">
                  <span className="font-medium">{titreAffiche(s, langueCourte(i18n.language))}</span>
                  <span className="text-sm text-muted-foreground">{formatDate(s.date, i18n.language)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}

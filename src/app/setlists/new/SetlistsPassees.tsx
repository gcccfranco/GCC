"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Search, X } from "lucide-react";
import { EnTetePage } from "@/components/layout/EnTetePage";
import { SetlistCard } from "@/components/setlists/SetlistCard";
import { duplicateSetlist, getMySetlists, getSetlists } from "@/lib/firebase/setlists";
import type { FSSetlist } from "@/types/setList";
import { useProfile } from "@/lib/firebase/users";
import { canDuplicateSetlist, canSeeSetlist } from "@/lib/access";
import { todayIso } from "@/lib/scene/dimanches";
import { EtatVide } from "@/components/layout/EtatVide";

// « Repartir d'une setlist passée » (lot U5 bis, Q14) : les setlists passées
// que la personne voit et peut dupliquer, la plus récente d'abord. « Reprendre »
// est la duplication d'aujourd'hui (copie privée, mêmes date, présidence et
// catégorie), ouverte dans « Modifier ».

export function SetlistsPassees() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, profile } = useProfile();
  const [setlists, setSetlists] = useState<FSSetlist[] | null>(null);
  const [recherche, setRecherche] = useState("");
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const [illisible, setIllisible] = useState(false);
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    if (!user) return;
    let annule = false;
    // Partagées + mes privées (getSetlists ne rend ni privées ni brouillons).
    Promise.all([getSetlists(true), getMySetlists(user.uid, true)])
      .then(([partagees, privees]) => {
        if (!annule) setSetlists([...new Map([...partagees, ...privees].map((s) => [s.id, s])).values()]);
      })
      .catch(() => {
        if (!annule) setIllisible(true);
      });
    return () => {
      annule = true;
    };
  }, [user, essai]);

  const passees = useMemo(() => {
    if (!user || !setlists) return [];
    const aujourdhui = todayIso();
    return setlists
      .filter((s) => s.date < aujourdhui && canSeeSetlist(user, profile, s) && canDuplicateSetlist(user, profile, s))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [setlists, user, profile]);

  const affichees = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!q) return passees;
    return passees.filter(
      (s) => s.title.toLowerCase().includes(q) || (s.leader ?? "").toLowerCase().includes(q) || s.date.includes(q),
    );
  }, [passees, recherche]);

  async function reprendre(s: FSSetlist) {
    if (!user) return;
    setEnCours(s.id);
    setErreur(false);
    try {
      const id = await duplicateSetlist(s, user.uid, `${s.title} ${t("setlists.detail.duplicateCopySuffix")}`);
      router.push(`/setlists/${id}/edit`);
    } catch {
      setEnCours(null);
      setErreur(true);
    }
  }

  return (
    <div className="relative">
      {/* Agencement v18 (R1, R8, tranche Z) : l'en-tête commun et son seul retour. */}
      <EnTetePage
        retour={{ href: "/setlists/new", label: t("setlists.form.titleNew") }}
        titre={t("setlists.entree.passee")}
        sousTitre={t("setlists.entree.passeeHint")}
      />
      <div className="px-[var(--marge-page)] pb-28">

        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            enterKeyHint="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder={t("setlists.entree.passeesRecherche")}
            aria-label={t("setlists.entree.passeesRecherche")}
            className="sur-gris w-full rounded-full border border-transparent py-2.5 pl-9 pr-9 text-[16px] text-foreground placeholder:text-muted-foreground focus:border-ring/50 focus:outline-none focus:ring-[3px] focus:ring-ring/10 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {recherche && (
            <button
              type="button"
              onClick={() => setRecherche("")}
              aria-label={t("common.buttons.reset")}
              className="absolute right-1 top-1/2 -translate-y-1/2 p-2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {erreur && (
          <p role="alert" className="mb-3 text-sm text-destructive">
            {t("setlists.entree.reprendreErreur")}
          </p>
        )}

        {illisible ? (
          <EtatVide
            surGris
            action={
              <button
                type="button"
                onClick={() => { setIllisible(false); setSetlists(null); setEssai((n) => n + 1); }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
              >
                {t("common.retry")}
              </button>
            }
          >
            {t("setlists.list.listUnreadable")}
          </EtatVide>
        ) : setlists === null ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t("common.loading")}</p>
        ) : affichees.length === 0 ? (
          <EtatVide role="status" surGris>
            {t(recherche.trim() ? "setlists.entree.aucunePasseeRecherche" : "setlists.entree.aucunePassee")}
          </EtatVide>
        ) : (
          <ul aria-label={t("setlists.entree.passee")}>
            {affichees.map((s) => (
              <li key={s.id} className="flex items-center gap-4">
                <div className="min-w-0 flex-1">
                  <SetlistCard setlist={s} />
                </div>
                <button
                  type="button"
                  onClick={() => void reprendre(s)}
                  disabled={enCours !== null}
                  aria-label={t("setlists.entree.reprendreLabel", { title: s.title })}
                  className="h-9 shrink-0 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground transition-[background-color,transform] duration-150 hover:bg-muted active:scale-[.97] disabled:opacity-50"
                >
                  {enCours === s.id ? "…" : t("setlists.entree.reprendre")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

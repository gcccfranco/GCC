"use client";

import { compter } from "@/lib/usage";
import { useEffect, useMemo, useRef, useState } from "react";
import { Send, Check, EyeOff } from "lucide-react";
import { messageDuRefus } from "@/lib/refus";
import { useTranslation } from "react-i18next";
import { authHeader } from "@/lib/firebase/setlists";
import { BACK_OFFICE } from "@/lib/backOffice";
import { ChampSelect } from "@/components/ui/champ-select"
import { EchecLecture } from "@/components/layout/EchecLecture";
import { nbEchecs, nomPublication } from "@/lib/planning/lectures";
import { getCurrentTri } from "@/lib/planning/utils";
import { libelleAudience, libelleServicePlanning } from "@/components/admin/libelles";
import {
  PUBLISHABLE_PLANNINGS,
  canPublishPlanning,
  getPublishedQuarters,
  TRI_ORDER,
  triRank,
} from "@/lib/planning/releases";

/**
 * Panneau « Publier un planning » (intégré à /notifier). Pour le planning choisi
 * (parmi ceux que l'utilisateur a le droit de publier), liste les trimestres de
 * l'année courante avec leur statut. Publier un trimestre futur le révèle à tous
 * les membres et envoie une notification à l'audience du planning. Le trimestre
 * courant et les passés sont déjà visibles automatiquement.
 */
export function PublishPlanningPanel({
  isAdmin,
  notifyRights,
}: {
  isAdmin: boolean;
  notifyRights: string[];
}) {
  const { t, i18n } = useTranslation();
  const year = new Date().getFullYear();
  const current = getCurrentTri();

  const plannings = useMemo(
    () => PUBLISHABLE_PLANNINGS.filter((p) => canPublishPlanning(p, isAdmin, notifyRights)),
    [isAdmin, notifyRights]
  );
  const [key, setKey] = useState(plannings[0]?.key ?? "");
  const planning = plannings.find((p) => p.key === key);

  const [published, setPublished] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyTri, setBusyTri] = useState("");
  const [confirmTri, setConfirmTri] = useState("");
  const [feedback, setFeedback] = useState("");

  const [illisible, setIllisible] = useState(false);
  const [essai, setEssai] = useState(0);
  // Le planning choisi au retour d'une réponse : celle d'un autre planning ne s'affiche pas.
  const cleChoisie = useRef(key);

  useEffect(() => {
    cleChoisie.current = key;
    if (!key) return;
    let vivant = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement : l'état suit la requête lancée ici
    setLoading(true);
    setIllisible(false);
    setFeedback("");
    setConfirmTri("");
    setBusyTri("");
    const avant = nbEchecs(nomPublication(key, year));
    getPublishedQuarters(key, year).then((p) => {
      if (!vivant) return;
      setPublished(p);
      setIllisible(nbEchecs(nomPublication(key, year)) > avant);
      setLoading(false);
    });
    return () => { vivant = false; };
  }, [key, year, essai]);

  async function act(tri: string, publish: boolean) {
    setBusyTri(tri);
    setFeedback("");
    setConfirmTri("");
    try {
      const headers = await authHeader();
      const res = await fetch("/api/planning/release", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ key, tri, publish, year }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (publish) compter("cmd.planning.publier");
        if (cleChoisie.current !== key) return;
        setPublished(data.published ?? []);
        setFeedback(
          publish
            ? data.notified
              ? t("planning.trimestrePublieNotifie", { tri, count: data.sent ?? 0 })
              : data.dejaAnnonce
                ? `${t("planning.trimestrePublie", { tri })} ${t(BACK_OFFICE ? "planning.dejaAnnonce" : "planning.dejaAnnonceEnLigne")}`
                : t("planning.trimestrePublie", { tri })
            : t("planning.trimestreMasque", { tri })
        );
      } else if (cleChoisie.current === key) {
        setFeedback(messageDuRefus(t, res.status, data, t("backOffice.boE1.publier.echec")));
      }
    } catch {
      if (cleChoisie.current === key) setFeedback(t("backOffice.boE1.publier.echecConnexion"));
    } finally {
      if (cleChoisie.current === key) setBusyTri("");
    }
  }

  if (!planning) {
    return (
      <div className="carte-groupe p-5">
        <p className="text-sm text-muted-foreground">
          {t("backOffice.boE1.publier.pasAutorise")}
        </p>
      </div>
    );
  }

  return (
    <div className="carte-groupe p-5 space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="publier-planning" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
          {t("backOffice.boE1.publier.planning")}
        </label>
        <ChampSelect
          id="publier-planning"
          value={key}
          onChange={(e) => setKey(e.target.value)}
        >
          {plannings.map((p) => (
            <option key={p.key} value={p.key}>
              {libelleServicePlanning(t, i18n.language === "zh-CN", p.label)}
            </option>
          ))}
        </ChampSelect>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("backOffice.boE1.publier.explicationDebut")}{" "}
        <span className="font-semibold text-foreground">
          {libelleAudience(t, i18n.language === "zh-CN", planning.notifyAudience)}
        </span>{" "}
        {t("backOffice.boE1.publier.explicationFin")}
      </p>

      <div className="space-y-2">
        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-4">{t("backOffice.boE1.publier.chargement")}</p>
        ) : illisible ? (
          <EchecLecture reessayer={() => setEssai((n) => n + 1)} />
        ) : (
          TRI_ORDER.map((tri) => {
            const isPublished = published.includes(tri);
            const isPastOrCurrent = triRank(tri) <= triRank(current);
            const busy = busyTri === tri;
            return (
              <div
                key={tri}
                className="flex items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold text-foreground">
                    {tri} {year}
                  </span>
                  {isPublished ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 dark:text-green-400">
                      <Check className="h-3.5 w-3.5" /> {t("backOffice.boE1.publier.publie")}
                    </span>
                  ) : isPastOrCurrent ? (
                    <span className="text-xs text-muted-foreground">{t("backOffice.boE1.publier.visibleAuto")}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <EyeOff className="h-3.5 w-3.5" /> {t("backOffice.boE1.publier.masque")}
                    </span>
                  )}
                </div>

                {isPublished ? (
                  <button
                    onClick={() => act(tri, false)}
                    disabled={busy}
                    className="h-8 px-3 rounded-lg border border-transparent bg-secondary text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
                  >
                    {busy ? "…" : t("backOffice.boE1.publier.masquer")}
                  </button>
                ) : isPastOrCurrent ? null : confirmTri === tri ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setConfirmTri("")}
                      className="h-8 px-3 rounded-lg border border-transparent bg-secondary text-xs font-semibold text-muted-foreground"
                    >
                      {t("backOffice.boE1.publier.annuler")}
                    </button>
                    <button
                      onClick={() => act(tri, true)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {busy ? t("backOffice.boE1.publier.publication") : t("backOffice.boE1.publier.confirmer")}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmTri(tri)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
                  >
                    {t("backOffice.boE1.publier.publierBouton")}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {confirmTri && (
        <p className="text-xs text-muted-foreground">
          {t("backOffice.boE1.publier.confirmDebut")}{" "}
          <span className="font-semibold text-foreground">
            {confirmTri} {year}
          </span>{" "}
          {t("backOffice.boE1.publier.confirmFin", {
            label: libelleServicePlanning(t, i18n.language === "zh-CN", planning.label),
            audience: libelleAudience(t, i18n.language === "zh-CN", planning.notifyAudience),
          })}
        </p>
      )}

      {feedback && <p className="text-xs text-muted-foreground">{feedback}</p>}
    </div>
  );
}

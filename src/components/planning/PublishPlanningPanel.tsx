"use client";

import { compter } from "@/lib/usage";
import { useEffect, useMemo, useState } from "react";
import { Send, Check, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { authHeader } from "@/lib/firebase/setlists";
import { BACK_OFFICE } from "@/lib/backOffice";
import { ChampSelect } from "@/components/ui/champ-select"
import { getCurrentTri } from "@/lib/planning/utils";
import { audienceLabel } from "@/lib/push/audiences";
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
  const { t } = useTranslation();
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

  useEffect(() => {
    if (!key) return;
    setLoading(true);
    setFeedback("");
    setConfirmTri("");
    getPublishedQuarters(key, year)
      .then(setPublished)
      .finally(() => setLoading(false));
  }, [key, year]);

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
      } else {
        setFeedback(data.error || t("backOffice.boE1.publier.echec"));
      }
    } catch {
      setFeedback(t("backOffice.boE1.publier.echecConnexion"));
    } finally {
      setBusyTri("");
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
              {p.label}
            </option>
          ))}
        </ChampSelect>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("backOffice.boE1.publier.explicationDebut")}{" "}
        <span className="font-semibold text-foreground">
          {audienceLabel(planning.notifyAudience)}
        </span>{" "}
        {t("backOffice.boE1.publier.explicationFin")}
      </p>

      <div className="space-y-2">
        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-4">{t("backOffice.boE1.publier.chargement")}</p>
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
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700">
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
            label: planning.label,
            audience: audienceLabel(planning.notifyAudience),
          })}
        </p>
      )}

      {feedback && <p className="text-xs text-muted-foreground">{feedback}</p>}
    </div>
  );
}

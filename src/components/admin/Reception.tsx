"use client";

// Messages › Réception (lot U6, B2 ; bloc sorti de `admin/page.tsx`, l. 475 et 621) :
// signalements et propositions de chants, admins seuls (règles : reports, songProposals).
import { lienDeLaPage, origineDuSite } from "@/lib/report/lienPage";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { CheckCircle2, ChevronDown, ChevronUp, ExternalLink, FileText, Play, Trash2 } from "lucide-react";
import { getSongProposals, setProposalStatus, deleteSongProposal } from "@/lib/firebase/songProposals";
import type { SongProposal } from "@/types/songProposal";
import { getReports, setReportStatus, deleteReport } from "@/lib/firebase/reports";
import type { Report } from "@/types/report";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Pill } from "./commun";
import { EtatVide } from "@/components/layout/EtatVide"
import { EchecLecture } from "@/components/layout/EchecLecture"

/** Signalements et propositions de chants, avec leurs actions : lus une fois, mis à jour sur
 *  place après chaque écriture (règles : reports, songProposals, admins). Partagé par l'ancien
 *  bloc (interrupteur coupé) et la Réception du Back-Office (U4 bis, B7). */
export function useReception() {
  const { t } = useTranslation();
  const [proposals, setProposals] = useState<SongProposal[]>([]);
  const [loadingProposals, setLoadingProposals] = useState(true);
  const [proposalBusy, setProposalBusy] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [reportBusy, setReportBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Une lecture ratée ne se présente pas comme une réception vide.
  const [echec, setEchec] = useState(false);

  const lire = useCallback(() => {
    getSongProposals().then(setProposals).catch(() => setEchec(true)).finally(() => setLoadingProposals(false));
    getReports().then(setReports).catch(() => setEchec(true)).finally(() => setLoadingReports(false));
  }, []);
  useEffect(lire, [lire]);
  function relire() {
    setEchec(false);
    setLoadingProposals(true);
    setLoadingReports(true);
    lire();
  }

  async function handleProposalStatus(p: SongProposal, status: SongProposal["status"]) {
    setProposalBusy(p.id);
    setError("");
    try {
      await setProposalStatus(p.id, status);
      setProposals((prev) => prev.map((x) => (x.id === p.id ? { ...x, status } : x)));
    } catch {
      setError(t("admin.reception.erreurMajProposition"));
    } finally {
      setProposalBusy(null);
    }
  }

  async function handleProposalDelete(p: SongProposal) {
    setProposalBusy(p.id);
    setError("");
    try {
      await deleteSongProposal(p.id);
      setProposals((prev) => prev.filter((x) => x.id !== p.id));
    } catch {
      setError(t("admin.reception.erreurSupprProposition"));
    } finally {
      setProposalBusy(null);
    }
  }

  async function handleReportStatus(r: Report, status: Report["status"]) {
    setReportBusy(r.id);
    setError("");
    try {
      await setReportStatus(r.id, status);
      setReports((prev) => prev.map((x) => (x.id === r.id ? { ...x, status } : x)));
    } catch {
      setError(t("admin.reception.erreurMajSignalement"));
    } finally {
      setReportBusy(null);
    }
  }

  async function handleReportDelete(r: Report) {
    setReportBusy(r.id);
    setError("");
    try {
      await deleteReport(r.id);
      setReports((prev) => prev.filter((x) => x.id !== r.id));
    } catch {
      setError(t("admin.reception.erreurSupprSignalement"));
    } finally {
      setReportBusy(null);
    }
  }

  return {
    proposals, loadingProposals, proposalBusy, reports, loadingReports, reportBusy, error, echec, relire,
    handleProposalStatus, handleProposalDelete, handleReportStatus, handleReportDelete,
  };
}

/** `onEnAttente` : signalements et propositions en attente (pastille de l'onglet). */
export function Reception({ onEnAttente }: { onEnAttente?: (n: number) => void }) {
  const { t, i18n } = useTranslation();
  const lieu = i18n.language === "zh-CN" ? "zh-CN" : "fr-FR";
  const {
    proposals, loadingProposals, proposalBusy, reports, loadingReports, reportBusy, error, echec, relire,
    handleProposalStatus, handleProposalDelete, handleReportStatus, handleReportDelete,
  } = useReception();
  const [showResolvedReports, setShowResolvedReports] = useState(false);
  const [showResolvedProposals, setShowResolvedProposals] = useState(false);
  const [expandedReport, setExpandedReport] = useState<string | null>(null);
  const [expandedProposal, setExpandedProposal] = useState<string | null>(null);

  const pendingProposals = proposals.filter((p) => p.status === "pending");
  const pendingReports = reports.filter((r) => r.status === "pending");
  const resolvedProposals = proposals.filter((p) => p.status !== "pending");
  const resolvedReports = reports.filter((r) => r.status !== "pending");
  const visibleProposals = showResolvedProposals ? proposals : pendingProposals;
  const visibleReports = showResolvedReports ? reports : pendingReports;

  useEffect(() => {
    onEnAttente?.(pendingReports.length + pendingProposals.length);
  }, [onEnAttente, pendingReports.length, pendingProposals.length]);

  if (echec) return <EchecLecture reessayer={relire} />;
  return (
    <div className="space-y-5">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ── Réception : signalements ── */}
      <div className="carte-groupe p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground">
            {t("backOffice.reception.titreSignalements")}
          </h2>
          {pendingReports.length > 0 && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-secondary text-foreground">
              {t("backOffice.reception.enAttente", { n: pendingReports.length })}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {t("backOffice.reception.aideSignalements")}
        </p>

        {loadingReports ? (
          <p className="text-sm text-muted-foreground py-4 text-center">{t("common.loading")}</p>
        ) : reports.length === 0 ? (
          <EtatVide compact>{t("backOffice.reception.aucunSignalement")}</EtatVide>
        ) : (
          <div className="space-y-2">
            {visibleReports.map((r) => {
              const busy = reportBusy === r.id;
              const expanded = expandedReport === r.id;
              return (
                <div
                  key={r.id}
                  className={`rounded-xl bg-card ${
                    r.status !== "pending" ? "opacity-60" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedReport(expanded ? null : r.id)}
                    className="w-full flex items-start justify-between gap-2 px-4 py-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{r.title}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {r.authorName}
                        {r.createdAt ? ` · ${r.createdAt.toLocaleDateString(lieu)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Pill
                        label={t(r.kind === "song" ? "backOffice.reception.chant" : "backOffice.reception.site")}
                        color={r.kind === "song" ? "#2563eb" : "#9333ea"}
                      />
                      {r.status === "resolved" && <Pill label={t("backOffice.reception.traite")} color="#16a34a" />}
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="border-t border-border px-4 py-3 space-y-2">
                      {r.description && (
                        <p className="text-xs text-foreground whitespace-pre-wrap">{r.description}</p>
                      )}

                      {((r.kind === "song" && r.songSlug) || r.pageUrl) && (
                        <div className="flex flex-wrap gap-3">
                          {r.kind === "song" && r.songSlug && (
                            <Link
                              href={`/songs/${r.songSlug}`}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground underline underline-offset-2 hover:text-muted-foreground"
                            >
                              <ExternalLink className="h-3 w-3" />
                              {r.songTitle || t("backOffice.reception.voirChant")}
                            </Link>
                          )}
                          {r.pageUrl && (lienDeLaPage(r.pageUrl, origineDuSite()) ? (
                            <a
                              href={r.pageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                            >
                              <ExternalLink className="h-3 w-3" />
                              {t("backOffice.reception.page")}
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">{t("backOffice.reception.page")} : {r.pageUrl}</span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-1">
                        {r.status === "pending" ? (
                          <Button
                            variant="outline"
                            onClick={() => handleReportStatus(r, "resolved")}
                            disabled={busy}
                            className="h-9 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                            {t("backOffice.reception.marquerTraite")}
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            onClick={() => handleReportStatus(r, "pending")}
                            disabled={busy}
                            className="h-9 text-xs"
                          >
                            {t("backOffice.reception.rouvrir")}
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReportDelete(r)}
                          disabled={busy}
                          className="h-9 w-9 rounded-full bg-secondary text-muted-foreground hover:text-destructive flex items-center justify-center disabled:opacity-50"
                          aria-label={t("backOffice.reception.supprimerSignalement")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {resolvedReports.length > 0 && (
              <button
                type="button"
                onClick={() => setShowResolvedReports((v) => !v)}
                className="w-full text-xs font-semibold text-muted-foreground hover:text-foreground py-1.5"
              >
                {showResolvedReports
                  ? t("backOffice.reception.masquerTraites")
                  : t("backOffice.reception.voirTraites", { n: resolvedReports.length })}
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Réception : propositions de chants ── */}
      <div className="carte-groupe p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground">
            {t("backOffice.reception.titrePropositions")}
          </h2>
          {pendingProposals.length > 0 && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-secondary text-foreground">
              {t("backOffice.reception.enAttente", { n: pendingProposals.length })}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {t("backOffice.reception.aidePropositions")}
        </p>

        {loadingProposals ? (
          <p className="text-sm text-muted-foreground py-4 text-center">{t("common.loading")}</p>
        ) : proposals.length === 0 ? (
          <EtatVide compact>{t("backOffice.reception.aucuneProposition")}</EtatVide>
        ) : (
          <div className="space-y-2">
            {visibleProposals.map((p) => {
              const busy = proposalBusy === p.id;
              const expanded = expandedProposal === p.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl bg-card ${
                    p.status !== "pending" ? "opacity-60" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedProposal(expanded ? null : p.id)}
                    className="w-full flex items-start justify-between gap-2 px-4 py-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{p.title}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {t("backOffice.reception.proposePar", { nom: p.authorName })}
                        {p.createdAt ? ` · ${p.createdAt.toLocaleDateString(lieu)}` : ""}
                      </p>
                      {p.setlistId && <p className="text-xs text-muted-foreground truncate">{t("backOffice.reception.pourSetlist", { setlist: p.setlistTitre, id: p.id })}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.status === "accepted" && <Pill label={t("backOffice.reception.traite")} color="#16a34a" />}
                      {p.status === "rejected" && <Pill label={t("backOffice.reception.refuse")} color="#dc2626" />}
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="border-t border-border px-4 py-3 space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={p.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground underline underline-offset-2 hover:text-muted-foreground"
                        >
                          <Play className="h-3.5 w-3.5" />
                          YouTube
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        {p.pdfUrl && (
                          <a
                            href={p.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground underline underline-offset-2 hover:text-muted-foreground"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {t("backOffice.reception.partition")}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        {p.status !== "accepted" && (
                          <Button
                            variant="outline"
                            onClick={() => handleProposalStatus(p, "accepted")}
                            disabled={busy}
                            className="h-9 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                            {t("backOffice.reception.marquerTraite")}
                          </Button>
                        )}
                        {p.status === "pending" && (
                          <Button
                            variant="outline"
                            onClick={() => handleProposalStatus(p, "rejected")}
                            disabled={busy}
                            className="h-9 text-xs"
                          >
                            {t("backOffice.reception.refuser")}
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleProposalDelete(p)}
                          disabled={busy}
                          className="h-9 w-9 rounded-full bg-secondary text-muted-foreground hover:text-destructive flex items-center justify-center disabled:opacity-50"
                          aria-label={t("backOffice.reception.supprimerProposition")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {resolvedProposals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowResolvedProposals((v) => !v)}
                className="w-full text-xs font-semibold text-muted-foreground hover:text-foreground py-1.5"
              >
                {showResolvedProposals
                  ? t("backOffice.reception.masquerTraites")
                  : t("backOffice.reception.voirTraites", { n: resolvedProposals.length })}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

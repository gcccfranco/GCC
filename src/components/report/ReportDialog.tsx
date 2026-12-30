"use client";

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { AlertCircle, X, Send } from "lucide-react";
import { useAuth } from "@/lib/firebase/auth";
import { authHeader } from "@/lib/firebase/setlists";
import { REPORT_LIMITS } from "@/lib/report/reportValidator";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { ReportKind } from "@/types/report";
import { compter } from "@/lib/usage";

interface ReportDialogProps {
  open: boolean;
  onClose: () => void;
  kind: ReportKind;
  /** kind === "song" : chant concerné */
  songSlug?: string;
  songTitle?: string;
  /** Résumé et détails pré-remplis (ex. un doigté manquant du dictionnaire d'accords). */
  titreInitial?: string;
  descriptionInitiale?: string;
  /** Au-dessus du mode louange (z-9999), comme `PartagerMaPartition`. */
  surLecteur?: boolean;
}

/**
 * Modal de signalement partagé (problème chant ou site). Réservé aux membres
 * connectés : enregistre le signalement (→ inbox /admin) et notifie les admins.
 */
export function ReportDialog({ open, onClose, kind, songSlug, songTitle, titreInitial, descriptionInitiale, surLecteur }: ReportDialogProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  // Le composant reste monté entre deux ouvertures → on repart d'un formulaire vierge.
  const [ouvertVu, setOuvertVu] = useState(open);
  if (ouvertVu !== open) {
    setOuvertVu(open);
    if (open) setStatus("idle");
  }

  const id = useId();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    const form = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const headers = await authHeader();
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          kind,
          songSlug: kind === "song" ? songSlug ?? "" : "",
          songTitle: kind === "song" ? songTitle ?? "" : "",
        }),
      });
      if (res.ok && kind === "song") compter("cmd.chant.signaler");
      setStatus(res.ok ? "done" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent
        aria-describedby={undefined}
        overlayClassName={surLecteur ? "z-[10011]" : undefined}
        className={`left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 bg-card rounded-xl [box-shadow:var(--shadow-flottant)] flex flex-col ${surLecteur ? "z-[10011]" : ""}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pl-4 pr-1 py-1 border-b border-border">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
            <DialogTitle className="text-sm font-semibold text-foreground">{t("signalement.titre")}</DialogTitle>
          </div>
          <DialogClose
            className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label={t("signalement.fermer")}
          >
            <X className="h-4 w-4" />
          </DialogClose>
        </div>

        {/* Corps */}
        {!user ? (
          <div className="px-4 py-6 space-y-3 text-center">
            <p className="text-sm text-muted-foreground">
              {t("signalement.connecte")}
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-medium rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {t("signalement.seConnecter")}
            </Link>
          </div>
        ) : status === "done" ? (
          <p className="px-4 py-6 text-sm text-muted-foreground flex items-center justify-center gap-1.5">
            <span className="text-green-500">✓</span> {t("signalement.envoye")}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="px-4 py-4 space-y-3">
            <div className="space-y-1">
              <label htmlFor={`${id}-resume`} className="text-xs font-medium text-muted-foreground">{t("signalement.resume")}</label>
              <input
                id={`${id}-resume`}
                name="title"
                defaultValue={titreInitial ?? (kind === "song" && songTitle ? t("signalement.resumeChant", { titre: songTitle }) : "")}
                placeholder={kind === "site" ? t("signalement.resumePlaceholder") : undefined}
                required
                minLength={3}
                maxLength={REPORT_LIMITS.title}
                className="w-full px-3 py-2.5 text-[16px] sm:text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor={`${id}-details`} className="text-xs font-medium text-muted-foreground">
                {t("signalement.details")} <span className="font-normal">{t("signalement.optionnel")}</span>
              </label>
              <textarea
                id={`${id}-details`}
                name="description"
                defaultValue={descriptionInitiale}
                placeholder={t("signalement.detailsPlaceholder")}
                rows={3}
                maxLength={REPORT_LIMITS.description}
                className="w-full px-3 py-2.5 text-[16px] sm:text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-none"
              />
            </div>

            {status === "error" && (
              <p className="text-xs text-destructive">{t("signalement.erreur")}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("signalement.annuler")}
              </button>
              <button
                type="submit"
                disabled={status === "loading"}
                className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {status === "loading" ? t("signalement.envoi") : t("signalement.envoyer")}
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

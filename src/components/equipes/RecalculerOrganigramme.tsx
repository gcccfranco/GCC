"use client";

// « Recalculer depuis l'organigramme » (lot U6, R4) : pose équipes et référents
// (`dansEquipes`, `referentDe`) de tous les membres des équipes. Admins seuls (`{ tous: true }` de /api/equipes/rattachement). Retours du
// 06/10/2026 : l'onglet Import qui le portait est retiré. Agencement v18 (B8 de
// docs/spec-agencement-v18.md) : le bouton passe dans l'en-tête d'Équipes (outil en
// contour), son résultat s'affiche sous l'en-tête : le hook rend les deux morceaux, que
// la page pose chacun à sa place. Relecture de T5 : sur téléphone le bouton n'est qu'une
// icône et l'infobulle n'existe pas au toucher ; l'aide (ce que le calcul écrit sur les
// profils) se lit dans la fenêtre du site, avant de lancer.
import { useState } from "react";
import { ErreurDite, messageDuRefus, messageErreur } from "@/lib/refus";
import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import { authHeader } from "@/lib/firebase/setlists";
import { viderCacheProfils } from "@/lib/firebase/users";
import { useConfirmer } from "@/components/layout/Confirmer";

export function useRecalculOrganigramme() {
  const { t } = useTranslation();
  const confirmer = useConfirmer();
  const [etat, setEtat] = useState<"busy" | number | null>(null);
  const [erreur, setErreur] = useState("");

  const nomEquipe = (id: string) => id.startsWith("louange:")
    ? t(`acces.sousEquipe.${id.slice("louange:".length)}`) : t(`equipes.court.${id}`, { defaultValue: id });

  async function demander(confirmes: string[]) {
    const res = await fetch("/api/equipes/rattachement", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeader()) },
      body: JSON.stringify(confirmes.length ? { tous: true, confirmes } : { tous: true }),
    });
    viderCacheProfils(); // même en cas d'échec : le serveur a pu écrire (lot LF)
    const json = (await res.json().catch(() => ({}))) as { maj?: number; nouveaux?: { uid: string; nom: string; equipe: string }[]; error?: string };
    if (!res.ok) throw new ErreurDite(messageDuRefus(t, res.status, json, t("equipes.recalcul.erreur")));
    return json;
  }

  async function recalculer() {
    if (!(await confirmer({ titre: t("equipes.recalcul.question"), texte: t("equipes.recalcul.aide"), action: t("equipes.recalcul.action") }))) return;
    setEtat("busy");
    setErreur("");
    try {
      let json = await demander([]);
      // Des référents nouveaux : rien n'est écrit tant que l'admin ne les a pas lus et confirmés.
      if (json.nouveaux?.length) {
        const qui = json.nouveaux.map((r) => `${r.nom} (${nomEquipe(r.equipe)})`).join(", ");
        if (!(await confirmer({
          titre: t("equipes.recalcul.referents", { count: json.nouveaux.length }), texte: t("equipes.recalcul.referentsTexte", { qui }),
          action: t("equipes.recalcul.referentsAction"),
        }))) { setEtat(null); return; }
        json = await demander(json.nouveaux.map((r) => `${r.uid}|${r.equipe}`));
        if (json.nouveaux?.length) throw new ErreurDite(t("equipes.recalcul.change"));
      }
      setEtat(json.maj ?? 0);
    } catch (e) {
      setErreur(messageErreur(t, e, t("equipes.recalcul.erreur")));
      setEtat(null);
    }
  }

  const libelle = t("equipes.recalcul.bouton");
  const bouton = (
    <button
      type="button"
      onClick={() => void recalculer()}
      disabled={etat === "busy"}
      aria-label={libelle}
      title={t("equipes.recalcul.aide")}
      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-background px-3 text-sm font-semibold text-foreground shadow-[inset_0_0_0_1px_hsl(var(--border))] transition-colors hover:bg-secondary disabled:opacity-60 sm:px-4"
    >
      <RefreshCw className={`h-4 w-4 shrink-0 ${etat === "busy" ? "animate-spin" : ""}`} aria-hidden />
      <span className="hidden sm:inline">{libelle}</span>
    </button>
  );

  const resultat =
    typeof etat === "number" ? (
      <p className="mt-2 text-sm text-foreground" aria-live="polite">{t("equipes.recalcul.fait", { count: etat })}</p>
    ) : erreur ? (
      <p className="mt-2 text-sm text-destructive" aria-live="polite">{erreur}</p>
    ) : null;

  return { bouton, resultat };
}

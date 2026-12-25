"use client";

// Une ligne de « À faire » (BO-B) : l'icône de sa sorte, le titre, une ligne de contexte et, à droite, le bouton
// au verbe précis qui mène à l'endroit exact.
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { CalendarDays, ChevronRight, Drama, FileText, ListChecks, MessageSquare, Ticket, UserPlus, UserX, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LigneAFaire, SorteAFaire } from "@/lib/tableauDeBord/aFaire";
import { LIGNE_ENTIERE, TOUCHER_44 } from "@/lib/toucher44";
import { texteLigne } from "./texte";

const ICONES: Record<SorteAFaire, LucideIcon> = {
  cases: CalendarDays, absence: UserX, tache: ListChecks, inscriptions: Ticket, scene: Drama, compteRendu: FileText, messages: MessageSquare, comptes: UserPlus,
};

export function RangeeAFaire({ ligne, today }: { ligne: LigneAFaire; today: string }) {
  const { t, i18n } = useTranslation();
  const Icone = ICONES[ligne.sorte];
  const { titre, contexte, retard, verbe, objet } = texteLigne(ligne, t, i18n.language, today);
  const relier = ligne.verbe === "relier";
  const fait = ligne.verbe === "fait";
  const enRetard = ligne.sorte === "tache" && (ligne.date ?? today) < today;
  return (
    <li
      data-testid="ligne-a-faire" data-sorte={ligne.sorte} data-verbe={ligne.verbe} data-a-moi={String(ligne.aMoi)}
      className={`flex items-center gap-3 px-4 py-3 ${relier ? "relative rounded-[inherit] hover:bg-secondary/60 active:bg-secondary/60" : ""}`}
    >
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-muted-foreground">
        <Icone className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        {/* BO-G, 14 : le titre se coupe (deux lignes, puis « … ») avant que le verbe ne quitte la ligne. */}
        <b className="line-clamp-2 text-balance break-words text-base font-semibold text-foreground" title={titre}>{titre}</b>
        <span className="block text-balance break-words text-sm text-muted-foreground">
          {contexte}
          {retard && <span className={enRetard ? "whitespace-nowrap font-semibold text-red-700 dark:text-red-400" : "whitespace-nowrap"}>{retard}</span>}
        </span>
      </span>
      {relier ? (
        /* compte-10 : « Relier » est une navigation, pas une action : toute la ligne se touche (zone étendue au <li>),
           un chevron à droite, aucun bouton à contour. */
        <Link
          href={ligne.href} aria-label={t("backOffice.aFaire.verbeAria", { verbe, titre: objet ?? titre })}
          className={`flex min-h-11 shrink-0 items-center gap-0.5 rounded-md text-sm leading-tight text-muted-foreground focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring ${LIGNE_ENTIERE}`}
        >
          <span>{verbe}</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
        </Link>
      ) : (
        /* BO16 (b) : au téléphone, un verbe long passe sur deux lignes, et le titre garde sa place (deux lignes). */
        <Button
          asChild variant="outline"
          className={`h-auto min-h-10 max-w-[8.5rem] shrink-0 gap-0.5 whitespace-normal py-1.5 pl-3 ${fait ? "pr-3" : "pr-2"} text-left text-sm leading-tight sm:h-10 sm:max-w-none sm:whitespace-nowrap sm:pl-4 sm:pr-3 ${TOUCHER_44}`}
        >
          <Link href={ligne.href} aria-label={t("backOffice.aFaire.verbeAria", { verbe, titre: objet ?? titre })}>
            <span>{verbe}</span>
            {!fait && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
          </Link>
        </Button>
      )}
    </li>
  );
}

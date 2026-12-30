"use client";

// La liste de Mes services (lot U4 bis, B4, Q7 ; planches `mes-services-*`) : À venir · Passés
// (le rail, agencement v18, A11 ; le titre et « N à venir » sont dans l'en-tête de la section),
// puis les services par mois. Toucher une ligne ouvre le service
// (`/mes-services/[date]`) ; le lien « Setlist » mène toujours à la setlist. En grand : des
// lignes, celle du service ouvert en encre. Tablette portrait : une carte par service, sur
// deux colonnes. Téléphone : les lignes d'un mois dans une carte, avec un chevron.

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ChevronRight, Clock, ListMusic, MapPin } from "lucide-react";
import { OngletsRail } from "@/components/layout/Onglets";
import { PushPrompt } from "@/components/push/PushPrompt";
import { Tile } from "@/components/ui/tile";
import { useDisposition } from "@/hooks/useDisposition";
import type { FSSetlist } from "@/types/setList";
import { MOIS } from "@/lib/planning/utils";
import { joursAvant } from "@/lib/planning/accueil";
import { adresseDuService, cleDuService, type ServiceGroupe } from "@/lib/planning/mesServices";
import { serviceColor } from "@/lib/serviceColors";
import { GROUPE } from "@/components/ui/group";
import { cn } from "@/lib/utils";
import { PastilleRole } from "./PastilleRole";
import { nomDuService } from "@/lib/planning/names";
import { libelleDuService } from "@/lib/planning/libelles";
import { NAVIGATION_2 } from "@/lib/navigation2";

// Navigation 2.0 (BUG-10) : le nom affiché d'un service vient de `libelles.ts` (« Prépa. Table » traduit en 中文).
const nomAffiche = NAVIGATION_2 ? libelleDuService : nomDuService;
import { EtatVide } from "@/components/layout/EtatVide";
import { EchecLecture } from "@/components/layout/EchecLecture";

export type Onglet = "upcoming" | "past";

const locale = (lang: string) => (lang === "zh-CN" ? "zh-CN" : "fr-FR");

/** « mer. 15 juil. » / « 7月15日 周三 » selon la langue. */
function jourCourt(date: string, lang: string): string {
  const jour = new Date(`${date}T12:00:00`).toLocaleDateString(locale(lang), { weekday: "short", day: "numeric", month: "short" });
  // « Dim. 4 oct. » : la majuscule au jour seulement (`capitalize` en mettait une au mois).
  return jour.charAt(0).toUpperCase() + jour.slice(1);
}

/** Regroupe par mois (« Juin 2026 » / « 2026年6月 ») en conservant l'ordre. */
function parMois(entries: ServiceGroupe[], lang: string): { label: string; items: ServiceGroupe[] }[] {
  const out: { label: string; items: ServiceGroupe[] }[] = [];
  for (const e of entries) {
    const [y, m] = e.date.split("-").map(Number);
    const label = lang === "zh-CN" ? `${y}年${m}月` : `${MOIS[m - 1]} ${y}`;
    const last = out[out.length - 1];
    if (last && last.label === label) last.items.push(e);
    else out.push({ label, items: [e] });
  }
  return out;
}

export function ListeMesServices({
  services, affiches, charge, onglet, setOnglet, aujourdhui, actif, setlistDe, seule = false, relire,
}: {
  services: ServiceGroupe[];
  affiches: ServiceGroupe[];
  charge: boolean;
  onglet: Onglet;
  setOnglet: (o: Onglet) => void;
  aujourdhui: string;
  /** Clé du service ouvert à droite (en grand). */
  actif?: string;
  setlistDe?: (s: ServiceGroupe) => FSSetlist | undefined;
  /** Colonne seule en grand (L1, `DeuxVolets colonneSeule`, sans groupe autour) : le bandeau et l'état vide sont chacun
   *  un groupe blanc sur le gris, le rail est posé sur le gris. */
  seule?: boolean;
  /** Un planning n'a pas pu être lu : la liste est peut-être incomplète, elle le dit et se relit. */
  relire?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const disposition = useDisposition();
  const mois = parMois(affiches, i18n.language);

  return (
    <div className={cn("space-y-4", seule ? "pb-4" : disposition === "grand" ? "px-4 pb-4 pt-4" : "px-[var(--marge-page)] pb-10")}>
      <PushPrompt surGris={disposition !== "grand" || seule} />

      {/* Vues : le rail (R4). */}
      <OngletsRail
        etiquette={t("mesServices.title")}
        pleineLargeur={disposition === "telephone"}
        actif={onglet}
        choisir={(o) => setOnglet(o as Onglet)}
        onglets={[
          { id: "upcoming", label: t("mesServices.tabUpcoming") },
          { id: "past", label: t("mesServices.tabPast") },
        ]}
      />

      {relire && <EchecLecture reessayer={relire} className={disposition === "tablette" ? undefined : "px-1"} />}

      {!charge ? (
        <p className="text-sm text-muted-foreground text-center py-16">{t("mesServices.loading")}</p>
      ) : affiches.length === 0 ? relire ? null : (
        <EtatVide surGris={disposition !== "grand" || seule} className={seule ? "flex h-24 items-center justify-center py-0" : undefined}>{onglet === "upcoming" ? t("mesServices.emptyUpcoming") : t("mesServices.emptyPast")}</EtatVide>
      ) : (
        <div className="space-y-5">
          {mois.map((m) => (
            <div key={m.label}>
              <p className={cn("text-sm font-semibold text-muted-foreground mb-1.5 first-letter:uppercase", disposition !== "tablette" && "px-1")}>{m.label}</p>
              <ul className={cn(
                disposition === "tablette" && "grid grid-cols-2 gap-3",
                disposition === "telephone" && GROUPE,
              )}>
                {m.items.map((e) => (
                  <LigneService
                    key={cleDuService(e)}
                    e={e}
                    href={adresseDuService(e, services)}
                    setlistId={setlistDe?.(e)?.id}
                    jours={onglet === "upcoming" ? joursAvant(e.date, aujourdhui) : -1}
                    actif={disposition === "grand" && actif === cleDuService(e)}
                    carte={disposition === "tablette"}
                    chevron={disposition === "telephone"}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LigneService({ e, href, setlistId, jours, actif, carte, chevron }: {
  e: ServiceGroupe;
  href: string;
  setlistId?: string;
  jours: number;
  actif: boolean;
  carte: boolean;
  chevron: boolean;
}) {
  const { t, i18n } = useTranslation();
  const color = serviceColor(e.service);
  const jour = new Date(`${e.date}T12:00:00`);
  const moisCourt = new Intl.DateTimeFormat(locale(i18n.language), { month: "short" }).format(jour);
  const date = jourCourt(e.date, i18n.language);
  return (
    <li
      data-testid={carte ? "carte-service" : undefined}
      className={cn(
        "relative flex items-center gap-3 px-4 py-3",
        carte ? "carte-groupe rounded-2xl" : "group-row",
        actif && "rounded-xl bg-foreground text-background [&_.text-muted-foreground]:text-background/70",
      )}
    >
      {/* Toute la ligne ouvre le service ; le lien « Setlist » passe au-dessus. */}
      <Link
        href={href}
        aria-label={`${nomAffiche(e.service, t)}, ${date}`}
        aria-current={actif ? "page" : undefined}
        className="absolute inset-0 rounded-[inherit] transition-colors active:bg-secondary/40"
      />
      <Tile color={color} big={jour.getDate()} small={moisCourt} size="lg" className={cn(actif && "!bg-background")} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-base font-semibold">{nomAffiche(e.service, t)}</p>
          {jours === 0 && (
            <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-foreground text-background">{t("mesServices.today")}</span>
          )}
          {jours > 0 && jours <= 14 && (
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full bg-secondary text-foreground">{t("mesServices.inDays", { count: jours })}</span>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{date}</p>
        {(e.time || e.location) && (
          <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            {e.time && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{e.time}</span>}
            {e.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{e.location}</span>}
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        <div className="flex flex-wrap gap-1 justify-end">
          {e.roles.map((r) => (
            <PastilleRole key={r} role={r} service={e.service} actif={actif} />
          ))}
        </div>
        {setlistId && (
          <Link
            href={`/setlists/${setlistId}`}
            className={cn(
              "relative z-10 flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full transition-colors",
              actif ? "bg-background/15 text-background" : "bg-secondary text-foreground hover:bg-secondary/80",
            )}
          >
            <ListMusic className="h-3 w-3" />
            {t("mesServices.setlist")}
          </Link>
        )}
      </div>
      {chevron && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden />}
    </li>
  );
}

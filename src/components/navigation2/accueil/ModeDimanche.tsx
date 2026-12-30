"use client"

// Lot AY, D1 (docs/spec-navigation-2.md, § 5) : le mode dimanche de l'Accueil, le dimanche de 8:00 à 17:00.
// « Maintenant · en cours » (heures, salle, progression, mon rôle ; la setlist ou Jouer, puis l'équipe), « Ensuite
// aujourd'hui », « Tout le dimanche » (les lignes de Ce dimanche). Les créneaux viennent de `lib/accueil/dimanche`.

import Link from "next/link"
import { useTranslation } from "react-i18next"
import { ChevronRight } from "lucide-react"
import { LienJouer } from "@/components/musiciens/JouerDansApp"
import { libelleRole } from "@/components/mesServices/PastilleRole"
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie"
import { serviceButtonFill } from "@/lib/serviceButton"
import { langueSalle } from "@/lib/salles/salles"
import { libelleSalle } from "@/lib/accueil/horaires"
import { SetlistIllisible } from "./SetlistIllisible"
import type { Creneau, LigneDimanche } from "@/lib/accueil/dimanche"
import type { FSSetlist } from "@/types/setList"

const CARTE = "carte-groupe rounded-2xl"
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** Le nom d'un créneau : le planning, ou le groupe de la personne (« Temps de groupe » sans groupe). */
export function useNomDuCreneau() {
  const { t } = useTranslation()
  return (c: Creneau) =>
    c.cle === "groupe"
      ? c.categorie ? t(`categories.${c.categorie}`, { defaultValue: c.categorie }) : t("nav2.tempsDeGroupe")
      : t(`planning.tabs.${c.cle}`)
}

function Point({ couleur }: { couleur: string }) {
  return <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: couleur }} />
}

export function ModeDimanche({ maintenant, ensuite, heure, setlistDuCulte, relireSetlist, onEquipe, toutLeDimanche }: {
  maintenant: Creneau | null
  ensuite: Creneau[]
  /** L'heure de l'appareil, « 10:50 ». */
  heure: string
  setlistDuCulte: FSSetlist | null
  /** Les setlists n'ont pas pu être lues. */
  relireSetlist?: () => void
  onEquipe: (l: LigneDimanche) => void
  toutLeDimanche: React.ReactNode
}) {
  const { t, i18n } = useTranslation()
  const nom = useNomDuCreneau()
  const roles = (c: Creneau) => c.mesRoles.map((r) => libelleRole(r, i18n.language, t)).join(", ")
  const { musicien } = useAccesHarmonie()
  const salle = (c: Creneau) => (c.salle ? libelleSalle(c.salle, t, langueSalle(i18n.language)) : null)

  const carteMaintenant = maintenant && (() => {
    const total = minutes(maintenant.fin) - minutes(maintenant.debut)
    const fait = Math.min(100, Math.max(0, Math.round(((minutes(heure) - minutes(maintenant.debut)) / total) * 100)))
    const setlist = maintenant.cle === "culte" ? setlistDuCulte : null
    return (
      <article data-testid="maintenant" data-cle={maintenant.cle} className={`${CARTE} p-4`}>
        <p className="text-sm font-semibold text-muted-foreground">{t("nav2.dimanche.maintenant")}</p>
        <p className="mt-0.5 flex items-center gap-2 text-lg font-bold">
          <Point couleur={maintenant.couleur} />
          <span className="min-w-0 truncate">{nom(maintenant)}</span>
        </p>
        <p className="text-sm text-muted-foreground">
          {[`${maintenant.debut} – ${maintenant.fin}`, salle(maintenant)].filter(Boolean).join(" · ")}
        </p>
        <div
          role="progressbar"
          aria-label={t("nav2.dimanche.progression")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={fait}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"
        >
          <div className="h-full rounded-full" style={{ width: `${fait}%`, background: maintenant.couleur }} />
        </div>
        {maintenant.mesRoles.length > 0 && (
          <p data-testid="ton-role" className="mt-2 text-sm">
            {t("nav2.dimanche.tonRole", { roles: roles(maintenant) })}
          </p>
        )}
        <div className="mt-3.5 flex flex-wrap gap-2">
          {setlist && (musicien ? (
            <LienJouer
              setlistId={setlist.id}
              ancien={`/setlists/${setlist.id}?louange=1`}
              className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white transition-transform duration-150 active:scale-[.97]"
              style={{ background: serviceButtonFill(maintenant.couleur) }}
            />
          ) : (
            <Link href={`/setlists/${setlist.id}`} className="inline-flex h-11 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background">
              {t("nav2.dimanche.setlistDuCulte")}
            </Link>
          ))}
          {maintenant.ligne && (
            <button
              type="button"
              onClick={() => onEquipe(maintenant.ligne!)}
              className="inline-flex h-11 items-center rounded-full bg-secondary px-4 text-sm font-semibold text-foreground"
            >
              {t("nav2.equipe")}
            </button>
          )}
        </div>
        {maintenant.cle === "culte" && !setlist && relireSetlist && <SetlistIllisible onRelire={relireSetlist} />}
      </article>
    )
  })()

  const listeEnsuite = ensuite.length > 0 && (
    <section aria-labelledby="nav2-ensuite" data-testid="ensuite">
      <h2 id="nav2-ensuite" className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("nav2.dimanche.ensuite")}</h2>
      <ul className={`${CARTE} overflow-hidden`}>
        {ensuite.map((c) => {
          const contenu = (
            <>
              <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">{c.debut}</span>
              <Point couleur={c.couleur} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-semibold">{nom(c)}</span>
                {(salle(c) || c.mesRoles.length > 0) && (
                  <span className="block truncate text-sm text-muted-foreground">{[salle(c), roles(c)].filter(Boolean).join(" · ")}</span>
                )}
              </span>
              {c.ligne && <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground/70" />}
            </>
          )
          return (
            <li key={c.cle} data-testid="ensuite-ligne" data-cle={c.cle} className="border-t border-border/70 first:border-t-0">
              {c.ligne ? (
                <button type="button" onClick={() => onEquipe(c.ligne!)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-foreground/[.03]">
                  {contenu}
                </button>
              ) : (
                <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">{contenu}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )

  return (
    <div data-testid="mode-dimanche" className="space-y-5">
      {carteMaintenant}
      {listeEnsuite}
      {toutLeDimanche}
    </div>
  )
}

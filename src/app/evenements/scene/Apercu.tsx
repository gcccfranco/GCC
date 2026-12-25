"use client"

// « Aperçu des membres » (lot U1 ; une semaine à la fois depuis Pâques · Noël, P7, Q19 ; planche
// `v18-scene-a-coord-avant-ordinateur`) : la semaine choisie (‹ ›), son premier jour en lignes
// comme le verront les membres, les autres jours et le total de la saison en une phrase
// (« Dimanche 7 février : 5 créneaux, de 14:00 à 19:00. 7 semaines, 49 créneaux en tout. »).
// Les réservations hors grille (Q8) se déplacent depuis « Toutes les réservations » (P8, Q20).

import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { todayIso } from "@/lib/scene/dimanches"
import {
  compteJours, heureLocale, jourDeSemaine, lignesDuJour, saisonDe, semainesDe,
} from "@/lib/scene/saison"
import type { Creneau, Programme } from "@/types/programme"
import { BadgeHorsGrille, Fleche, TuileDate } from "./pieces"
import { LigneJour } from "./LigneJour"
import { bornesSemaine, titreDuJour } from "./libelles"

export function Apercu({ programme, creneaux }: {
  programme: Programme
  creneaux: Creneau[]
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const titreId = useId()
  const saison = saisonDe(programme)
  const today = todayIso()
  const maintenant = heureLocale()
  const semaines = semainesDe(saison, programme.jourJ, creneaux)
  const prochaine = semaines.find((s) => s.jours.at(-1)! >= today) ?? semaines.at(-1) ?? null
  // La semaine montrée reste tant qu'elle existe, même quand la saison change (cocher « sam. »
  // ne fait pas sauter l'aperçu) ; sinon la prochaine à venir.
  const [choisie, setChoisie] = useState<string | null>(prochaine?.lundi ?? null)
  const semaine = semaines.find((s) => s.lundi === choisie) ?? prochaine
  const i = semaine ? semaines.indexOf(semaine) : -1
  const premier = semaine?.jours[0] ?? null
  const bornes = semaine ? bornesSemaine(semaine.jours, lang) : null
  /** « Dimanche 7 février : de 14:00 à 19:00. » */
  const phraseDuJour = (d: string) => t("planning.gestion.apercuJour", {
    jour: titreDuJour(d, lang),
    count: 1,
    plages: saison.plages.filter((p) => p.jour === jourDeSemaine(d))
      .map((p) => t("planning.gestion.plage", { debut: p.debut, fin: p.fin })).join(t("planning.fete.et")),
  })
  const compte = compteJours(saison, programme.jourJ)
  const zh = lang === "zh-CN"
  const total = `${t("planning.gestion.totalSemaines", { count: compte.semaines })}${zh ? "，" : ", "}${t("planning.gestion.totalCreneaux", { count: compte.jours })}${zh ? "。" : "."}`
  // L'aperçu ne lit que les réservations de la fête : l'emploi du temps fixe et Salles se voient chez les membres.
  const lignes = premier ? lignesDuJour(saison, premier, creneaux, [], { today, maintenant }) : []
  const libres = lignes.filter((l) => l.type === "libre").length

  return (
    <div className="space-y-4">
      <section aria-labelledby={titreId} className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 id={titreId} className="text-lg font-semibold">{t("planning.gestion.apercu")}</h3>
            <p className="text-sm text-muted-foreground">
              {bornes ? (bornes.au ? t("planning.semaines.titre", bornes) : t("planning.semaines.titreJour", { du: bornes.du })) : t("planning.saison.aucunJour")}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Fleche label={t("planning.semaines.precedente")} disabled={i <= 0} onClick={() => setChoisie(semaines[i - 1].lundi)}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Fleche>
            <Fleche label={t("planning.semaines.suivante")} disabled={i < 0 || i >= semaines.length - 1} onClick={() => setChoisie(semaines[i + 1].lundi)}>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Fleche>
          </div>
        </div>
        {premier && (
          <section aria-label={titreDuJour(premier, lang)} className="carte-groupe rounded-2xl">
            <div className="flex items-center gap-3 px-4 pt-3.5 pb-2">
              <TuileDate iso={premier} lang={lang} />
              <h4 className="min-w-0 flex-1 text-lg font-bold text-foreground">{titreDuJour(premier, lang)}</h4>
              <span className="shrink-0 text-sm text-muted-foreground">{t("planning.gestion.libres", { count: libres })}</span>
            </div>
            <ul className="px-3 pb-3 space-y-1.5">
              {lignes.map((l) => (
                <LigneJour
                  key={l.type === "reserve" ? l.creneau.id : `${l.type}-${l.debut}-${l.fin}`}
                  ligne={l}
                  badges={l.type === "reserve" && l.horsGrille ? <BadgeHorsGrille /> : undefined}
                  droite={l.type === "reserve"
                    ? <span>{l.creneau.auteurNom}</span>
                    : l.type === "libre"
                      ? <span className="rounded-full bg-secondary px-3 py-1 font-semibold">{t("planning.saison.reserver")}</span>
                      : undefined}
                />
              ))}
            </ul>
          </section>
        )}
        {semaine && (
          <p className="carte-groupe rounded-2xl px-4 py-3 text-sm text-muted-foreground">
            {[...semaine.jours.slice(1).map(phraseDuJour), total].join(" ")}
          </p>
        )}
      </section>
    </div>
  )
}

"use client"

// Lot AY, E3 (docs/spec-navigation-2.md, § 3.1, § 8 E3) : Mes dates, page empilée de l'Accueil et du Profil. Une
// liste, toutes mes dates tous plannings réunis (`ListeMesServices`, en une colonne) ; une ligne ouvre la feuille de
// la date (`/mes-services/[date]`, même liste, feuille ouverte) : l'équipe, puis « Ouvrir la setlist » ou, sans
// setlist, « Voir dans le planning ». Plus de page de service (`DetailService`).

import { useState } from "react"
import { versDate } from "@/components/planning/BarreDeGrille"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslation } from "react-i18next"
import { EnTetePage } from "@/components/layout/EnTetePage"
import { ListeMesServices, type Onglet } from "@/components/mesServices/ListeMesServices"
import { PastilleRole } from "@/components/mesServices/PastilleRole"
import { CarteEquipe } from "@/components/setlists/CarteEquipe"
import { EnTeteFeuille } from "@/components/ui/en-tete-feuille"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"
import { SetlistIllisible } from "@/components/navigation2/accueil/SetlistIllisible"
import { Tile } from "@/components/ui/tile"
import { useDisposition } from "@/hooks/useDisposition"
import { serviceDeLAdresse, cleDuService, type ServiceGroupe } from "@/lib/planning/mesServices"
import { serviceCategory, type PlanningData } from "@/lib/planning/names"
import { libelleDuService } from "@/lib/planning/libelles"
import { equipeDuService } from "@/lib/setlist/equipeDuService"
import { joursAvant } from "@/lib/planning/accueil"
import { serviceColor } from "@/lib/serviceColors"
import type { FSSetlist } from "@/types/setList"

const locale = (lang: string) => (lang === "zh-CN" ? "zh-CN" : "fr-FR")

/** La page du planning d'un service (« Voir dans le planning »). */
export function pageDuPlanning(service: string): string {
  if (service === "Prépa. Table" || service === "Petit déj") return "/planning/table"
  if (service === "Culte Franco") return "/planning/culte"
  if (service === "Intergroupe") return "/planning/intergroupe"
  if (service === "Interfranco") return "/planning/interfranco"
  if (service.startsWith("Campus")) return "/planning/campus"
  if (service.startsWith("EDD ")) return "/planning/edd"
  const groupe = { "Groupe Paix": "paix", "Groupe Fidélité": "fidelite", "Groupe Bonté": "bonte" }[service]
  return groupe ? `/planning/groupes?groupe=${groupe}` : "/planning"
}

export function MesDatesNav2({ services, aujourdhui, planning, monNom, setlistDe, charge, relirePlanning, relireSetlists }: {
  services: ServiceGroupe[]
  aujourdhui: string
  planning: PlanningData | null
  monNom: string
  setlistDe?: (s: ServiceGroupe) => FSSetlist | undefined
  charge: boolean
  /** Un planning, ou les setlists, n'ont pas pu être lus : c'est dit, et se relit. */
  relirePlanning?: () => void
  relireSetlists?: () => void
}) {
  const { t } = useTranslation()
  const router = useRouter()
  const chemin = usePathname() ?? "/mes-services"
  const requete = useSearchParams()
  // Le retour dit d'où l'on vient (`?depuis=moi`, posé par le Profil) ; lu une fois : ouvrir une date change l'adresse.
  const [depuisProfil] = useState(() => requete.get("depuis") === "moi")
  const disposition = useDisposition()
  const [onglet, setOnglet] = useState<Onglet>("upcoming")
  const affiches = onglet === "upcoming"
    ? services.filter((e) => e.date >= aujourdhui)
    : services.filter((e) => e.date < aujourdhui).reverse()
  const date = chemin.match(/^\/mes-services\/([^/]+)/)?.[1]
  const ouvert = date ? serviceDeLAdresse(services, date, requete.get("service"), requete.get("moment"), requete.get("seance")) ?? null : null
  const aVenir = services.filter((e) => e.date >= aujourdhui).length

  return (
    <div className="relative">
      <EnTetePage
        titre={t("nav2.mesDates")}
        retour={depuisProfil ? { href: "/moi", label: t("nav2.profil") } : { href: "/accueil", label: t("nav2.accueil") }}
        sousTitre={aVenir > 0 ? t("mesServices.upcomingCount", { count: aVenir }) : undefined}
      />
      <div className={disposition === "grand" ? "max-w-[calc(var(--colonne-liste,720px)+2*var(--marge-page))] px-[var(--marge-page)]" : undefined}>
        <ListeMesServices
          services={services}
          affiches={affiches}
          charge={charge}
          onglet={onglet}
          setOnglet={setOnglet}
          aujourdhui={aujourdhui}
          actif={ouvert ? cleDuService(ouvert) : undefined}
          setlistDe={setlistDe}
          seule={disposition === "grand"}
          relire={relirePlanning}
        />
      </div>
      <FeuilleDate
        s={ouvert}
        aujourdhui={aujourdhui}
        planning={planning}
        monNom={monNom}
        setlist={ouvert ? setlistDe?.(ouvert) : undefined}
        relireSetlists={relireSetlists}
        onFermer={() => router.replace("/mes-services", { scroll: false })}
      />
    </div>
  )
}

/** La feuille d'une date : le service, mes rôles, l'équipe, puis la setlist ou le planning. Centrée en grand. */
function FeuilleDate({ s, aujourdhui, planning, monNom, setlist, relireSetlists, onFermer }: {
  s: ServiceGroupe | null
  aujourdhui: string
  planning: PlanningData | null
  monNom: string
  setlist?: FSSetlist
  relireSetlists?: () => void
  onFermer: () => void
}) {
  const { t, i18n } = useTranslation()
  const disposition = useDisposition()
  const categorie = s ? serviceCategory(s.service) : null
  const equipe = s && planning && categorie ? equipeDuService(planning, { category: categorie, date: s.setlistDate ?? s.date, moment: s.moment }) : []
  const jour = s ? new Date(`${s.date}T12:00:00`) : null
  const n = s ? joursAvant(s.date, aujourdhui) : -1
  const quand = n < 0 ? null : n === 0 ? t("planning.accueil.aujourdhui") : n === 1 ? t("planning.accueil.demain") : t("planning.accueil.dansJours", { count: n })
  const grand = disposition === "grand"
  return (
    <Drawer open={s !== null} onOpenChange={(o) => !o && onFermer()}>
      <DrawerContent
        aria-describedby={undefined}
        data-testid="feuille-date"
        className={grand ? "inset-x-[max(1rem,calc(50%-15rem))] bottom-6 max-h-[85dvh] rounded-2xl after:hidden" : "max-h-[90dvh]"}
      >
        {s && jour && (
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-5 pb-[max(1.25rem,var(--sab,0px))] pt-3">
            <EnTeteFeuille
              Titre={DrawerTitle}
              titre={new Intl.DateTimeFormat(locale(i18n.language), { weekday: "long", day: "numeric", month: "long" }).format(jour)}
              onFermer={onFermer}
              labelFermer={t("harmonie.fermer")}
              className="[&>*:first-child]:first-letter:uppercase"
            />
            <div className="flex items-center gap-3">
              <Tile color={serviceColor(s.service)} big={jour.getDate()} small={new Intl.DateTimeFormat(locale(i18n.language), { month: "short" }).format(jour)} size="lg" />
              <div className="min-w-0">
                <p className="svc-ink text-base font-bold" style={{ "--svc": serviceColor(s.service) } as React.CSSProperties}>{libelleDuService(s.service, t)}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  {quand && <span className="text-sm text-muted-foreground">{quand}</span>}
                  {s.roles.map((r) => <PastilleRole key={r} role={r} service={s.service} actif={false} />)}
                </div>
                {(s.time || s.location) && <p className="text-sm text-muted-foreground">{[s.time, s.location].filter(Boolean).join(" · ")}</p>}
              </div>
            </div>
            {equipe.length > 0 && <CarteEquipe equipe={equipe} monNom={monNom} titre="nav2.equipe" sousTitre={null} />}
            {!setlist && relireSetlists && <div className="-mt-3"><SetlistIllisible onRelire={relireSetlists} /></div>}
            {setlist ? (
              <Link href={`/setlists/${setlist.id}`} className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-4 text-sm font-semibold text-background">
                {t("nav2.ouvrirSetlist")}
              </Link>
            ) : (
              <Link href={versDate(pageDuPlanning(s.service), s.date)} className="inline-flex h-11 items-center justify-center rounded-full bg-secondary px-4 text-sm font-semibold">
                {t("nav2.voirPlanning")}
              </Link>
            )}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}

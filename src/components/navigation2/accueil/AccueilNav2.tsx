"use client"

// Lot AY, E1 (docs/spec-navigation-2.md, § 8 E1 ; planche modèle A) : l'Accueil de la semaine. Salutation, bandeau
// « À remplir », « Ton prochain service », « Ce dimanche » (l'équipe en feuille), « Bientôt dans l'église »,
// « Active les notifications », verset. En grand, deux colonnes. Le planning est lu en une fois
// (`useServicesAVenir`, `loadPlanningData`) : « Ton prochain service » n'apparaît qu'une fois tout lu (BUG-01).

import { useEffect, useState } from "react"
import Link from "next/link"
import { useTranslation } from "react-i18next"
import { Bell, ChevronRight } from "lucide-react"
import { useProfile } from "@/lib/firebase/users"
import { EchecLecture } from "@/components/layout/EchecLecture"
import { useServicesAVenir } from "@/components/moi/Apercus"
import { useARemplir } from "@/components/navigation2/useARemplir"
import { adresseBackOffice } from "@/components/navigation2/Profil"
import { useDisposition } from "@/hooks/useDisposition"
import { Tile } from "@/components/ui/tile"
import { CarteEquipe } from "@/components/setlists/CarteEquipe"
import { EnTeteFeuille } from "@/components/ui/en-tete-feuille"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"
import { StaleBanner } from "@/components/planning/StaleBanner"
import { datesServies } from "@/lib/planning/names"
import { libelleDuService } from "@/lib/planning/libelles"
import { libelleRole } from "@/components/mesServices/PastilleRole"
import { joursAvant, setlistDuService, type ServiceDuJour } from "@/lib/planning/accueil"
import { cleDuService } from "@/lib/planning/mesServices"
import { isFirstSundayOfMonth } from "@/lib/planning/utils"
import { getSetlistsFrom } from "@/lib/firebase/setlists"
import { listEvenements } from "@/lib/firebase/evenements"
import { isExpired, isInfo, isPast } from "@/lib/evenements/agenda"
import { canSeeEvenement, canSeeSetlist, estReunion } from "@/lib/access"
import { BACK_OFFICE } from "@/lib/backOffice"
import { PLANNING_COLORS, serviceColor } from "@/lib/serviceColors"
import { serviceButtonFill } from "@/lib/serviceButton"
import { TOUCHER_44 } from "@/lib/toucher44"
import { isIOS, isPushSupported, isStandalone, isSubscribed, permissionState, subscribeToPush } from "@/lib/push/client"
import { maintenant, isoLocal, heureLocale } from "@/lib/accueil/horloge"
import { langueSalle, lieuAffiche } from "@/lib/salles/salles"
import { HORAIRES, libelleSalle } from "@/lib/accueil/horaires"
import {
  creneauxDuDimanche, dimancheAffiche, enModeDimanche, lignesDuDimanche, momentDuDimanche, salutation, tempsDeGroupeDe, type LigneDimanche,
} from "@/lib/accueil/dimanche"
import { groupeDe, groupePlanning } from "@/lib/groupes/organigramme"
import { ModeDimanche } from "./ModeDimanche"
import { SetlistIllisible } from "./SetlistIllisible"
import { useRelue } from "./useRelue"
import type { FSSetlist } from "@/types/setList"
import type { Evenement } from "@/types/evenement"

const lireEvenements = () => listEvenements(false)
const locale = (lang: string) => (lang === "zh-CN" ? "zh-CN" : "fr-FR")
const jourDe = (iso: string) => new Date(`${iso}T12:00:00`)
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const CARTE = "carte-groupe rounded-2xl"
const PLUS_TARD = "gcc-nav2-notifs-plus-tard"
const QUATORZE_JOURS = 14 * 86_400_000

/** Squelette d'une carte pendant la lecture (BUG-01 : rien de partiel). */
function Chargement({ testId }: { testId?: string }) {
  return (
    <div data-testid={testId} aria-busy="true" className={`${CARTE} space-y-2.5 p-4`}>
      <span className="sr-only">…</span>
      <div className="h-4 w-2/5 rounded bg-secondary motion-safe:animate-pulse" />
      <div className="h-4 w-4/5 rounded bg-secondary motion-safe:animate-pulse" />
      <div className="h-4 w-3/5 rounded bg-secondary motion-safe:animate-pulse" />
    </div>
  )
}

function Point({ couleur, className = "" }: { couleur: string; className?: string }) {
  return <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${className}`} style={{ background: couleur }} />
}

function TitreSection({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</h2>
}

/** « À remplir » : un responsable, les plannings qu'il peut modifier qui attendent des noms (quatre dimanches). */
function BandeauARemplir() {
  const { t } = useTranslation()
  const liste = useARemplir()
  if (!liste?.length) return null
  return (
    <Link
      href={adresseBackOffice("/back-office")}
      data-testid="bandeau-a-remplir"
      className={`${CARTE} flex items-center gap-3 px-4 py-3 transition-transform duration-150 active:scale-[.99]`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-red-700 dark:text-red-400">
          {t("nav2.aRemplir.titre")} · {t("nav2.aRemplir.texte", { count: liste.length })}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {liste.map((p) => t("nav2.aRemplir.detail", { libelle: libelleDuService(p.libelle, t), count: p.dimanches })).join(" · ")}
        </span>
      </span>
      <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white tabular-nums">{liste.length}</span>
      <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground/70" />
    </Link>
  )
}

/** « Ton prochain service » : le prochain jour où je sers, tous mes rôles ; « Setlist du … », « Mes dates ». */
function ProchainService({ prochain, aujourdhui, setlist, relireSetlist }: {
  prochain: ServiceDuJour[]; aujourdhui: string; setlist: FSSetlist | null
  /** Les setlists n'ont pas pu être lues : à dire, plutôt que de laisser croire qu'il n'y en a pas. */
  relireSetlist?: () => void
}) {
  const { t, i18n } = useTranslation()
  const date = prochain[0].date
  const jour = jourDe(date)
  const n = joursAvant(date, aujourdhui)
  const quand = n === 0 ? t("planning.accueil.aujourdhui") : n === 1 ? t("planning.accueil.demain") : t("planning.accueil.dansJours", { count: n })
  const courte = new Intl.DateTimeFormat(locale(i18n.language), { day: "numeric", month: "short" }).format(jour)
  return (
    <article data-testid="prochain-service" className={`${CARTE} p-4`}>
      <Link href={`/mes-services/${date}`} className="flex items-center gap-3.5">
        <Tile color={serviceColor(prochain[0].service)} big={jour.getDate()} small={new Intl.DateTimeFormat(locale(i18n.language), { month: "short" }).format(jour)} size="xl" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-muted-foreground">{t("nav2.prochainService")} · {quand}</span>
          {prochain.map((s) => (
            <span key={cleDuService(s)} data-testid="prochain-ligne" className="flex items-center gap-2 text-base font-bold leading-snug">
              <Point couleur={serviceColor(s.service)} />
              <span className="min-w-0 truncate">{s.roles.map((r) => libelleRole(r, i18n.language, t)).join(", ")} · <span className="svc-ink" style={{ "--svc": serviceColor(s.service) } as React.CSSProperties}>{libelleDuService(s.service, t)}</span></span>
            </span>
          ))}
        </span>
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground/70" />
      </Link>
      <div className="mt-3.5 flex flex-wrap gap-2">
        {setlist && (
          <Link href={`/setlists/${setlist.id}`} className="inline-flex h-11 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-transform duration-150 active:scale-[.97]">
            {t("nav2.setlistDu", { date: courte })}
          </Link>
        )}
        <Link href="/mes-services" className="inline-flex h-11 items-center rounded-full bg-secondary px-4 text-sm font-semibold text-foreground transition-transform duration-150 active:scale-[.97]">
          {t("nav2.mesDates")}
        </Link>
      </div>
      {!setlist && relireSetlist && <SetlistIllisible onRelire={relireSetlist} />}
    </article>
  )
}

function CarteSimple({ testId, titre, texte, action, relire }: { testId: string; titre: string; texte: string; action?: { href: string; label: string }; relire?: () => void }) {
  const { t } = useTranslation()
  return (
    <article data-testid={testId} className={`${CARTE} p-4`}>
      <p className="text-base font-bold">{titre}</p>
      <p className="mt-0.5 text-sm text-muted-foreground">{texte}</p>
      {action && (
        <Link href={action.href} className="mt-3 inline-flex h-11 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background">
          {action.label}
        </Link>
      )}
      {relire && (
        <button type="button" onClick={relire} className="mt-3 inline-flex h-11 items-center rounded-full bg-secondary px-4 text-sm font-semibold">
          {t("common.retry")}
        </button>
      )}
    </article>
  )
}

/** « Ce dimanche » : une ligne par planning, mon rôle à droite ; toucher une ligne ouvre l'équipe. */
function CeDimanche({ date, lignes, onOuvrir, titre: titreDonne }: { date: string; lignes: LigneDimanche[]; onOuvrir: (l: LigneDimanche) => void; titre?: string }) {
  const { t, i18n } = useTranslation()
  const titre = titreDonne ?? t("planning.thisSunday", { date: new Intl.DateTimeFormat(locale(i18n.language), { day: "numeric", month: "short" }).format(jourDe(date)) })
  return (
    <section aria-labelledby="nav2-ce-dimanche">
      <TitreSection id="nav2-ce-dimanche">{titre}</TitreSection>
      <ul className={`${CARTE} overflow-hidden`}>
        {lignes.map((l) => (
          <li key={l.cle} className="border-t border-border/70 first:border-t-0">
            <button
              type="button"
              data-testid="ligne-dimanche"
              data-cle={l.cle}
              onClick={() => onOuvrir(l)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-foreground/[.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">{HORAIRES[l.horaire].debut}</span>
              <Point couleur={l.couleur} />
              <span className="min-w-0 flex-1 truncate text-base font-semibold">
                {t(`planning.tabs.${l.cle}`)}
                {l.cle === "culte" && isFirstSundayOfMonth(date) && (
                  <span className="ml-2 inline-block rounded border border-red-200 bg-red-50 px-1.5 py-0.5 align-middle text-xs font-bold text-red-700 dark:border-red-400/30 dark:bg-red-950/40 dark:text-red-400">{t("planning.sainteCene")}</span>
                )}
              </span>
              {l.mesRoles.length > 0 && (
                <span
                  data-testid="mon-role"
                  className="svc-ink max-w-[45%] shrink-0 truncate rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{ background: `color-mix(in srgb, ${l.couleur} 13%, transparent)`, "--svc": l.couleur } as React.CSSProperties}
                >
                  {l.mesRoles.map((r) => libelleRole(r, i18n.language, t)).join(", ")}
                </span>
              )}
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground/70" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** La feuille d'une ligne : heures, salle, l'équipe ; la Table garde l'inscription au petit déj ; « Voir dans le
 *  planning ». */
function FeuilleLigne({ ligne, monNom, petitDejLibre, relirePetitDej, onFermer }: {
  ligne: LigneDimanche | null; monNom: string; petitDejLibre: boolean; onFermer: () => void
  /** Les inscriptions n'ont pas pu être lues : ni « Libre » ni nom, c'est dit. */
  relirePetitDej?: () => void
}) {
  const { t, i18n } = useTranslation()
  const disposition = useDisposition()
  const aDroite = disposition === "grand"
  const h = ligne ? HORAIRES[ligne.horaire] : null
  const equipes = ligne?.equipes.filter((e) => e.roles.length) ?? []
  return (
    <Drawer open={ligne !== null} onOpenChange={(o) => !o && onFermer()} direction={aDroite ? "right" : "bottom"}>
      <DrawerContent
        aria-describedby={undefined}
        data-testid="feuille-ligne"
        className={aDroite
          ? "left-auto top-0 bottom-0 mt-0 h-full w-[420px] rounded-none rounded-l-2xl border-y-0 border-r-0 [&>div:first-child]:hidden"
          : "max-h-[90dvh]"}
      >
        {ligne && h && (
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-5 pb-[max(1.25rem,var(--sab,0px))] pt-3">
            <EnTeteFeuille Titre={DrawerTitle} titre={t(`planning.tabs.${ligne.cle}`)} onFermer={onFermer} labelFermer={t("harmonie.fermer")} />
            <p className="-mt-2 text-sm text-muted-foreground">
              {h.debut} – {h.fin} · {libelleSalle(h.salle, t, langueSalle(i18n.language))}
            </p>
            {equipes.length ? equipes.map((e) => (
              <CarteEquipe key={e.titre} equipe={e.roles} monNom={monNom} titre={ligne.equipes.length > 1 ? e.titre : "nav2.equipe"} sousTitre={null} />
            )) : !(ligne.cle === "table" && petitDejLibre) && <p className="text-sm text-muted-foreground">{t("planning.dataPending")}</p>}
            {ligne.cle === "table" && petitDejLibre && (
              <div className={`${CARTE} flex items-center gap-3 px-5 py-3 text-sm`}>
                <b>{t("planning.tabs.petitDej")}</b>
                <span className="font-semibold text-amber-700 dark:text-amber-400">{t("planning.accueil.libre")}</span>
                <Link
                  href={ligne.href}
                  className={`ml-auto inline-flex h-8 items-center rounded-full px-3.5 ${TOUCHER_44} font-semibold text-white`}
                  style={{ background: serviceButtonFill(PLANNING_COLORS.table) }}
                >
                  {t("planning.accueil.inscrire")}
                </Link>
              </div>
            )}
            {ligne.cle === "table" && relirePetitDej && (
              <div className={`${CARTE} px-5 py-2 text-sm`}>
                <b>{t("planning.tabs.petitDej")}</b>
                <EchecLecture reessayer={relirePetitDej} />
              </div>
            )}
            <Link href={ligne.href} className="inline-flex h-11 items-center justify-center rounded-full bg-secondary px-4 text-sm font-semibold">
              {t("nav2.voirPlanning")}
            </Link>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}

/** « Bientôt dans l'église » : le prochain évènement que je peux voir, sans les réunions. */
function Bientot({ evenement }: { evenement: Evenement }) {
  const { t, i18n } = useTranslation()
  const jour = jourDe(evenement.date)
  const quand = [
    new Intl.DateTimeFormat(locale(i18n.language), { weekday: "short" }).format(jour),
    [evenement.heure, evenement.heureFin].filter(Boolean).join(" – "),
  ].filter(Boolean).join(" ")
  return (
    <section aria-labelledby="nav2-bientot">
      <TitreSection id="nav2-bientot">{t("nav2.bientot")}</TitreSection>
      <Link href={`/evenements/${evenement.id}`} data-testid="bientot" className={`${CARTE} flex items-center gap-3 p-4`}>
        <Tile color={PLANNING_COLORS.scene} big={jour.getDate()} small={new Intl.DateTimeFormat(locale(i18n.language), { month: "short" }).format(jour)} size="lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-bold">{evenement.titre}</span>
          <span className="block truncate text-sm text-muted-foreground">{[majuscule(quand), lieuAffiche(evenement, langueSalle(i18n.language))].filter(Boolean).join(" · ")}</span>
        </span>
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground/70" />
      </Link>
    </section>
  )
}

/** « Active les notifications » : tant qu'elles sont coupées et possibles (sur iPhone, seulement l'app installée) ;
 *  « Plus tard » la cache 14 jours sur l'appareil. */
function CarteNotifications({ uid }: { uid: string }) {
  const { t } = useTranslation()
  const [montrer, setMontrer] = useState(false)
  const [echec, setEchec] = useState(false)
  useEffect(() => {
    if (!isPushSupported() || (isIOS() && !isStandalone()) || permissionState() === "denied") return
    if (Date.now() - Number(localStorage.getItem(PLUS_TARD) ?? 0) < QUATORZE_JOURS) return
    let vivant = true
    isSubscribed(uid).then((abonne) => { if (vivant) setMontrer(!abonne) }, () => {})
    return () => { vivant = false }
  }, [uid])
  if (!montrer) return null
  return (
    <article data-testid="carte-notifications" className={`${CARTE} p-4`}>
      <p className="flex items-center gap-2 text-base font-bold"><Bell aria-hidden className="h-4 w-4" />{t("nav2.notif.titre")}</p>
      <p className="mt-0.5 text-sm text-muted-foreground">{echec ? t("nav2.notif.echec") : t("nav2.notif.texte")}</p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => subscribeToPush(uid).then(() => setMontrer(false), () => setEchec(true))}
          className="inline-flex h-11 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background"
        >
          {t("nav2.notif.activer")}
        </button>
        <button
          type="button"
          onClick={() => { localStorage.setItem(PLUS_TARD, String(Date.now())); setMontrer(false) }}
          className="inline-flex h-11 items-center rounded-full bg-secondary px-4 text-sm font-semibold"
        >
          {t("nav2.notif.plusTard")}
        </button>
      </div>
    </article>
  )
}

/** L'Accueil suit l'heure (D1) : un nouveau rendu chaque minute et au retour de l'app au premier plan, pour la
 *  salutation, l'entrée et la sortie du mode dimanche, « Maintenant » et sa barre. */
function useMinuteQuiPasse(): void {
  const [, setTic] = useState(0)
  useEffect(() => {
    const tic = () => setTic((n) => n + 1)
    const id = setInterval(tic, 60_000)
    const auRetour = () => { if (document.visibilityState === "visible") tic() }
    document.addEventListener("visibilitychange", auRetour)
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", auRetour) }
  }, [])
}

/** Le titre de l'Accueil : « Bonjour Maud » (ou Bonsoir, Bon dimanche), et la date du jour dessous ; l'onglet garde le
 *  nom « Accueil ». */
export function useSalutation(): { titre: string; date: string } {
  const { t, i18n } = useTranslation()
  const { profile } = useProfile()
  useMinuteQuiPasse()
  const d = maintenant()
  const salut = salutation(d)
  const prenom = profile?.firstName?.trim() ?? ""
  return {
    titre: prenom ? t(`nav2.salut.${salut}`, { prenom }) : t(`nav2.salutSeul.${salut}`),
    date: majuscule(new Intl.DateTimeFormat(locale(i18n.language), { weekday: "long", day: "numeric", month: "long" }).format(d)),
  }
}

export function AccueilNav2() {
  const { t } = useTranslation()
  const { user, profile, echec: echecProfil, relire: relireProfil } = useProfile()
  const disposition = useDisposition()
  const { aVenir, tous, aujourdhui, chargement, erreur, data, petitDejLu, petitDejIllisible, relire } = useServicesAVenir()

  useMinuteQuiPasse()
  const maintenantLu = maintenant()
  const dimanche = dimancheAffiche(maintenantLu)

  // Le Sheet n'a pas répondu : le bandeau des données périmées, comme `/planning`.
  const stale = !!data?.perime

  // Le prochain jour où je sers : tous ses services ensemble, jamais un puis trois (BUG-01).
  const prochain = aVenir.length ? aVenir.filter((s) => s.date === aVenir[0].date) : []
  const lignes = data ? lignesDuDimanche(data, dimanche, tous, groupePlanning(null, profile)) : null

  // Le mode dimanche (D1) : de 8:00 à 17:00 ; « Ce dimanche » est alors aujourd'hui.
  const modeDimanche = enModeDimanche(maintenantLu)

  // La setlist du prochain service, si je peux l'ouvrir (règle de `/planning`) ; le dimanche, dès aujourd'hui (le culte).
  const depuis = modeDimanche ? aujourdhui : prochain.length ? prochain.map((s) => s.setlistDate ?? s.date).sort()[0] : null
  const uid = user?.uid
  const setlistsLues = useRelue(
    uid && depuis ? `${uid}|${depuis}` : null,
    () => getSetlistsFrom(depuis!, 30, { strict: true }).then((l) => l.filter((s) => !s.isPrivate && !s.isDraft)),
    60_000,
  )
  const setlists = setlistsLues.valeur ?? []
  const relireSetlist = setlistsLues.echec ? setlistsLues.relire : undefined
  const dates = data ? datesServies(data, profile?.planningName ?? "") : undefined
  const setlist = user && prochain.length
    ? prochain.map((s) => setlistDuService(setlists.filter((x) => canSeeSetlist(user, profile, x, dates)), s)).find(Boolean) ?? null
    : null

  const lisibles = user ? setlists.filter((x) => canSeeSetlist(user, profile, x, dates)) : []
  const setlistDuCulte = modeDimanche ? setlistDuService(lisibles, { date: aujourdhui, service: "Culte Franco", roles: [] }) ?? null : null

  // Toute la collection : relue moins souvent que les setlists.
  const evenementsLus = useRelue(BACK_OFFICE && uid ? uid : null, lireEvenements, 10 * 60_000)
  const evenements = evenementsLus.valeur
  const prochainEvenement =
    evenements?.find((e) => canSeeEvenement(user, profile, e) && !estReunion(e) && !isInfo(e) && !isPast(e, aujourdhui) && !isExpired(e, aujourdhui)) ?? null

  const [ouverte, setOuverte] = useState<LigneDimanche | null>(null)

  const blocService = chargement ? (
    <Chargement testId="prochain-chargement" />
  ) : erreur || (echecProfil && !profile) ? ( // profil non lu : « Relie ton compte » serait faux
    <CarteSimple testId="prochain-erreur" titre={t("nav2.prochainService")} texte={t("nav2.illisible")} relire={() => { relire(); relireProfil() }} />
  ) : prochain.length ? (
    <ProchainService prochain={prochain} aujourdhui={aujourdhui} setlist={setlist} relireSetlist={relireSetlist} />
  ) : !profile?.planningName?.trim() ? (
    <CarteSimple testId="carte-relier" titre={t("nav2.relier.titre")} texte={t("nav2.relier.texte")} action={{ href: "/profil", label: t("nav2.relier.action") }} />
  ) : (
    <CarteSimple testId="carte-aucun-service" titre={t("nav2.aucunService.titre")} texte={t("nav2.aucunService.texte")} />
  )

  const blocDimanche = lignes ? (
    <CeDimanche date={dimanche} lignes={lignes} onOuvrir={setOuverte} />
  ) : erreur ? null : (
    <Chargement />
  )

  // Le mode dimanche remplace « Ton prochain service » et « Ce dimanche » (§ 5.3).
  const blocModeDimanche = modeDimanche && lignes && (() => {
    const variante = lignes.some((l) => l.cle === "interfranco") ? "interfranco" : lignes.some((l) => l.cle === "intergroupe") ? "intergroupe" : "ordinaire"
    const groupe = tempsDeGroupeDe(dimanche, variante, profile ? groupeDe(profile) : null, tous)
    const { maintenant: enCours, ensuite } = momentDuDimanche(creneauxDuDimanche(lignes, groupe), heureLocale(maintenantLu))
    return (
      <ModeDimanche
        maintenant={enCours}
        ensuite={ensuite}
        heure={heureLocale(maintenantLu)}
        setlistDuCulte={setlistDuCulte}
        relireSetlist={relireSetlist}
        onEquipe={setOuverte}
        toutLeDimanche={<CeDimanche date={dimanche} lignes={lignes} onOuvrir={setOuverte} titre={t("nav2.dimanche.toutLeDimanche")} />}
      />
    )
  })()

  const verset = (
    <blockquote className="px-1">
      <p className="mb-2 text-base text-foreground/70">{t("planning.verse.text")}</p>
      <footer className="text-right text-sm font-semibold text-foreground/70">{t("planning.verse.ref")}</footer>
    </blockquote>
  )
  const aCote = (
    <>
      {prochainEvenement ? <Bientot evenement={prochainEvenement} />
        : evenementsLus.echec && <CarteSimple testId="bientot-erreur" titre={t("nav2.bientot")} texte={t("nav2.illisible")} relire={evenementsLus.relire} />}
      {user && <CarteNotifications uid={user.uid} />}
    </>
  )

  return (
    <div className="space-y-5">
      <StaleBanner show={stale} />
      {disposition === "grand" ? (
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start gap-6">
          <div className="space-y-5">
            <BandeauARemplir />
            {blocModeDimanche || <>{blocService}{blocDimanche}</>}
          </div>
          <div className="space-y-5">
            {aCote}
            {verset}
          </div>
        </div>
      ) : (
        <>
          <BandeauARemplir />
          {blocModeDimanche || <>{blocService}{blocDimanche}</>}
          {aCote}
          {verset}
        </>
      )}
      <FeuilleLigne
        ligne={ouverte}
        monNom={profile?.planningName ?? ""}
        petitDejLibre={petitDejLu && !!data && !data.petitDej.find((r) => r[0] === dimanche)?.[1]?.trim() && dimanche >= isoLocal(maintenantLu)}
        relirePetitDej={petitDejIllisible ? relire : undefined}
        onFermer={() => setOuverte(null)}
      />
    </div>
  )
}

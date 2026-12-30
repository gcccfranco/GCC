"use client"

// Fiche de gestion d'un évènement au Back-Office, pour qui le gère (organisateur, coordination) (agencement v18, B3, piste A ; planche
// `v18-bo-evenements-a`). En grand, dans le volet de droite : vignette (si image), badges, titre en h2,
// « Modifier », « ⋯ » (Voir comme un membre, Dupliquer, Supprimer) ; le bandeau
// d'infos (date, heure, lieu, public, contact) ; « Inscrits » (jauge, liste, Exporter) à gauche,
// « Tâches » et « Période d'inscription » (réglage, QR code) à droite — l'un sous l'autre quand le volet
// est étroit. En un volet, la fiche est une page : son en-tête commun porte le seul retour,
// « ‹ Évènements » (R8). La suppression passe par la fenêtre du site (R9), dans `EvenementClient`.
// Aucune donnée nouvelle : « Exporter » écrit un CSV de la liste déjà lue.

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { messageErreur } from "@/lib/refus"
import { libelleService } from "@/components/admin/libelles"
import { useTranslation } from "react-i18next"
import type { User } from "firebase/auth"
import { CalendarDays, Clock, Copy, Download, Eye, Info, MapPin, Pencil, Trash2, Users } from "lucide-react"
import { EnTetePage } from "@/components/layout/EnTetePage"
import { MenuActions } from "@/components/layout/MenuActions"
import { ChoixInscriptions, useRaisonInscription } from "@/components/evenements/ChoixInscriptions"
import { PastilleEtat } from "@/components/evenements/PastilleEtat"
import { QrCodeLink } from "@/components/evenements/QrCode"
import { LectureImpossible } from "@/components/evenements/LectureImpossible"
import { Button } from "@/components/ui/button"
import { useDeuxVolets } from "@/hooks/useDeuxVolets"
import { equipeDuPour } from "@/lib/access"
import { cleNomEquipe } from "@/lib/equipes/table"
import { isInfo, modeInscriptions, nowIsoParis, refusInscription } from "@/lib/evenements/agenda"
import { listInscriptions, listInvites, updateEvenement } from "@/lib/firebase/evenements"
import { fdFullL } from "@/lib/planning/utils"
import { cn } from "@/lib/utils"
import { TOUCHER_44 } from "@/lib/toucher44"
import { langueSalle, lieuAffiche } from "@/lib/salles/salles"
import type { Evenement, Inscription, Invite } from "@/types/evenement"
import type { UserProfile } from "@/types/user"
import { TypePour } from "@/app/evenements/EvenementCard"
import { ListeInscrits, useRetraitGestion } from "@/app/evenements/[id]/Inscriptions"
import { TachesEvenement } from "@/app/evenements/[id]/TachesEvenement"
import styles from "./gestion.module.css"

const BASE = "/back-office/evenements"
const carte = "carte-groupe rounded-2xl p-4"

/** Une cellule CSV : entre guillemets si besoin (`;`, guillemet, retour à la ligne). Un texte qui
 *  commence comme une formule (`=`, `+`, `-`, `@`, tabulation, retour chariot) prend une apostrophe :
 *  le nom d'un inscrit sans compte est libre, Excel ou Sheets l'évalueraient (injection CSV). */
const cellule = (v: string | number) => {
  const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v)
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function FicheGestion({ e, user, profile, onSupprimer, erreur, onChange }: {
  e: Evenement
  user: User | null
  profile: UserProfile | null
  onSupprimer: () => void
  /** Le message d'une suppression refusée. */
  erreur: ReactNode
  onChange: (champs: Partial<Evenement>) => void
}) {
  const { t, i18n } = useTranslation()
  const router = useRouter()
  const deuxVolets = useDeuxVolets()
  const avecInscriptions = !isInfo(e)

  const menu = (
    <MenuActions actions={[
      { label: t("backOffice.gestion.voirCommeMembre"), icone: Eye, onSelect: () => router.push(`/evenements/${e.id}`) },
      { label: t("evenements.dupliquer"), icone: Copy, onSelect: () => router.push(`${BASE}/nouveau?from=${e.id}`) },
      { label: t("evenements.supprimer"), icone: Trash2, destructif: true, onSelect: onSupprimer },
    ]} />
  )
  const modifier = (
    <Button asChild variant="outline" size="sm" className={`rounded-full ${TOUCHER_44}`}>
      <Link href={`${BASE}/${e.id}/modifier`}><Pencil aria-hidden /> {t("evenements.modifier")}</Link>
    </Button>
  )
  const publicLabel = e.pour === "eglise"
    ? t("evenements.pourEglise")
    : equipeDuPour(e.pour) ? t(cleNomEquipe(equipeDuPour(e.pour)!))
    : libelleService(t, i18n.language === "zh-CN", e.pour)
  const infos: [typeof CalendarDays, string][] = [
    ...(isInfo(e) ? [] : [[CalendarDays, e.dateFin
      ? t("evenements.du", { from: fdFullL(e.date, i18n.language), to: fdFullL(e.dateFin, i18n.language) })
      : fdFullL(e.date, i18n.language)] as [typeof CalendarDays, string]]),
    ...(e.heure ? [[Clock, `${e.heure}${e.heureFin ? ` – ${e.heureFin}` : ""}`] as [typeof CalendarDays, string]] : []),
    ...(lieuAffiche(e) ? [[MapPin, lieuAffiche(e, langueSalle(i18n.language))] as [typeof CalendarDays, string]] : []),
    [Users, publicLabel],
    [Info, t("backOffice.gestion.contact", { nom: e.contact || e.organisateurNom })],
  ]

  return (
    <article data-testid="fiche-gestion" className={cn(styles.cadre, "space-y-4", !deuxVolets && "[&>*:not(header)]:mx-[var(--marge-page)]")}>
      {deuxVolets ? (
        <header className={styles.entete}>
          <div className={styles.titre}>
            {e.images[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={e.images[0]} alt="" className="h-[60px] w-24 shrink-0 rounded-xl object-cover" />
            )}
            <h2 className="min-w-0 text-xl font-bold leading-[27px] tracking-tight text-foreground text-balance">{e.titre}</h2>
          </div>
          <div className={styles.types}><TypePour e={e} /></div>
          <div className={styles.actions}>{modifier}{menu}</div>
        </header>
      ) : (
        <>
          <EnTetePage
            retour={{ href: BASE, label: t("backOffice.parties.evenements") }}
            titre={e.titre}
            sousTitre={<span className="inline-flex flex-wrap gap-1"><TypePour e={e} /></span>}
          />
          <div className="flex items-center gap-2">{modifier}{menu}</div>
        </>
      )}
      {erreur}

      <section data-testid="infos-gestion" className={cn(carte, "space-y-3")}>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-foreground">
          {infos.map(([Icone, texte]) => (
            <li key={texte} className="flex items-center gap-2">
              <Icone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="first-letter:uppercase">{texte}</span>
            </li>
          ))}
        </ul>
        {e.description && <p className="border-t border-border pt-3 text-sm whitespace-pre-wrap break-words text-muted-foreground">{e.description}</p>}
      </section>

      <div className={cn(styles.colonnes, !avecInscriptions && styles.sansInscrits)}>
        {avecInscriptions && <div data-zone="inscrits"><CarteInscrits e={e} onChange={onChange} /></div>}
        <div data-zone="taches">{e.date ? <TachesEvenement evenement={e} user={user} profile={profile} /> : null}</div>
        <div data-zone="periode">
          {avecInscriptions && <CartePeriode e={e} onChange={onChange} />}
          {!avecInscriptions && <div className={carte}><QrCodeLink path={`/evenements/${e.id}`} label={e.titre} avecInscriptions={false} copier /></div>}
        </div>
      </div>
    </article>
  )
}

/** « Inscrits » : la jauge (n sur N places, inscrits et invités), la liste (lot BA : les invités nommés sous leur
 *  membre), « Retirer » une inscription ou un invité, « Exporter » (une ligne par personne, « Invité par »). */
function CarteInscrits({ e, onChange }: { e: Evenement; onChange: (champs: Partial<Evenement>) => void }) {
  const { t } = useTranslation()
  const retrait = useRetraitGestion(e)
  const [liste, setListe] = useState<Inscription[] | null>(null)
  const [listeIllisible, setListeIllisible] = useState(false)
  const [essai, setEssai] = useState(0)
  // Lot BA : null tant que les noms ne sont pas lus, « erreur » si la lecture échoue ; dans les deux cas, la liste
  // montre le nombre seul et l'export attend (jamais « sans nom » faute de lecture, relecture de fin de lot).
  const [invitesNommes, setInvitesNommes] = useState<Map<string, Invite[]> | null | "erreur">(null)
  const [busy, setBusy] = useState(false)
  const [erreur, setErreur] = useState("")
  const externe = refusInscription({ ...e, placesMax: null }, 0, nowIsoParis()) === "externe"

  useEffect(() => {
    listInscriptions(e.id).then((l) => { setListe(l); setListeIllisible(false) }).catch(() => setListeIllisible(true))
    listInvites(e.id).then(setInvitesNommes).catch(() => setInvitesNommes("erreur"))
  }, [e.id, e.inscrits, essai])

  const invites = (liste ?? []).reduce((n, i) => n + i.invites, 0)
  const nommes = invitesNommes instanceof Map ? invitesNommes : null

  function exporter() {
    // `createdAt` et `le` sont en UTC : la date de Paris (une inscription à 00:30 est du jour même).
    const jour = (iso: string) => (iso ? nowIsoParis(new Date(iso)).slice(0, 10) : "")
    const lignes: (string | number)[][] = [[t("backOffice.gestion.csv.nom"), t("backOffice.gestion.csv.invitePar"), t("backOffice.gestion.csv.le")]]
    for (const i of liste ?? []) {
      lignes.push([i.nom, i.uid ? "" : t("evenements.sansCompteTag"), jour(i.createdAt)])
      const siens = nommes?.get(i.id) ?? []
      for (const g of siens) lignes.push([g.nom, i.nom, jour(g.le)])
      for (let k = siens.length; k < i.invites; k++) lignes.push([t("evenements.invitesSansNom", { count: 1 }), i.nom, jour(i.createdAt)])
    }
    // BOM : Excel lit l'UTF-8 (accents, chinois).
    const blob = new Blob(["\ufeff" + lignes.map((l) => l.map(cellule).join(";")).join("\n")], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `${t("evenements.inscrits")} - ${e.titre}.csv`.replace(/[\\/:*?"<>|]/g, "-")
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function retirer(action: () => Promise<number | null>, apres: () => void) {
    setBusy(true); setErreur("")
    try {
      const n = await action()
      if (n === null) return
      apres()
      onChange({ inscrits: n })
    } catch (err) {
      setErreur(messageErreur(t, err, t("evenements.inscriptionError")))
    } finally { setBusy(false) }
  }

  return (
    <section aria-labelledby={`inscrits-${e.id}`} className={cn(carte, "space-y-3")}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={`inscrits-${e.id}`} className="text-base font-semibold text-foreground">{t("evenements.inscrits")}</h3>
        {!externe && liste && liste.length > 0 && (nommes || invites === 0) && (
          <Button size="sm" variant="outline" className="rounded-full" onClick={exporter}><Download aria-hidden /> {t("backOffice.gestion.exporter")}</Button>
        )}
      </div>
      {erreur && <p role="alert" className="text-sm text-destructive">{erreur}</p>}
      {!externe && listeIllisible && <LectureImpossible texte={t("evenements.inscritsIllisibles")} reessayer={() => setEssai((n) => n + 1)} />}
      {!externe && invitesNommes === "erreur" && invites > 0 && <p role="alert" className="text-sm text-destructive">{t("evenements.invitesIllisibles")}</p>}
      {externe ? (
        <a href={e.lienExterne} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-foreground underline underline-offset-4">{e.lienExterne}</a>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-3xl font-bold tabular-nums text-foreground">{e.inscrits}</span>
            <span className="text-sm text-muted-foreground">
              {[
                e.placesMax ? t("backOffice.gestion.surPlaces", { count: e.placesMax }) : "",
                liste ? [t("backOffice.gestion.personnes", { count: liste.length }), invites > 0 ? t("evenements.invites", { count: invites }) : ""].filter(Boolean).join(", ") : "",
              ].filter(Boolean).join(" · ")}
            </span>
          </p>
          {liste && liste.length > 0 && (
            <ListeInscrits liste={liste} invites={nommes ?? undefined} pour={e.pour} busy={busy}
              onRetirer={(i) => retirer(() => retrait.inscription(i), () => setListe((l) => (l ?? []).filter((x) => x.id !== i.id)))}
              onRetirerInvite={(i, inviteId, nom) => retirer(() => retrait.invite(i, inviteId, nom), () => {
                setListe((l) => (l ?? []).map((x) => (x.id === i.id ? { ...x, invites: Math.max(0, x.invites - 1) } : x)))
                setInvitesNommes((m) => (m instanceof Map ? new Map(m).set(i.id, (m.get(i.id) ?? []).filter((g) => g.id !== inviteId)) : m))
              })} />
          )}
        </>
      )}
    </section>
  )
}

/** « Période d'inscription » : l'état (Ouvertes · Bientôt · Fermées) et sa raison, le réglage, le QR code. */
function CartePeriode({ e, onChange }: { e: Evenement; onChange: (champs: Partial<Evenement>) => void }) {
  const { t } = useTranslation()
  const raison = useRaisonInscription()
  const [busy, setBusy] = useState(false)
  const [erreur, setErreur] = useState("")
  const refus = refusInscription({ ...e, placesMax: null }, 0, nowIsoParis())
  const externe = refus === "externe"
  const etat = externe ? "externe" : refus === null ? "ouvertes" : refus === "pasEncore" ? "bientot" : "fermees"

  return (
    <section aria-labelledby={`periode-${e.id}`} className={cn(carte, "space-y-3")}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={`periode-${e.id}`} className="text-base font-semibold text-foreground">{t("backOffice.gestion.periode")}</h3>
        <PastilleEtat etat={etat} testId="etat-inscriptions">{t(`evenements.${etat}`)}</PastilleEtat>
      </div>
      {erreur && <p role="alert" className="text-sm text-destructive">{erreur}</p>}
      {!externe && (
        <ChoixInscriptions label={t("evenements.reglageInscriptions")} mode={modeInscriptions(e)} disabled={busy}
          onChange={async (m) => {
            setBusy(true); setErreur("")
            try { await updateEvenement(e.id, { inscriptions: m }); onChange({ inscriptions: m }) }
            catch (err) { setErreur(messageErreur(t, err, t("evenements.inscriptionError"))) }
            finally { setBusy(false) }
          }} />
      )}
      {refus && refus !== "complet" && <p className="text-sm text-muted-foreground">{raison(e, refus)}</p>}
      <QrCodeLink path={`/evenements/${e.id}`} label={e.titre} avecInscriptions copier />
    </section>
  )
}

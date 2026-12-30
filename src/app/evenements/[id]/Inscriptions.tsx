"use client"

// Inscriptions sur la fiche (lot 6, look du lot 6 bis) : bouton plein
// « S'inscrire », puis invités (et nom sans compte) et « Confirmer » ; badge
// « Inscrit » et désinscription ; compteur « N déjà inscrits » et places.
// Tout membre connecté voit qui est inscrit (17/09/2026) ; sans compte, le
// nombre seulement. L'organisateur s'inscrit comme tout le monde. Pour
// l'organisateur et la coordination, le panneau (compteur, ouverture /
// fermeture, liste des inscrits et retrait d'une place) vit dans la carte de
// gestion, au-dessus de la fiche.

import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { messageErreur } from "@/lib/refus"
import { useTranslation } from "react-i18next"
import { useConfirmer } from "@/components/layout/Confirmer"
import { Check, Plus, X } from "lucide-react"
import type { User } from "firebase/auth"
import { canSeeInscrits } from "@/lib/access"
import { getInscription, getInvites, listInscriptions, listInvites, updateEvenement } from "@/lib/firebase/evenements"
import { desinscrire, inscrire } from "@/lib/evenements/inscription"
import { categoryColor } from "@/lib/serviceColors"
import { serviceButtonFill } from "@/lib/serviceButton"
import { NOM_INVITE_MAX, NOM_INVITE_MIN, SANS_NOM, aCommence, invitesParMembre, modeInscriptions, nowIsoParis, placesRestantes, refusInscription } from "@/lib/evenements/agenda"
import { PLANNING_COLORS } from "@/lib/serviceColors"
import type { Evenement, Inscription, Invite, ModeInscriptions } from "@/types/evenement"
import { LectureImpossible } from "@/components/evenements/LectureImpossible"
import { Button, buttonVariants } from "@/components/ui/button"
import { ChampSelect } from "@/components/ui/champ-select"
import { Input } from "@/components/ui/input"
import { ChoixInscriptions, useRaisonInscription } from "@/components/evenements/ChoixInscriptions"
import { compter } from "@/lib/usage"
import { styleTexteService } from "@/lib/couleurSombre"
import { TOUCHER_44 } from "@/lib/toucher44"

const COLOR = PLANNING_COLORS.scene
const INVITES = [0, 1, 2, 3, 4, 5]

/** 5C1 : un bouton plein est en encre ; sur l'évènement d'une section il en prend la couleur. */
const pleinDe = (pour: string): React.CSSProperties | undefined =>
  pour === "eglise" ? undefined : { backgroundColor: serviceButtonFill(categoryColor(pour)), color: "#ffffff" }

/** Combien de personnes dans la liste, invités compris : le même nombre que « 3 inscrits » (`evenement.inscrits`). */
const personnes = (liste: Inscription[]) => liste.reduce((n, i) => n + 1 + i.invites, 0)

/** Qui est inscrit : nom, invités, « sans compte » ; « Retirer » pour qui gère. Lot BA : avec `invites` (qui gère,
 *  `canSeeNomsInvites`), les invités nommés d'un membre sont sous lui, dans l'accolade, chacun avec « invité par »
 *  et son « Retirer » ; sans (pour un autre membre, ou tant que les noms ne sont pas lus), le nombre seul
 *  (« 2 invités »), comme avant : jamais « sans nom » faute de lecture. */
export function ListeInscrits({ liste, invites, pour, busy, onRetirer, onRetirerInvite }: {
  liste: Inscription[]
  invites?: Map<string, Invite[]>
  pour?: string
  busy?: boolean
  onRetirer?: (i: Inscription) => void
  /** `inviteId` : l'id d'un invité nommé, ou SANS_NOM ; `nom` : null pour un invité sans nom. */
  onRetirerInvite?: (i: Inscription, inviteId: string, nom: string | null) => void
}) {
  const { t } = useTranslation()
  // « Retirer » de 36 px, zone de toucher de 44 (rangées d'invités de 44 px) ; nommé pour le lecteur d'écran.
  const retirer = (label: string, onClick: () => void) => (
    <Button size="sm" variant="ghost" className={`${TOUCHER_44} shrink-0 text-destructive`} aria-label={label} disabled={busy} onClick={onClick}>{t("evenements.retirer")}</Button>
  )
  return (
    <ul className="divide-y divide-border text-left" aria-label={t("evenements.inscrits")}>
      {liste.map((i) => {
        const nommes = invites ? invites.get(i.id) ?? [] : []
        const sansNom = Math.max(0, i.invites - nommes.length)
        const groupe = !!invites && i.invites > 0
        return (
          <li key={i.id} className="py-1.5 text-sm">
            <div className={groupe ? "accolade texte-service" : undefined} style={groupe ? styleAccolade(pour ?? "eglise") : undefined}>
              <div className="flex min-h-9 items-center justify-between gap-2 text-foreground">
                <span className={groupe ? "font-semibold" : undefined}>
                  {i.nom}
                  {!groupe && i.invites > 0 ? <span className="font-normal text-muted-foreground"> · {t("evenements.invites", { count: i.invites })}</span> : null}
                  {i.uid ? "" : <span className="font-normal text-muted-foreground text-xs"> · {t("evenements.sansCompteTag")}</span>}
                </span>
                {onRetirer && retirer(t("evenements.retirerNom", { nom: i.nom }), () => onRetirer(i))}
              </div>
              {groupe && (
                <div className="text-foreground" data-testid="invites-de">
                  {nommes.map((g) => (
                    <div key={g.id} className="flex min-h-11 items-center justify-between gap-2">
                      <span className="min-w-0 break-words">{g.nom}<span className="text-xs text-muted-foreground"> · {t("evenements.invitePar", { nom: i.nom })}</span></span>
                      {onRetirerInvite && retirer(t("evenements.retirerNom", { nom: g.nom }), () => onRetirerInvite(i, g.id, g.nom))}
                    </div>
                  ))}
                  {sansNom > 0 && (
                    <div className="flex min-h-11 items-center justify-between gap-2">
                      <span className="text-muted-foreground">{t("evenements.invitesSansNom", { count: sansNom })}</span>
                      {onRetirerInvite && retirer(t("evenements.retirerSansNomDe", { nom: i.nom }), () => onRetirerInvite(i, SANS_NOM, null))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Retirer une inscription entière ou un seul invité, côté responsable (lot BA) : confirmation, puis le serveur. */
export function useRetraitGestion(e: Evenement) {
  const { t } = useTranslation()
  const confirmer = useConfirmer()
  return {
    async inscription(i: Inscription): Promise<number | null> {
      if (!(await confirmer({
        titre: t("evenements.confirmRetirer", { nom: i.nom }),
        texte: i.invites > 0 ? t("evenements.retirerAvecInvites", { count: i.invites }) : undefined,
        action: t("common.buttons.remove"), destructif: true,
      }))) return null
      return (await desinscrire(e.id, i.id)).inscrits
    },
    async invite(i: Inscription, inviteId: string, nom: string | null): Promise<number | null> {
      const titre = nom ? t("evenements.confirmRetirerInvite", { nom }) : t("evenements.confirmRetirerSansNom")
      if (!(await confirmer({ titre, action: t("common.buttons.remove"), destructif: true }))) return null
      return (await desinscrire(e.id, i.id, inviteId)).inscrits
    },
  }
}

/** Un nom d'invité trop court une fois ses espaces retirés (le serveur le refuse : `nomsInvitesValides`). */
const nomTropCourt = (n: string) => n.trim().replace(/\s+/g, " ").length < NOM_INVITE_MIN

/** Le premier nom donné deux fois (à la casse près, espaces réduits), ou null. */
function doublon(noms: string[]): string | null {
  const vus = new Set<string>()
  for (const n of noms) {
    const nom = n.trim().replace(/\s+/g, " ")
    const cle = nom.toLocaleLowerCase("fr")
    if (cle && vus.has(cle)) return nom
    vus.add(cle)
  }
  return null
}

/** Style de l'accolade (lot BA) : la couleur de la section, l'encre pour toute l'église. */
export const styleAccolade = (pour: string): React.CSSProperties | undefined =>
  pour === "eglise" ? undefined : styleTexteService(categoryColor(pour))

/** Une ligne de nom d'invité à taper (lot BA) : « Prénom et nom », et sa croix. */
function LigneNom({ valeur, onChange, onRetirer, autoFocus, occupe }: { /** Un envoi est en cours : la ligne ne se retire plus. */ occupe: boolean; valeur: string; onChange: (v: string) => void; onRetirer: () => void; autoFocus?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-1">
      <Input value={valeur} onChange={(ev) => onChange(ev.target.value)} aria-label={t("evenements.nomInvite")} placeholder={t("evenements.nomInvite")}
        required minLength={NOM_INVITE_MIN} maxLength={NOM_INVITE_MAX} autoComplete="off" autoCapitalize="words" autoFocus={autoFocus} className="h-11 flex-1" />
      <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-muted-foreground" aria-label={t("evenements.retirerLigne")} disabled={occupe} onClick={onRetirer}>
        <X className="h-5 w-5" aria-hidden />
      </Button>
    </div>
  )
}

export function Inscriptions({ evenement: e, user, organisateur, onInscrits }: {
  evenement: Evenement
  user: User | null
  /** Le panneau de la carte de gestion porte déjà le compteur. */
  organisateur: boolean
  /** Le serveur a changé le compteur. */
  onInscrits: (n: number) => void
}) {
  const { t } = useTranslation()
  const raison = useRaisonInscription()
  const confirmer = useConfirmer()
  const [mine, setMine] = useState<Inscription | null | undefined>(user ? undefined : null)
  // Ma place n'a pas pu être lue (audit, n° 199) : ni « Inscrit » ni « S'inscrire », on le dit.
  const [maPlaceIllisible, setMaPlaceIllisible] = useState(false)
  const [essai, setEssai] = useState(0)
  // Lot BA : mes invités nommés (document invites/{uid}) : null tant qu'ils ne sont pas lus ; `invitesIllisibles`
  // si la lecture échoue (jamais « sans nom » faute de lecture). Puis les lignes en cours de saisie.
  const [mesInvites, setMesInvites] = useState<Invite[] | null>(null)
  const [invitesIllisibles, setInvitesIllisibles] = useState(false)
  const [lignes, setLignes] = useState<string[]>([])
  const [choosing, setChoosing] = useState(false)
  const [ajout, setAjout] = useState<string | null>(null)
  const [invitesSansCompte, setInvitesSansCompte] = useState(0)
  const [nom, setNom] = useState("")
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  // La liste des inscrits, pour un membre ; celui qui gère l'a dans son panneau.
  const voitInscrits = canSeeInscrits(user) && !organisateur
  const [liste, setListe] = useState<Inscription[] | null | "erreur">(null)
  const [showListe, setShowListe] = useState(false)

  // Un autre compte (ou la déconnexion) repart de zéro : ni la place ni les invités du compte d'avant ne restent
  // (remise à zéro au rendu, quand l'uid change), et une réponse arrivée après le changement est ignorée
  // (relecture de fin de lot BA).
  const uid = user?.uid ?? null
  const [compte, setCompte] = useState(uid)
  if (compte !== uid) {
    setCompte(uid); setMine(uid ? undefined : null); setMaPlaceIllisible(false); setMesInvites(null); setInvitesIllisibles(false)
    setLignes([]); setChoosing(false); setAjout(null); setDone(false); setError("")
  }
  // Une action partie sous un compte ne pose rien si le compte a changé avant sa réponse.
  const uidCourant = useRef(uid)
  useEffect(() => { uidCourant.current = uid }, [uid])
  useEffect(() => {
    let actuel = true
    if (!user) return
    getInscription(e.id, user.uid).then((m) => {
      if (!actuel) return
      setMine(m)
      if (!m || m.invites === 0) { setMesInvites([]); return }
      getInvites(e.id, user.uid)
        .then((l) => { if (actuel) setMesInvites(l) })
        .catch(() => { if (actuel) setInvitesIllisibles(true) })
    }).catch(() => { if (actuel) setMaPlaceIllisible(true) })
    return () => { actuel = false }
  }, [e.id, user, essai])
  useEffect(() => {
    if (voitInscrits) listInscriptions(e.id).then(setListe).catch(() => setListe("erreur"))
  }, [e.id, voitInscrits])

  const now = nowIsoParis()
  const places = placesRestantes(e)
  const max = invitesParMembre(e)
  // Sans compte (chemin fermé par l'interrupteur du lot AY) : le nombre d'invités, comme avant le lot BA.
  const demandes = user ? lignes.length : invitesSansCompte
  // Deux lignes du même nom (à la casse près) : le serveur n'en garderait qu'une ; on le dit avant d'envoyer.
  const nomEnDouble = doublon(lignes)
  const refus = refusInscription(e, demandes, now)
  const commence = aCommence(e, now)

  // Lot 11 : l'inscription se passe sur un formulaire externe. Le grand bouton
  // y mène et l'app ne compte plus rien — ni places, ni inscrits, ni période.
  if (refus === "externe") {
    return (
      <section className="space-y-3" aria-label={t("evenements.inscription")}>
        <a href={e.lienExterne} target="_blank" rel="noopener noreferrer" style={pleinDe(e.pour)} className={buttonVariants({ size: "lg", className: "w-full" })}>
          {t("evenements.sinscrire")}
        </a>
        <p className="text-center text-sm text-muted-foreground">{raison(e, refus)}</p>
      </section>
    )
  }

  async function run(action: (memeCompte: () => boolean) => Promise<void>) {
    const depart = uidCourant.current
    const memeCompte = () => uidCourant.current === depart
    setBusy(true); setError("")
    try { await action(memeCompte) } catch (err) { if (memeCompte()) setError(messageErreur(t, err, t("evenements.inscriptionError"))) } finally { setBusy(false) }
  }
  // L'inscription est faite : une liste qui ne se relit pas n'en est pas l'échec.
  const relireListe = async () => { if (voitInscrits) setListe(await listInscriptions(e.id).catch(() => "erreur" as const)) }

  function participe(ev: FormEvent) {
    ev.preventDefault()
    if (user && nomEnDouble) { setError(t("evenements.nomDeja", { nom: nomEnDouble })); return }
    // Un nom fait d'espaces passe `required` : le serveur le refuserait sans dire pourquoi.
    if (user && lignes.some(nomTropCourt)) { setError(t("evenements.nomInviteCourt")); return }
    run(async (memeCompte) => {
      const r = user ? await inscrire(e.id, lignes.map((l) => l.trim())) : await inscrire(e.id, [], { nom: nom.trim(), invites: invitesSansCompte })
      if (!memeCompte()) return
      compter("cmd.evenement.inscrire")
      onInscrits(r.inscrits)
      if (user) { setMine(r.mine); setMesInvites(r.invites ?? []); setInvitesIllisibles(false) } else setDone(true)
      setChoosing(false); setLignes([])
      await relireListe()
    })
  }

  function ajouterPlusTard(ev: FormEvent) {
    ev.preventDefault()
    if (ajout === null) return
    const enDouble = doublon([...(mesInvites ?? []).map((i) => i.nom), ajout])
    if (enDouble) { setError(t("evenements.nomDeja", { nom: enDouble })); return }
    if (nomTropCourt(ajout)) { setError(t("evenements.nomInviteCourt")); return }
    run(async (memeCompte) => {
      const r = await inscrire(e.id, [ajout.trim()])
      if (!memeCompte()) return
      onInscrits(r.inscrits)
      setMine(r.mine); setMesInvites(r.invites); setInvitesIllisibles(false); setAjout(null)
      await relireListe()
    })
  }

  async function retirerInvite(inviteId: string, nomInvite: string | null) {
    const titre = nomInvite ? t("evenements.confirmRetirerInvite", { nom: nomInvite }) : t("evenements.confirmRetirerSansNom")
    if (!(await confirmer({ titre, action: t("evenements.retirer"), destructif: true }))) return
    run(async (memeCompte) => {
      const r = await desinscrire(e.id, undefined, inviteId)
      if (!memeCompte()) return
      onInscrits(r.inscrits)
      setMesInvites(r.invites); setInvitesIllisibles(false)
      setMine((m) => (m ? { ...m, invites: r.nombre ?? Math.max(0, m.invites - 1) } : m))
      await relireListe()
    })
  }

  async function meDesinscrire() {
    if (mine && mine.invites > 0 && !(await confirmer({
      titre: t("evenements.confirmDesinscrire"), texte: t("evenements.desinscrireAvecInvites", { count: mine.invites }),
      action: t("evenements.meDesinscrire"), destructif: true,
    }))) return
    run(async (memeCompte) => {
      const r = await desinscrire(e.id)
      if (!memeCompte()) return
      onInscrits(r.inscrits); setMine(null); setMesInvites([]); setInvitesIllisibles(false)
      await relireListe()
    })
  }

  // Inscrit : ce qu'on peut encore ajouter (lot BA). Un ajout suit la période et les places ; un retrait, le début seul.
  const sansNom = mine && mesInvites ? Math.max(0, mine.invites - mesInvites.length) : 0
  const refusAjout = mine ? refusInscription({ ...e, inscrits: e.inscrits - 1 - mine.invites }, mine.invites + 1, now) : null
  const peutAjouter = !!mine && !commence && max > 0 && mine.invites < max && !refusAjout

  return (
    <section className="space-y-3" aria-label={t("evenements.inscription")}>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {maPlaceIllisible && mine === undefined ? (
        <LectureImpossible texte={t("evenements.maPlaceIllisible")} reessayer={() => { setMaPlaceIllisible(false); setEssai((n) => n + 1) }} />
      ) : mine === undefined ? null : mine ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4" aria-hidden />
              <span>{t("evenements.inscrit")}</span>
              {mine.invites > 0 && <span className="font-normal"> · {t("evenements.invites", { count: mine.invites })}</span>}
            </span>
          </div>
          {(mine.invites > 0 || peutAjouter || ajout !== null) && (
            <div className="accolade texte-service" style={styleAccolade(e.pour)} data-testid="mes-invites">
              {invitesIllisibles && <p role="alert" className="text-sm text-destructive">{t("evenements.invitesIllisibles")}</p>}
              <ul className="text-foreground" aria-label={t("evenements.mesInvites")}>
                {(mesInvites ?? []).map((i) => (
                  <li key={i.id} className="flex min-h-11 items-center justify-between gap-2 text-[15px]">
                    <span className="min-w-0 break-words">{i.nom}</span>
                    {!commence && <Button size="sm" variant="ghost" className={TOUCHER_44} aria-label={t("evenements.retirerNom", { nom: i.nom })} disabled={busy} onClick={() => retirerInvite(i.id, i.nom)}>{t("evenements.retirer")}</Button>}
                  </li>
                ))}
                {sansNom > 0 && (
                  <li className="flex min-h-11 items-center justify-between gap-2 text-[15px]">
                    <span className="text-muted-foreground">{t("evenements.invitesSansNom", { count: sansNom })}</span>
                    {!commence && <Button size="sm" variant="ghost" className={TOUCHER_44} aria-label={t("evenements.retirerSansNom")} disabled={busy} onClick={() => retirerInvite(SANS_NOM, null)}>{t("evenements.retirer")}</Button>}
                  </li>
                )}
              </ul>
              {ajout !== null ? (
                <form onSubmit={ajouterPlusTard} className="flex flex-wrap items-center gap-2 pt-1">
                  <div className="min-w-[12rem] flex-1">
                    <LigneNom occupe={busy} valeur={ajout} onChange={setAjout} onRetirer={() => setAjout(null)} autoFocus />
                  </div>
                  <Button type="submit" disabled={busy}>{t("evenements.ajouter")}</Button>
                </form>
              ) : peutAjouter ? (
                <Button type="button" variant="ghost" className="-ml-3 text-foreground" onClick={() => setAjout("")}>
                  <Plus className="h-4 w-4" aria-hidden /> {t("evenements.ajouterInvite")}
                </Button>
              ) : !commence && max > 0 && mine.invites >= max ? (
                <p className="pt-1 text-sm text-muted-foreground">{t("evenements.invitesAuPlus", { count: max })}</p>
              ) : !commence && refusAjout && mine.invites > 0 ? (
                <p className="pt-1 text-sm text-muted-foreground">{refusAjout === "complet" ? t("evenements.complet") : raison(e, refusAjout)} · {t("evenements.ajoutFerme")}</p>
              ) : null}
            </div>
          )}
          {!commence && (
            <div className="border-t border-border pt-1">
              <Button size="sm" variant="ghost" className="-ml-3 text-destructive" disabled={busy} onClick={meDesinscrire}>{t("evenements.meDesinscrire")}</Button>
            </div>
          )}
        </div>
      ) : done ? (
        <p className="text-sm font-semibold">✓ {t("evenements.inscriptionEnregistree")}</p>
      ) : refus === "complet" && !choosing ? null : refus && refus !== "complet" ? (
        <p className="text-center text-sm text-muted-foreground">{raison(e, refus)}</p>
      ) : user || e.sansCompte ? (
        choosing ? (
          <form onSubmit={participe} className="space-y-3 rounded-xl bg-secondary/60 p-4">
            {user ? (
              <div className={max > 0 ? "accolade texte-service" : undefined} style={styleAccolade(e.pour)}>
                <p className="flex min-h-11 items-center text-[17px] font-semibold text-foreground">{t("evenements.jeViens")}</p>
                <div className="space-y-2 text-foreground">
                  {lignes.map((l, k) => (
                    <LigneNom key={k} occupe={busy} valeur={l} autoFocus={k === lignes.length - 1}
                      onChange={(v) => setLignes((ls) => ls.map((x, n) => (n === k ? v : x)))}
                      onRetirer={() => setLignes((ls) => ls.filter((_, n) => n !== k))} />
                  ))}
                </div>
                {lignes.length < max && (
                  <Button type="button" variant="ghost" className="-ml-3 text-foreground" onClick={() => setLignes((ls) => [...ls, ""])}>
                    <Plus className="h-4 w-4" aria-hidden /> {t("evenements.ajouterInvite")}
                  </Button>
                )}
                {max > 0 && lignes.length >= max && <p className="text-sm text-muted-foreground">{t("evenements.invitesAuPlus", { count: max })}</p>}
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <label htmlFor="ins-nom" className="text-xs font-semibold">{t("evenements.tonNom")}</label>
                  <Input id="ins-nom" value={nom} maxLength={40} required autoFocus onChange={(ev) => setNom(ev.target.value)} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="ins-invites" className="text-xs font-semibold">{t("evenements.invitesLabel")}</label>
                  <ChampSelect id="ins-invites" value={invitesSansCompte} onChange={(ev) => setInvitesSansCompte(Number(ev.target.value))}>
                    {INVITES.map((n) => <option key={n} value={n}>{n}</option>)}
                  </ChampSelect>
                </div>
              </>
            )}
            {refus === "complet" && <p className="text-sm text-destructive">{t("evenements.refus.complet")}</p>}
            <div className="flex gap-2">
              <Button type="submit" disabled={busy || refus === "complet"} className="flex-1">
                {user ? t("evenements.confirmerPlaces", { count: 1 + lignes.length }) : t("evenements.confirmer")}
              </Button>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => { setChoosing(false); setLignes([]) }}>{t("evenements.annuler")}</Button>
            </div>
          </form>
        ) : (
          <Button size="lg" className="w-full" style={pleinDe(e.pour)} onClick={() => setChoosing(true)}>{t("evenements.sinscrire")}</Button>
        )
      ) : (
        <p className="text-sm">
          {t("evenements.loginToRegister")}{" "}
          <Link href={`/login?from=${encodeURIComponent(`/evenements/${e.id}`)}`} className="font-semibold underline texte-service" style={styleTexteService(COLOR)}>
            {t("evenements.login")}
          </Link>
        </p>
      )}

      {!organisateur && (
        <div className="space-y-1 text-center">
          <p className="text-sm text-muted-foreground">
            {t("evenements.dejaInscrits", { count: e.inscrits })}
            {places !== null && (
              <span className={places === 0 ? " font-semibold text-destructive" : ""}>
                {" · "}{places === 0 ? t("evenements.complet") : t("evenements.places", { count: places })}
              </span>
            )}
          </p>
          {voitInscrits && liste === "erreur" && <LectureImpossible texte={t("evenements.inscritsIllisibles")} reessayer={() => void relireListe()} />}
          {voitInscrits && Array.isArray(liste) && liste.length > 0 && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setShowListe((v) => !v)}>
                {showListe ? t("evenements.masquerInscrits") : t("evenements.voirInscrits", { count: personnes(liste) })}
              </Button>
              {showListe && <ListeInscrits liste={liste} />}
            </>
          )}
        </div>
      )}
    </section>
  )
}

/** Panneau « Inscriptions » de la carte de gestion : état calculé (Ouvertes ·
 *  Bientôt · Fermées) et sa raison, compteur, réglage Automatique · Ouvertes ·
 *  Fermées (période d'inscription, 17/09/2026), liste des inscrits repliée. */
export function PanneauInscriptions({ evenement: e, relire, onInscrits, onMode, onRetire }: {
  evenement: Evenement
  /** Change quand l'organisateur s'inscrit ou se désinscrit dans la fiche. */
  relire: number
  onInscrits: (n: number) => void
  onMode: (mode: ModeInscriptions) => void
  /** Une place retirée (id = uid pour un compte) : la fiche relit la sienne. */
  onRetire: (id: string) => void
}) {
  const { t } = useTranslation()
  const raison = useRaisonInscription()
  const retrait = useRetraitGestion(e)
  const [liste, setListe] = useState<Inscription[] | null>(null)
  const [listeIllisible, setListeIllisible] = useState(false)
  const [essaiListe, setEssaiListe] = useState(0)
  // Lot BA : les invités nommés de chaque membre (qui gère les lit, règle `invites/{uid}`) ; null tant qu'ils ne
  // sont pas lus (la liste montre alors le nombre seul), « erreur » si la lecture échoue.
  const [invites, setInvites] = useState<Map<string, Invite[]> | null | "erreur">(null)
  const [showListe, setShowListe] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    listInscriptions(e.id).then((l) => { setListe(l); setListeIllisible(false) }).catch(() => setListeIllisible(true))
    listInvites(e.id).then(setInvites).catch(() => setInvites("erreur"))
  }, [e.id, relire, essaiListe])

  // L'état se lit sans les places : « Complet » est une autre information, le compteur la porte.
  const refus = refusInscription({ ...e, placesMax: null }, 0, nowIsoParis())
  // Lot 11 : sur formulaire externe, le réglage et le compteur ne veulent plus rien dire.
  const externe = refus === "externe"
  const etat = externe ? "externe" : refus === null ? "ouvertes" : refus === "pasEncore" ? "bientot" : "fermees"

  async function run(action: () => Promise<void>) {
    setBusy(true); setError("")
    try { await action() } catch (err) { setError(messageErreur(t, err, t("evenements.inscriptionError"))) } finally { setBusy(false) }
  }

  return (
    <section aria-label={t("evenements.panneauInscriptions")} className="space-y-3">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">{t("evenements.panneauInscriptions")}</h3>
        <span data-testid="etat-inscriptions" className={`rounded-full px-2.5 py-1 text-xs font-semibold ${etat === "ouvertes" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : etat === "bientot" ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-secondary text-muted-foreground"}`}>
          {t(`evenements.${etat}`)}
        </span>
      </div>
      {refus && refus !== "complet" && <p className="text-sm text-muted-foreground">{raison(e, refus)}</p>}
      {externe ? (
        <a href={e.lienExterne} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-foreground underline underline-offset-4">{e.lienExterne}</a>
      ) : (
        <>
          <p className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tabular-nums text-foreground">{e.inscrits}</span>
            <span className="text-sm text-muted-foreground">{t("evenements.inscrits").toLowerCase()}</span>
          </p>
          <ChoixInscriptions label={t("evenements.reglageInscriptions")} mode={modeInscriptions(e)} disabled={busy}
            onChange={(m) => run(async () => { await updateEvenement(e.id, { inscriptions: m }); onMode(m) })} />
        </>
      )}
      {listeIllisible && !externe && <LectureImpossible texte={t("evenements.inscritsIllisibles")} reessayer={() => setEssaiListe((n) => n + 1)} />}
      {liste && liste.length > 0 && (
        <Button size="sm" variant="ghost" onClick={() => setShowListe((v) => !v)}>
          {showListe ? t("evenements.masquerInscrits") : t("evenements.voirInscrits", { count: personnes(liste) })}
        </Button>
      )}
      {showListe && liste && liste.length > 0 && (
        <>
        {invites === "erreur" && liste.some((i) => i.invites > 0) && <p role="alert" className="text-sm text-destructive">{t("evenements.invitesIllisibles")}</p>}
        <ListeInscrits liste={liste} invites={invites instanceof Map ? invites : undefined} pour={e.pour} busy={busy}
          onRetirer={(i) => run(async () => {
            const n = await retrait.inscription(i)
            if (n === null) return
            onInscrits(n)
            setListe((l) => (l ?? []).filter((x) => x.id !== i.id))
            onRetire(i.id)
          })}
          onRetirerInvite={(i, inviteId, nom) => run(async () => {
            const n = await retrait.invite(i, inviteId, nom)
            if (n === null) return
            onInscrits(n)
            setListe((l) => (l ?? []).map((x) => (x.id === i.id ? { ...x, invites: Math.max(0, x.invites - 1) } : x)))
            setInvites((m) => (m instanceof Map ? new Map(m).set(i.id, (m.get(i.id) ?? []).filter((g) => g.id !== inviteId)) : m))
            onRetire(i.id)
          })} />
        </>
      )}
    </section>
  )
}

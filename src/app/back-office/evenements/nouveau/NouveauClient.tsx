"use client"

// Création d'un évènement (lot 6), ou duplication (`?from=id`) : le formulaire
// est pré-rempli sans les dates. Réservé à qui peut créer (coordination,
// droit d'annonces d'une section). En dupliquant, on propose de copier les
// tâches des équipes où l'on crée (EQ16), rattachées à l'évènement source, aux mêmes délais (lot 14).
// Une réunion d'équipe (lot U6, R2) : si des réunions déjà tenues de la même équipe
// ont laissé des sujets, on demande s'il faut les reprendre (Créer comme Dupliquer).
// Lot U6, B3 : le formulaire est au Back-Office (`/back-office/evenements/nouveau`).
// Agencement v18 (B15) : « Nouvelle réunion » est `/back-office/reunions/nouvelle` (`reunion`),
// qui ne propose que les réunions ; l'ancienne `…/evenements/nouveau?reunion=1` y redirige.
// Lot U8, C5 : `?date=AAAA-MM-JJ` (un jour du calendrier) pré-remplit la date.
// Piste A, BO16 (d) : `?equipe=<id>` (la page d'une équipe) choisit cette équipe, si on peut y créer.
// Retouches v18, lot E1 : « Nouvelle réunion » écrit `reunion: true` ; « Nouvel évènement » écrit
// `reunion: false`, quel que soit le public (une équipe comprise : un évènement d'équipe).
// Agencement v18 (B3, B4) : en grand, le formulaire s'ouvre dans le volet de droite, sous l'en-tête de
// l'entrée et à côté de la liste ; en un volet, c'est une page, avec « ‹ Évènements » (ou « ‹ Calendrier » pour une réunion).

import { useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslation } from "react-i18next"
import { ErreurDite } from "@/lib/refus"
import { useConfirmer } from "@/components/layout/Confirmer"
import { EnTetePage } from "@/components/layout/EnTetePage"
import { useDeuxVolets } from "@/hooks/useDeuxVolets"
import { baseBackOffice } from "@/lib/navigation"
import { useAuth } from "@/lib/firebase/auth"
import { useProfile } from "@/lib/firebase/users"
import { creatableEvenementPours, equipesOuCreer, publicDeReunion } from "@/lib/access"
import { createEvenement, getEvenement } from "@/lib/firebase/evenements"
import { createTache, listTachesSeules } from "@/lib/firebase/taches"
import { lireSujetsAReprendre, reprendreSujets } from "@/lib/firebase/sujets"
import { nowIsoParis } from "@/lib/evenements/agenda"
import type { SujetAReprendre } from "@/lib/reunions/sujets"
import { RepriseSujets } from "@/components/reunions/RepriseSujets"
import { notifyEvenement } from "@/lib/evenements/notify"
import { tachesDupliquees } from "@/lib/taches/echeances"
import { ANNONCE_SECTIONS } from "@/types/annonce"
import type { EvenementPour } from "@/types/evenement"
import { EMPTY_EVENEMENT, EvenementForm, type EvenementValues } from "@/components/evenements/EvenementForm"
import { LectureImpossible } from "@/components/evenements/LectureImpossible"
import { useParti } from "@/hooks/useParti"
import { ReunionForm } from "@/components/reunions/ReunionForm"
import { compter } from "@/lib/usage"
import { Squelette } from "@/components/layout/Squelette";

export function NouveauClient({ reunion = false }: { reunion?: boolean }) {
  const { t } = useTranslation()
  const confirmer = useConfirmer()
  const router = useRouter()
  const deuxVolets = useDeuxVolets()
  const params = useSearchParams()
  const from = params.get("from")
  const base = reunion ? "/back-office/reunions" : "/back-office/evenements"
  // Ancienne adresse d'une nouvelle réunion : on garde les autres paramètres (`from`, `date`).
  const ancienneAdresse = !reunion && params.get("reunion") === "1"
  const date = params.get("date") ?? ""
  const vide = { ...EMPTY_EVENEMENT, reunion, ...(/^\d{4}-\d{2}-\d{2}$/.test(date) ? { date } : {}) }
  const pourDeLEquipe = (params.get("equipe") ? `equipe:${params.get("equipe")}` : "") as EvenementPour
  const { user } = useAuth()
  const { profile, loading: profileLoading } = useProfile()
  const [initial, setInitial] = useState<EvenementValues | null>(from ? null : vide)
  const [sourceIllisible, setSourceIllisible] = useState(false)
  const [essai, setEssai] = useState(0)
  const parti = useParti()
  // Duplication : la date de l'évènement source (le formulaire repart sans) et
  // les tâches des équipes où je crée (EQ16), pour les copier aux mêmes délais.
  const [sourceDate, setSourceDate] = useState("")
  // La question de la reprise attend sa réponse : `repondre` tient la promesse.
  const [aReprendre, setAReprendre] = useState<SujetAReprendre[] | null>(null)
  const repondre = useRef<(reprendre: boolean) => void>(() => {})
  const demanderReprise = (liste: SujetAReprendre[]) =>
    new Promise<boolean>((resolve) => { repondre.current = resolve; setAReprendre(liste) })

  useEffect(() => {
    if (!ancienneAdresse) return
    const suite = new URLSearchParams(params.toString())
    suite.delete("reunion")
    const reste = suite.toString()
    router.replace(`/back-office/reunions/nouvelle${reste ? `?${reste}` : ""}`)
  }, [ancienneAdresse, params, router])

  useEffect(() => {
    if (!from) return
    getEvenement(from).then((e) => {
      if (!e) { setInitial({ ...EMPTY_EVENEMENT, reunion }); return }
      setSourceDate(e.date)
      const { id, organisateurUid, organisateurNom, inscrits, createdAt, updatedAt, compteRendu, ...rest } = e
      void id; void organisateurUid; void organisateurNom; void inscrits; void createdAt; void updatedAt; void compteRendu
      // Lot BA4 : « sans compte » n'a plus de case ; un nouvel évènement ne le reprend pas (l'original le garde).
      setInitial({ ...rest, reunion, sansCompte: false, date: "", heure: e.heure, heureFin: e.heureFin, dateFin: "", inscriptionDebut: "", inscriptionFin: "", expiresAt: null })
    }).catch(() => setSourceIllisible(true))
  }, [from, reunion, essai])

  const pours = creatableEvenementPours(user, profile, ANNONCE_SECTIONS).filter((p) => !reunion || publicDeReunion(p))
  if (ancienneAdresse) return null
  const titre = t(reunion ? "backOffice.nouvelleReunion" : "evenements.nouveau")
  const page = (contenu: React.ReactNode) => deuxVolets ? <div className="max-w-[720px]">{contenu}</div> : (
    <>
      <EnTetePage
        retour={reunion
          ? { href: "/back-office/calendrier?vue=agenda&filtre=reunions", label: t("backOffice.entrees.calendrier") }
          : { href: "/back-office/calendrier", label: t("backOffice.entrees.calendrier") }}
        titre={titre}
      />
      <div className="px-[var(--marge-page)]">{contenu}</div>
    </>
  )
  if (sourceIllisible && !initial) return page(<LectureImpossible texte={t("evenements.illisible")} reessayer={() => { setSourceIllisible(false); setEssai((n) => n + 1) }} />)
  if (profileLoading || !user || !initial) return page(<Squelette enTete={false} className="p-0" />)
  if (pours.length === 0) return page(<p className="text-sm text-muted-foreground">{t("evenements.reserved")}</p>)

  const nom = profile ? `${profile.firstName} ${profile.lastName}`.trim() || profile.email : user.email ?? ""

  // Une réunion a son propre formulaire (Timothée, 08/11/2026 : « une réunion n'est pas un évènement »).
  const Formulaire = reunion ? ReunionForm : EvenementForm
  return page(
    <>
      <Formulaire
        initial={{ ...initial, contact: initial.contact || nom, ...(!from && pours.includes(pourDeLEquipe) ? { pour: pourDeLEquipe } : {}) }}
        pours={pours}
        titreCache={!reunion || !deuxVolets}
        creation
        onSubmit={async (values, prevenir) => {
          // Réponse avant d'écrire quoi que ce soit : sans réunion créée, rien n'est repris.
          const laisses = reunion ? await lireSujetsAReprendre(values.pour, nowIsoParis()) : []
          const reprendre = laisses.length > 0 && await demanderReprise(laisses)
          // Les tâches à copier se lisent maintenant ; illisibles, on le dit avant de créer (audit, n° 411).
          const tachesLues = !(from && sourceDate && values.date) ? []
            : await Promise.all(equipesOuCreer(user, profile).map(listTachesSeules)).catch(() => null)
          if (!tachesLues && !(await confirmer({ titre: t("evenements.tachesNonLues"), action: t("evenements.creerSansTaches") }))) {
            throw new ErreurDite(t("evenements.tachesNonLues"))
          }
          if (parti.current) return
          const now = new Date().toISOString()
          const id = await createEvenement({ ...values, reunion, organisateurUid: user.uid, organisateurNom: nom, inscrits: 0, createdAt: now, updatedAt: now })
          compter("cmd.evenement.creer")
          if (prevenir) await notifyEvenement(id)
          if (reprendre) await reprendreSujets(laisses, id, user.uid)
          const liees = (tachesLues ?? []).flat().filter((tache) => tache.evenement?.id === from)
          if (liees.length > 0
            && await confirmer({ titre: t("evenements.copierTaches", { count: liees.length }), action: t("evenements.copierTachesOui") })) {
            try {
              for (const c of tachesDupliquees(liees, sourceDate, values.date, { id, titre: values.titre })) {
                await createTache(c.equipe, c.values, user.uid)
              }
            } catch {
              // L'évènement existe : on ouvre sa fiche, dont le bloc Tâches montre ce qui a été copié.
            }
          }
          if (!parti.current) router.push(`${baseBackOffice({ ...values, reunion })}/${id}`)
        }}
        onCancel={() => router.push(from ? `${base}/${from}` : base)}
      />
      <RepriseSujets aReprendre={aReprendre} onChoix={(reprendre) => { setAReprendre(null); repondre.current(reprendre) }} />
    </>
  )
}

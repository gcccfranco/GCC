"use client"

// Modification d'un évènement (lot 6) : organisateur + coordination. Le
// compteur d'inscrits n'est jamais envoyé. Lot U6, B3 : au Back-Office ; une réunion sous
// Réunions, un évènement sous Évènements (agencement v18, B15), l'autre adresse redirige.
// Agencement v18 (B3, B4) : en grand, le formulaire s'ouvre dans le volet de droite ; en un volet, c'est
// une page, avec « ‹ Évènements » pour retour ; une réunion s'intitule « Modifier la réunion » et revient à sa fiche.

import { compter } from "@/lib/usage"
import { useEffect, useState } from "react"
import { useParams, usePathname, useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"
import { ErreurDite } from "@/lib/refus"
import { useAuth } from "@/lib/firebase/auth"
import { useProfile } from "@/lib/firebase/users"
import { canEditEvenement, creatableEvenementPours, estReunion } from "@/lib/access"
import { baseBackOffice } from "@/lib/navigation"
import { deplacerEvenement, EvenementChange, getEvenement, updateEvenement } from "@/lib/firebase/evenements"
import { memeValeur } from "@/lib/setlist/reprise"
import { ANNONCE_SECTIONS } from "@/types/annonce"
import type { Evenement } from "@/types/evenement"
import { EvenementForm, type EvenementValues } from "@/components/evenements/EvenementForm"
import { LectureImpossible } from "@/components/evenements/LectureImpossible"
import { useParti } from "@/hooks/useParti"
import { ReunionForm } from "@/components/reunions/ReunionForm"
import { EnTetePage } from "@/components/layout/EnTetePage"
import { useDeuxVolets } from "@/hooks/useDeuxVolets"
import { Squelette } from "@/components/layout/Squelette";

const MOMENT = ["date", "heure", "heureFin", "dateFin", "salle"] as const

/** Les champs changés seulement (audit, n° 97) : ce qu'un autre a modifié entre-temps, ou une inscription fermée depuis la
 *  fiche, n'est pas réécrit avec la copie de l'ouverture. */
export function champsChanges(initial: EvenementValues, values: EvenementValues): Partial<EvenementValues> {
  return Object.fromEntries(Object.entries(values).filter(([k, x]) => !memeValeur(x, initial[k as keyof EvenementValues])))
}

export function ModifierClient() {
  const { t } = useTranslation()
  const router = useRouter()
  const deuxVolets = useDeuxVolets()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { profile, loading: profileLoading } = useProfile()
  const [lu, setEvenement] = useState<Evenement | null | "erreur" | undefined>(undefined)
  const [essai, setEssai] = useState(0)
  const parti = useParti()

  useEffect(() => { getEvenement(id).then(setEvenement).catch(() => setEvenement("erreur")) }, [id, essai])
  const evenement = lu === "erreur" ? null : lu

  const chemin = usePathname() || ""
  const base = evenement ? baseBackOffice(evenement) : null
  const ailleurs = !!base && !chemin.startsWith(`${base}/`)
  useEffect(() => { if (ailleurs && base) router.replace(`${base}/${id}/modifier`) }, [ailleurs, base, id, router])

  if (ailleurs) return null

  const reunion = !!evenement && estReunion(evenement)
  const page = (contenu: React.ReactNode) => deuxVolets ? <div className="max-w-[720px]">{contenu}</div> : (
    <>
      {reunion ? (
        <EnTetePage
          retour={{ href: `/back-office/reunions/${id}`, label: evenement.titre }}
          titre={t("backOffice.modifierReunion")}
        />
      ) : (
        <EnTetePage
          retour={{ href: "/back-office/evenements", label: t("backOffice.parties.evenements") }}
          titre={evenement ? evenement.titre : t("evenements.modifier")}
          sousTitre={evenement ? t("evenements.modifier") : undefined}
        />
      )}
      <div className="px-[var(--marge-page)]">{contenu}</div>
    </>
  )
  if (profileLoading || !user || evenement === undefined) return page(<Squelette enTete={false} className="p-0" />)
  if (lu === "erreur") return page(<LectureImpossible texte={t("evenements.illisible")} reessayer={() => { setEvenement(undefined); setEssai((n) => n + 1) }} />)
  if (!evenement) return page(<p className="text-sm text-muted-foreground">{t("evenements.notFound")}</p>)
  if (!canEditEvenement(user, profile, evenement)) return page(<p className="text-sm text-muted-foreground">{t("evenements.reserved")}</p>)

  // Le compte rendu (lot U6) a sa carte : le formulaire ne le réécrit jamais.
  const { id: _id, organisateurUid, organisateurNom, inscrits, createdAt, updatedAt, compteRendu, ...initial } = evenement
  void _id; void organisateurUid; void organisateurNom; void inscrits; void createdAt; void updatedAt; void compteRendu
  // L'organisateur garde le public de sa fiche même s'il ne pourrait plus le choisir aujourd'hui.
  const pours = Array.from(new Set([evenement.pour, ...creatableEvenementPours(user, profile, ANNONCE_SECTIONS)]))

  const enregistrer = async (values: EvenementValues) => {
    const changes = champsChanges(initial, values)
    try {
      // Le moment ou la salle changent : ils ont été vérifiés contre ce qu'on a lu, qui doit être encore en base.
      if (MOMENT.some((k) => k in changes)) await deplacerEvenement(evenement.id, initial, changes)
      else if (Object.keys(changes).length > 0) await updateEvenement(evenement.id, changes)
    } catch (e) {
      throw e instanceof EvenementChange ? new ErreurDite(t("evenements.changeEntreTemps")) : e
    }
    compter("cmd.evenement.modifier")
    if (!parti.current) router.push(`${base}/${evenement.id}`)
  }

  // Une réunion a son propre formulaire (Timothée, 08/11/2026 : « une réunion n'est pas un évènement ») ; ses champs
  // d'évènement (bannière, fin) restent en base tels quels.
  if (reunion) return page(
    <ReunionForm
      initial={initial}
      evenementId={evenement.id}
      pours={pours}
      creation={false}
      titreCache={!deuxVolets}
      onSubmit={enregistrer}
      onCancel={() => router.push(`${base}/${evenement.id}`)}
    />
  )
  return page(
    <EvenementForm
      initial={initial}
      evenementId={evenement.id}
      pours={pours}
      creation={false}
      titreCache={!deuxVolets}
      inscrits={evenement.inscrits}
      onSubmit={enregistrer}
      onCancel={() => router.push(`${base}/${evenement.id}`)}
    />
  )
}

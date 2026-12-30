// La logique d'une réservation, partagée par Salles et la page d'une fête (lot AS, T3 ; AS1) : les props `feteDu` et
// `nomFete` de la feuille (`FeuilleReserver`) et `enregistrer` (SA8, SA9, règles de la fête AR21).
import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useAuth } from "@/lib/firebase/auth"
import { useProfile } from "@/lib/firebase/users"
import { createReservation, getReservation, listReservations, updateReservation, type Reservation } from "@/lib/firebase/reservations"
import { canReserverPour, canSeeEvenement, isCoordination } from "@/lib/access"
import { autreQuiCroise, chevauchement } from "@/lib/salles/conflit"
import { relireJour } from "@/lib/salles/charger"
import { signalerConflit } from "@/lib/salles/signalerConflit"
import { occupationsDu, saisonFeteDu, type Occupation, type SourcesSalles } from "@/lib/salles/occupations"
import { feteDe, libelleEdition, nomFete as nomCourt } from "@/lib/scene/fetes"
import { todayIso } from "@/lib/scene/dimanches"
import { commence, dansUnePlage, famillesDe, heureLocale, quiPermis, saisonDe } from "@/lib/scene/saison"
import { libelleQui } from "@/lib/fetes/qui"
import type { EtatJour, FeteDeLaFeuille, Saisie } from "./FeuilleReserver"

export function useReserver({ sources, couvre, apres }: {
  sources: SourcesSalles | null
  /** La page a-t-elle lu ce jour, sans échec ? Sinon la feuille le lit elle-même (audit, n° 5). */
  couvre: (date: string) => boolean
  /** Après l'écriture et le signalement d'un conflit, ou un refus (`ecrit` faux) : la page relit ce qu'elle montre. */
  apres: (ecrit: boolean) => Promise<void>
}) {
  const { t, i18n } = useTranslation()
  const langue = i18n.language?.startsWith("zh") ? "zh" : "fr"
  const { user } = useAuth()
  const { profile } = useProfile()

  // Les jours relus pendant que la feuille est ouverte, entiers (réservations, évènements, fêtes) : ils passent devant ce
  // que la page a lu, pour nommer ce qui a pris la place entre-temps. Oubliés à la fermeture.
  const [jours, setJours] = useState<Record<string, SourcesSalles | "echec">>({})
  const enLecture = useRef(new Set<string>())
  const relire = async (d: string) => {
    const lu = await relireJour(d, todayIso(), (e) => canSeeEvenement(user, profile, e))
    setJours((j) => ({ ...j, [d]: lu }))
    return lu
  }
  const lireJour = (d: string) => {
    if (enLecture.current.has(d)) return
    enLecture.current.add(d)
    setJours((j) => Object.fromEntries(Object.entries(j).filter(([k]) => k !== d)))
    relire(d).catch(() => setJours((j) => ({ ...j, [d]: "echec" }))).finally(() => enLecture.current.delete(d))
  }
  const sourcesDu = (d: string) => (typeof jours[d] === "object" ? jours[d] : couvre(d) ? sources : null)
  const etatJour = (d: string): EtatJour => (sourcesDu(d) ? "lu" : jours[d] === "echec" ? "echec" : "lecture")
  const occupationsDuJour = (d: string): Occupation[] => {
    const s = sourcesDu(d)
    return s ? occupationsDu(d, s) : []
  }
  const oublier = () => setJours({})

  const feteDu = (d: string): FeteDeLaFeuille | null => {
    const lues = sourcesDu(d) ?? sources
    const s = lues && saisonFeteDu(d, lues.scene)
    if (!s) return null
    const p = s.programme
    const coordination = isCoordination(user, profile)
    const familles = famillesDe(p.quiAutorises ?? []).map((f) => t(`planning.saison.familles.${f}`))
    return {
      id: p.id, nom: libelleEdition(s.fete, s.annee, langue), court: nomCourt(s.fete, langue), ouverte: s.ouverte,
      permis: canReserverPour(user, profile, p, []), quiOptions: quiPermis(coordination ? {} : p),
      quiAutre: canReserverPour(user, profile, p, ["Autre…"]),
      familles: new Intl.ListFormat(langue === "zh" ? "zh-CN" : "fr", { style: "long", type: "conjunction" }).format(familles),
      saison: saisonDe({ ...p, debut: p.debut! }),
    }
  }

  const nomFete = (id: string): string | null => {
    const p = sources?.scene.find(({ programme }) => programme.id === id)?.programme
    const f = p && feteDe(p)
    return p && f ? libelleEdition(f, p.annee ?? Number(p.jourJ.slice(0, 4)), langue) : null
  }

  // SA8 : avant d'écrire, le jour se relit (réservations, évènements, fêtes) ; une occupation qui croise désormais le moment (hors la
  // réservation qu'on modifie) refuse l'envoi. SA9 : après l'écriture, une réservation enregistrée au même moment
  // qui croise la sienne est signalée au serveur. Rend « ok », « refus » (feuille relue) ou un message à afficher.
  // `ancienne` : la réservation modifiée, telle que la feuille l'a ouverte ; changée ou annulée depuis, rien ne s'écrit
  // par-dessus (audit, n° 273).
  const enregistrer = async (saisie: Saisie, ancienne?: Reservation): Promise<"ok" | "refus" | string> => {
    if (!user) throw new Error("session")
    const id = ancienne?.id
    const [avant, enBase] = await Promise.all([relire(saisie.date), id ? getReservation(id) : null])
    const changee = () => { void apres(false).catch(() => {}); return t("salles.feuille.changee") }
    if (ancienne && enBase?.reservation.updatedAt !== ancienne.updatedAt) return changee()
    if (chevauchement(occupationsDu(saisie.date, avant), saisie.salle, saisie, id)) {
      void apres(false).catch(() => {})
      return "refus"
    }
    let ecrite = id
    // AS3, AS4 : une réservation de fête suit les règles de la fête ; hors des plages de la saison, c'est « un autre moment ».
    let champs: Saisie = saisie
    if (saisie.fete) {
      // Q11 : un moment commencé ne se réserve plus ; garder son moment en modifiant reste permis.
      if (commence(saisie.date, saisie.debut, todayIso(), heureLocale()) && !(ancienne && ancienne.date === saisie.date && ancienne.debut === saisie.debut)) return t("planning.saison.dejaCommence")
      const p = avant.scene.find(({ programme }) => programme.id === saisie.fete)?.programme
      if (!p?.debut || !canReserverPour(user, profile, p, saisie.qui ?? [])) {
        const refuses = p?.debut ? (saisie.qui ?? []).filter((q) => !quiPermis(p).includes(q)) : []
        if (refuses.length) return t("planning.saison.quiRefuse", { qui: refuses.map((q) => libelleQui(q, langue)).join(", ") })
        throw new Error("fete")
      }
      const dans = dansUnePlage(saisonDe({ ...p, debut: p.debut }), { dimanche: saisie.date, debut: saisie.debut, fin: saisie.fin })
      // Revenue dans une plage : `libre` s'en va (masque sans valeur) ; sinon il reste ou se pose.
      if (!dans) champs = { ...saisie, libre: true }
      else if (ancienne?.libre) champs = { ...saisie, libre: undefined }
    }
    if (id) { if (!(await updateReservation(id, champs, enBase!.version))) return changee() }
    else ecrite = await createReservation({ ...champs, auteurUid: user.uid, auteurNom: (saisie.fete ? profile && `${profile.firstName} ${profile.lastName}`.trim() : profile?.firstName?.trim()) || user.email || "" })
    // Écrite : une relecture ou un rechargement manqués ne doivent pas faire croire à un échec (un réessai doublerait).
    try {
      const lues = await listReservations(saisie.date, saisie.date)
      const moi = lues.find((r) => r.id === ecrite)
      const autre = moi && autreQuiCroise(moi, lues)
      if (autre) void signalerConflit([moi.id, autre.id])
    } catch {}
    await apres(true).catch(() => {})
    return "ok"
  }

  return { feteDu, nomFete, enregistrer, occupationsDuJour, etatJour, lireJour, oublier }
}

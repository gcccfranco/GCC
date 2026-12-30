"use client"

// Ce que la page Salles a lu, source par source (audit, lot 2, n° 379, 382, 383) : ce qui n'a pas pu l'être se nomme, se
// relit, et ne remplace pas ce que l'écran avait.
import { useCallback, useEffect, useReducer, useRef, useState } from "react"
import type { User } from "firebase/auth"
import { canSeeEvenement } from "@/lib/access"
import { jourDeParis } from "@/lib/evenements/bascule"
import type { useProfile } from "@/lib/firebase/users"
import { chargerReservations, chargerSalles } from "@/lib/salles/charger"
import type { SourcesSalles } from "@/lib/salles/occupations"

/** Au retour au premier plan, on ne relit que si la dernière lecture a plus d'une minute (comme `useTaches`). */
const UNE_MINUTE = 60_000

type Lecture = {
  sources: SourcesSalles
  /** Les sources dont la dernière lecture a échoué. */
  rates: (keyof SourcesSalles)[]
}

export function useLectureSalles(user: User | null, profile: ReturnType<typeof useProfile>["profile"], today: string) {
  const [lecture, setLecture] = useState<Lecture | null>(null)
  // Seule la dernière lecture demandée se pose : une réponse plus lente ne remet pas les réservations d'avant un geste.
  const lectures = useRef(0)
  const lecturesReservations = useRef(0)
  const lueA = useRef(0)
  const lire = useCallback(async () => {
    if (!user) return
    const n = ++lectures.current
    const nr = ++lecturesReservations.current
    // Lot 4 : la réunion d'une équipe dont on n'est pas occupe sa salle sans être nommée.
    const { sources, rates } = await chargerSalles(today, (e) => canSeeEvenement(user, profile, e))
    if (n !== lectures.current) return
    lueA.current = Date.now()
    setLecture((avant) => {
      if (!avant) return { sources, rates }
      // Une source illisible, ou relue depuis par un geste, garde ce que l'écran avait.
      const depassee = nr !== lecturesReservations.current
      const gardees = [...rates.filter((s) => s !== "reservations"), ...(depassee || rates.includes("reservations") ? ["reservations" as const] : [])]
      return {
        sources: { ...sources, ...Object.fromEntries(gardees.map((s) => [s, avant.sources[s]])) },
        rates: depassee ? [...rates.filter((s) => s !== "reservations"), ...avant.rates.filter((s) => s === "reservations")] : rates,
      }
    })
  }, [user, profile, today])
  useEffect(() => { void lire() }, [lire])

  // L'heure avance : « maintenant » se redessine chaque minute et au retour au premier plan, qui relit aussi (n° 382).
  const [, battre] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const auPremierPlan = () => {
      if (document.visibilityState !== "visible") return
      battre()
      // Un jour nouveau se relit de lui-même (`today`).
      if (jourDeParis() === today && Date.now() - lueA.current > UNE_MINUTE) void lire()
    }
    const minuterie = setInterval(battre, UNE_MINUTE)
    document.addEventListener("visibilitychange", auPremierPlan)
    return () => { clearInterval(minuterie); document.removeEventListener("visibilitychange", auPremierPlan) }
  }, [today, lire])

  // Après une écriture, les réservations se relisent (les autres sources ne changent pas). Relecture ratée : l'écran garde
  // ce qu'il avait et le dit, l'écriture elle-même a réussi.
  const relireReservations = async () => {
    const n = ++lecturesReservations.current
    const reservations = await chargerReservations(today).catch(() => null)
    if (n !== lecturesReservations.current) return
    setLecture((l) => {
      if (!l) return l
      const autres = l.rates.filter((s) => s !== "reservations")
      return reservations ? { sources: { ...l.sources, reservations }, rates: autres } : { ...l, rates: [...autres, "reservations"] }
    })
  }
  /** Une réservation supprimée quitte l'écran sans attendre la relecture. */
  const oter = (id: string) => setLecture((l) => l && { ...l, sources: { ...l.sources, reservations: l.sources.reservations?.filter((r) => r.id !== id) } })

  return { lecture, lire, relireReservations, oter }
}

"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useReessai } from "@/hooks/useReessai"

/**
 * Une lecture de l'Accueil, qui reste ouvert des jours : refaite seule et au retour du réseau si elle a échoué, et au retour au
 * premier plan au plus une fois par `ecartMs`. Un échec garde la dernière valeur. `cle` nulle : rien à lire ;
 * `lire` ne dépend que de `cle`.
 */
export function useRelue<T>(cle: string | null, lire: () => Promise<T>, ecartMs: number): { valeur: T | null; echec: boolean; relire: () => void } {
  const [etat, setEtat] = useState<{ cle: string; valeur: T | null; echec: boolean } | null>(null)
  const [echecs, setEchecs] = useState(0)
  const derniere = useRef(0)
  const demande = useRef(0)
  const lecture = useRef(lire)
  useEffect(() => { lecture.current = lire })

  const relire = useCallback(() => {
    if (!cle) return
    const moi = ++demande.current
    derniere.current = Date.now()
    lecture.current().then(
      (valeur) => { if (moi === demande.current) { setEtat({ cle, valeur, echec: false }); setEchecs(0) } },
      () => { if (moi === demande.current) { setEtat((e) => ({ cle, valeur: e?.cle === cle ? e.valeur : null, echec: true })); setEchecs((n) => n + 1) } },
    )
  }, [cle])

  useEffect(() => {
    const demandes = demande
    relire()
    return () => { demandes.current++ }
  }, [relire])

  const echec = etat?.cle === cle && etat.echec
  useReessai(echec ? echecs : 0, relire)
  useEffect(() => {
    const auPremierPlan = () => {
      if (document.visibilityState === "visible" && Date.now() - derniere.current >= ecartMs) relire()
    }
    const enLigne = () => { if (echec) relire() }
    document.addEventListener("visibilitychange", auPremierPlan)
    window.addEventListener("online", enLigne)
    return () => {
      document.removeEventListener("visibilitychange", auPremierPlan)
      window.removeEventListener("online", enLigne)
    }
  }, [relire, echec, ecartMs])

  return etat?.cle === cle ? { valeur: etat.valeur, echec: etat.echec, relire } : { valeur: null, echec: false, relire }
}

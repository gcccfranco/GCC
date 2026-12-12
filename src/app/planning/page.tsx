"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { NAVIGATION_2, adressePlanning } from "@/lib/navigation2"
import { PlanningAccueil } from "@/components/accueil/PlanningAccueil"

// `/planning` : l'accueil du planning (lot U4 bis). Navigation 2.0 (§ 3.1, § 4) : son contenu passe à `/accueil`, et
// l'adresse (liens des notifications de publication) ouvre le dernier planning vu, Culte au départ.
export default function PlanningPage() {
  return NAVIGATION_2 ? <VersDernierPlanning /> : <PlanningAccueil />
}

function VersDernierPlanning() {
  const router = useRouter()
  useEffect(() => { router.replace(adressePlanning()) }, [router])
  return null
}

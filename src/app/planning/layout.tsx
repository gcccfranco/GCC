import { Suspense } from "react"
import { PlanningTabs } from "@/components/planning/PlanningTabs"
import { PlanningHalo } from "@/components/planning/PlanningHalo"
import { PullToRefresh } from "@/components/layout/PullToRefresh"
import { RequireAuth } from "@/components/auth/RequireAuth"
import { NAVIGATION_2 } from "@/lib/navigation2"
import { FournisseurMenuPlanning } from "@/components/navigation2/MenuPlanning"

export default function PlanningLayout({ children }: { children: React.ReactNode }) {
  const contenu = (
    <div className="relative">
      <PullToRefresh />
      <PlanningHalo />
      {/* Agencement v18 (A1, A2, R6) : l'en-tête « Planning » et les plannings, au-dessus de toute
          page de la section ; puis toute la zone de contenu, à la marge de la zone. */}
      <Suspense fallback={null}><PlanningTabs /></Suspense>
      <main className="relative px-[var(--marge-page)] pb-16">
        {children}
      </main>
    </div>
  )
  // Navigation 2.0 (E2) : la page pose sa période dans le menu « … » de l'en-tête.
  return <RequireAuth>{NAVIGATION_2 ? <FournisseurMenuPlanning>{contenu}</FournisseurMenuPlanning> : contenu}</RequireAuth>
}

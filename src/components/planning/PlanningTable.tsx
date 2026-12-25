"use client"

import { Fragment, useState, type ReactNode } from "react"
import { User, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { currentSundayStr, fdShort, getAnnee, getMois, moisName } from "@/lib/planning/utils"
import { useFiltreNom } from "./BarreDeGrille"
import { EtatVide } from "@/components/layout/EtatVide"

interface PlanningTableProps {
  /** cols[0] est la colonne date */
  cols: string[]
  /** row[0] est la date au format YYYY-MM-DD */
  rows: string[][]
  color: string
  /** Badge optionnel à côté de la date (ex. Sainte Cène) */
  dateBadge?: (row: string[], allRows: string[][]) => ReactNode
  minWidth?: number
  /** Regroupement (séparateurs desktop + puces mobile). Défaut : par mois */
  groupBy?: "month" | "year"
}

/**
 * Tableau de planning : table classique sur desktop, cartes par date sur
 * mobile. Champ « mon prénom » (mémorisé sur l'appareil) qui surligne les
 * cellules correspondantes, avec filtre « Mes dates ».
 */
export function PlanningTable({ cols, rows, color, dateBadge, minWidth = 480, groupBy = "month" }: PlanningTableProps) {
  const { t, i18n } = useTranslation()
  const sun = currentSundayStr()
  // Le prénom (mémorisé sur l'appareil, prérempli depuis le profil) et « Mes dates » : le même
  // code que la rangée des grilles (`useFiltreNom`).
  const filtre = useFiltreNom()
  const [mobileGroup, setMobileGroup] = useState<number | null>(null)

  // Clé de regroupement (mois ou année) + libellé associé (mois localisé)
  const groupKey = (dateStr: string) => (groupBy === "year" ? getAnnee(dateStr) : getMois(dateStr))
  const groupLabel = (key: number) => (groupBy === "year" ? String(key) : moisName(key, i18n.language))

  const matchCell = filtre.estMoi
  const matchRow = (row: string[]) => row.slice(1).some(matchCell)

  const displayed = filtre.mesDates && filtre.aUnNom ? rows.filter(matchRow) : rows

  // Séparateurs (table desktop) : par mois ou par année
  const withSep: { row: string[]; sep: string | null }[] = []
  let lk: number | null = null
  for (const row of displayed) {
    const key = groupKey(row[0])
    withSep.push({ row, sep: key !== lk ? groupLabel(key) : null })
    lk = key
  }

  // ── Mobile : affichage par groupe (puces, comme les trimestres) ──
  const groupsInRows = [...new Set(rows.map((r) => groupKey(r[0])))]
  const currentKey = groupBy === "year" ? new Date().getFullYear() : new Date().getMonth() + 1
  const defaultGroup = groupsInRows.includes(currentKey) ? currentKey : groupsInRows[0]
  const activeGroup = mobileGroup !== null && groupsInRows.includes(mobileGroup) ? mobileGroup : defaultGroup
  const mobileRows = displayed.filter((r) => groupKey(r[0]) === activeGroup)

  return (
    <div className="space-y-3">
      {/* ── Mon prénom + filtre Mes dates ── */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-[220px]">
          <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={filtre.nom}
            onChange={(e) => filtre.changerNom(e.target.value)}
            placeholder={t("planning.table.myName")}
            className="w-full h-10 sm:h-8 pl-8 pr-8 rounded-full border border-transparent bg-secondary text-foreground text-[16px] sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
          {filtre.nom && (
            <button
              onClick={filtre.effacer}
              className="absolute right-0 top-1/2 -translate-y-1/2 p-2.5 text-muted-foreground hover:text-foreground active:text-foreground"
              aria-label={t("planning.table.clear")}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        {filtre.aUnNom && (
          <button
            onClick={filtre.basculerMesDates}
            className={`h-10 sm:h-8 px-3 rounded-full text-sm font-semibold transition-[background-color,color,transform] duration-150 active:scale-[.96] cursor-pointer ${
              filtre.mesDates ? "text-white" : "bg-secondary text-muted-foreground hover:text-foreground"
            }`}
            style={filtre.mesDates ? { background: color } : undefined}
          >
            {t("planning.table.myDates")}
          </button>
        )}
      </div>

      {/* ── Table (desktop / tablette) ── */}
      <div className="hidden sm:block overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm border-collapse" style={{ minWidth }}>
          <thead>
            <tr style={{ background: color }} className="text-white">
              {cols.map((c) => (
                <th key={c} className="px-3 py-2.5 text-left text-xs font-semibold whitespace-nowrap">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayed.length === 0 && (
              <tr><td colSpan={cols.length} className="px-4 py-8 text-center text-sm text-muted-foreground">{t("planning.table.noData")}</td></tr>
            )}
            {withSep.map(({ row, sep }) => {
              const isThis = row[0] === sun
              const mine = matchRow(row)
              return (
                <Fragment key={row[0]}>
                  {sep && (
                    <tr style={{ background: `${color}15` }}>
                      <td colSpan={cols.length} className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider" style={{ color }}>
                        {sep}
                      </td>
                    </tr>
                  )}
                  <tr
                    className={`border-t border-border transition-colors ${!isThis ? "hover:bg-secondary/50" : ""}`}
                    style={{
                      background: isThis ? `${color}1a` : mine ? `${color}0d` : undefined,
                      boxShadow: mine ? `inset 3px 0 0 ${color}` : undefined,
                    }}
                  >
                    <td className="w-[100px] px-3 py-2 font-semibold whitespace-nowrap" style={{ color }}>
                      <div>{isThis ? (
                        <span className="inline-block text-xs font-bold px-1.5 py-0.5 rounded text-white mt-0.5" style={{ background: color }}>{t("planning.table.thisWeek")}</span>
                      ) : fdShort(row[0])}</div>
                      {dateBadge?.(row, rows)}
                    </td>
                    {row.slice(1).map((cell, ci) => (
                      <td
                        key={ci}
                        className={`px-3 py-2 ${matchCell(cell) ? "font-bold" : "text-foreground"}`}
                        style={matchCell(cell) ? { color } : undefined}
                      >
                        {cell || "—"}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* ── Cartes par date (téléphone) — un mois à la fois ── */}
      <div className="sm:hidden space-y-2.5">
        {groupsInRows.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
            {groupsInRows.map((g) => (
              <button
                key={g}
                onClick={() => setMobileGroup(g)}
                className={`relative flex-shrink-0 px-3 py-2 rounded-full text-xs font-semibold border transition-all duration-150 cursor-pointer after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] ${
                  g === activeGroup ? "text-white border-transparent" : "bg-card border-border text-muted-foreground"
                }`}
                style={g === activeGroup ? { background: color, borderColor: color } : undefined}
              >
                {groupLabel(g)}
              </button>
            ))}
          </div>
        )}
        {mobileRows.length === 0 && (
          <EtatVide compact surGris>{t("planning.table.noData")}</EtatVide>
        )}
        {mobileRows.map((row) => {
          const isThis = row[0] === sun
          const mine = matchRow(row)
          return (
            <Fragment key={row[0]}>
              <div
                className="border border-transparent dark:border-0 carte-groupe overflow-hidden"
                style={{
                  ...(isThis ? { borderColor: color, borderWidth: 1 } : null),
                  boxShadow: mine ? `inset 3px 0 0 ${color}` : isThis ? "none" : undefined,
                }}
              >
                <div
                  className="px-3.5 py-2 flex items-center gap-2 flex-wrap"
                  style={{ background: isThis ? `${color}1a` : `${color}0d` }}
                >
                  <span className="text-sm font-bold" style={{ color }}>{fdShort(row[0])}</span>
                  {isThis && (
                    <span className="text-xs font-bold px-1.5 py-0.5 rounded text-white" style={{ background: color }}>
                      Cette semaine
                    </span>
                  )}
                  {dateBadge?.(row, rows)}
                </div>
                <div className="px-3.5 py-2.5 space-y-1">
                  {row.slice(1).map((cell, ci) =>
                    cell ? (
                      <div key={ci} className="flex items-baseline gap-2 text-sm">
                        <span className="w-24 shrink-0 text-xs text-muted-foreground">{cols[ci + 1]}</span>
                        <span
                          className={`min-w-0 ${matchCell(cell) ? "font-bold" : "text-foreground"}`}
                          style={matchCell(cell) ? { color } : undefined}
                        >
                          {cell}
                        </span>
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}

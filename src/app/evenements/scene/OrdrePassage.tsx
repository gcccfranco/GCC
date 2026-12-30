"use client"

// Volet « Programme {nom} » : l'ordre de passage du jour J, numéroté, sans
// horaire ni durée (la brochure, digitalisée). La coordination ajoute,
// modifie, retire et réordonne (glisser-déposer, comme les setlists). Retirer passe par la
// confirmation du site (Pâques · Noël, P7 : plus de fenêtre du navigateur dans la scène).

import { langueCourte } from "@/lib/utils/formatDate";
import { useRef, useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"
import { DndContext, closestCenter, type DragEndEvent } from "@dnd-kit/core"
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVertical } from "lucide-react"
import { useDefaultSensors } from "@/lib/dnd/sensors"
import { PLANNING_COLORS } from "@/lib/serviceColors"
import { QUI, QUOI, type Passage } from "@/types/programme"
import { estQuiLibre, libelleQui, normaliserQui } from "@/lib/fetes/qui"
import { nouvelIdPassage } from "@/lib/fetes/passages"
import { Button } from "@/components/ui/button"
import { ChampSelect } from "@/components/ui/champ-select"
import { Input } from "@/components/ui/input"
import { useConfirmer } from "@/components/layout/Confirmer"
import { PassageBoutons, PassageContenu, type DetailFete } from "./PassageDetail"
import { styleTexteService } from "@/lib/couleurSombre"

const COLOR = PLANNING_COLORS.scene

/** Cases « Qui » (un ou plusieurs) de l'ordre de passage. Une valeur retirée de la liste (敬拜团,
 *  Jeunes, Chorale) encore présente dans le passage reste affichée, cochée et grisée « retiré », pour
 *  que la coordination la décoche ; elle n'est plus proposée à un nouveau passage (CF3). */
export function QuiChecklist({ value, onChange }: { value: string[]; onChange: (qui: string[]) => void }) {
  const { t, i18n } = useTranslation()
  const langue = langueCourte(i18n.language)
  const retires = value.filter((q) => !(QUI as readonly string[]).includes(q) && !estQuiLibre(q))
  const libre = value.find(estQuiLibre)
  const [autre, setAutre] = useState(libre !== undefined)
  const [texte, setTexte] = useState(libre ?? "")
  const emet = (base: string[], a: boolean, tx: string) => {
    const n = a ? normaliserQui(tx) : ""
    onChange(n && !base.includes(n) ? [...base, n] : base)
  }
  const sansLibre = value.filter((q) => !estQuiLibre(q))
  return (
    <fieldset className="space-y-1">
      <legend className="text-xs font-semibold">{t("planning.programme.qui")}</legend>
      <div className="flex flex-wrap gap-2">
        {[...QUI, ...retires].map((q) => {
          const checked = value.includes(q)
          const retire = retires.includes(q)
          return (
            <label key={q} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${checked ? "texte-service" : "bg-background border-border text-muted-foreground"} ${retire ? "opacity-60" : ""}`}
              style={checked ? { background: `${PLANNING_COLORS.scene}15`, borderColor: PLANNING_COLORS.scene, ...styleTexteService(PLANNING_COLORS.scene) } : undefined}>
              <input type="checkbox" className="h-3.5 w-3.5" checked={checked}
                onChange={() => onChange(checked ? value.filter((x) => x !== q) : [...value, q])} />
              {libelleQui(q, langue)}
              {retire && <span className="font-normal"> · {t("planning.programme.quiRetire")}</span>}
            </label>
          )
        })}
        <label className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${autre ? "texte-service" : "bg-background border-border text-muted-foreground"}`}
          style={autre ? { background: `${PLANNING_COLORS.scene}15`, borderColor: PLANNING_COLORS.scene, ...styleTexteService(PLANNING_COLORS.scene) } : undefined}>
          <input type="checkbox" className="h-3.5 w-3.5" checked={autre}
            onChange={() => { setAutre(!autre); emet(sansLibre, !autre, texte) }} />
          {t("planning.programme.quiAutre")}
        </label>
      </div>
      {autre && (
        <Input className="h-11 rounded-xl" value={texte} maxLength={40} aria-label={t("planning.programme.quiAutreChamp")}
          placeholder={t("planning.programme.quiAutreChamp")}
          onChange={(e) => { setTexte(e.target.value); emet(sansLibre, true, e.target.value) }} />
      )}
    </fieldset>
  )
}

function PassageForm({ title, initial, occupe, onSubmit, onCancel }: {
  title: string
  initial: Passage
  /** Un autre enregistrement de l'ordre est en cours. */
  occupe: boolean
  /** Une chaîne : le message à montrer, la saisie reste. */
  onSubmit: (p: Passage) => Promise<string | void>
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const [v, setV] = useState<Passage>(initial)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (v.qui.length === 0) { setError(t("planning.programme.needQui")); return }
    setBusy(true); setError("")
    try { setError((await onSubmit({ ...v, titre: v.titre.trim() })) || "") } catch { setError(t("planning.programme.error")) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="carte-groupe p-4 space-y-3" aria-labelledby="passage-form-title">
      <h3 id="passage-form-title" className="text-sm font-bold">{title}</h3>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="space-y-1">
        <label htmlFor="passage-titre" className="text-xs font-semibold">{t("planning.programme.titre")}</label>
        <Input id="passage-titre" value={v.titre} maxLength={80} placeholder={t("planning.programme.titreHint")} onChange={(e) => setV({ ...v, titre: e.target.value })} required />
      </div>
      <div className="space-y-1">
        <label htmlFor="passage-quoi" className="text-xs font-semibold">{t("planning.programme.quoi")}</label>
        <ChampSelect id="passage-quoi" value={v.quoi} onChange={(e) => setV({ ...v, quoi: e.target.value })}>
          {QUOI.map((q) => <option key={q} value={q}>{q}</option>)}
        </ChampSelect>
      </div>
      <QuiChecklist value={v.qui} onChange={(qui) => setV({ ...v, qui })} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || occupe} style={{ background: COLOR }}>{t("planning.programme.save")}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>{t("planning.programme.cancel")}</Button>
      </div>
    </form>
  )
}

function Row({ id, index, passage, canEdit, occupe, detail, mien, onEdit, onRemove }: {
  id: string; index: number; passage: Passage; canEdit: boolean; occupe: boolean; detail?: DetailFete; mien: boolean; onEdit: () => void; onRemove: () => void
}) {
  const { t, i18n } = useTranslation()
  const langue = langueCourte(i18n.language)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !canEdit || occupe })
  return (
    <li ref={setNodeRef} data-mien={mien ? "oui" : undefined}
      className={`px-4 py-3 grid grid-cols-[2rem_1fr_auto] gap-x-3 gap-y-2 ${canEdit ? "items-center" : "items-start"} bg-card ${isDragging ? "shadow-lg relative z-10" : ""} ${mien ? "border-l-4 shadow-md relative z-[1]" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition, ...(mien ? { borderLeftColor: COLOR } : {}) }}>
      <span className="text-lg font-extrabold tabular-nums text-center texte-service" style={styleTexteService(COLOR)}>{index + 1}</span>
      <div className="min-w-0">
        <p className="font-semibold">{passage.titre}</p>
        <div className="flex flex-wrap gap-1 mt-1">
          <span className="inline-block text-xs px-2 py-0.5 rounded-full font-medium texte-service" style={{ background: `${COLOR}18`, ...styleTexteService(COLOR) }}>{passage.quoi}</span>
          {passage.qui.map((q) => <span key={q} className="inline-block text-xs px-2 py-0.5 rounded-full bg-secondary">{libelleQui(q, langue)}</span>)}
          {mien && <span className="inline-block text-xs px-2 py-0.5 rounded-full font-semibold text-white" style={{ background: COLOR }}>{t("planning.fete.leMien")}</span>}
        </div>
        {detail && <PassageContenu passage={passage} d={detail} />}
        {detail && !canEdit && <div className="mt-2 md:hidden print:hidden [&>div>*]:w-full"><PassageBoutons passage={passage} d={detail} /></div>}
      </div>
      {detail && !canEdit && <div className="hidden md:block print:hidden"><PassageBoutons passage={passage} d={detail} /></div>}
      {canEdit && (
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" disabled={occupe} onClick={onEdit}>{t("planning.programme.edit")}</Button>
          <Button size="sm" variant="ghost" className="text-destructive" disabled={occupe} onClick={onRemove}>{t("planning.programme.remove")}</Button>
          <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} disabled={occupe} aria-label={t("planning.programme.move")}
            className="p-2 rounded-md text-muted-foreground hover:text-foreground cursor-grab touch-none disabled:opacity-45">
            <GripVertical className="h-4 w-4" />
          </button>
        </div>
      )}
    </li>
  )
}

/** Le même passage après une relecture : par son identifiant, à défaut (passages d'avant CF1) par son contenu. */
const memePassage = (a: Passage, b: Passage) => (a.id || b.id ? a.id === b.id : JSON.stringify(a) === JSON.stringify(b))

export function OrdrePassage({ passages, canEdit, onSave, detail, seulementMiens }: {
  passages: Passage[]
  canEdit: boolean
  /** Les chants, musiques et danses de chaque passage, et les boutons de saisie (chants des fêtes, CF6, CF7). */
  detail?: DetailFete
  /** « Le mien » (CF8) : seuls les passages à moi, numéros d'origine conservés. */
  seulementMiens?: boolean
  /** `false` : rien n'a été écrit (ordre modifié entre-temps, D20) ; le formulaire reste ouvert, la saisie gardée. */
  onSave: (passages: Passage[]) => Promise<boolean | void>
}) {
  const { t } = useTranslation()
  const sensors = useDefaultSensors()
  const confirmer = useConfirmer()
  // Le passage qu'on modifie, pas sa place : la liste peut changer pendant la saisie. `cle` : un formulaire neuf par ouverture.
  const [editing, setEditing] = useState<{ passage: Passage | null; cle: number } | null>(null)
  const ouvrir = (passage: Passage | null) => setEditing((e) => ({ passage, cle: (e?.cle ?? 0) + 1 }))
  // Un seul enregistrement à la fois : un second partirait de l'ordre d'avant le premier.
  const [occupe, setOccupe] = useState(false)
  const enCours = useRef(false)
  const ids = passages.map((_, i) => `passage-${i}`)

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    void enregistrer(arrayMove(passages, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  async function enregistrer(next: Passage[]): Promise<boolean> {
    if (enCours.current) return false
    enCours.current = true
    setOccupe(true)
    try {
      return (await onSave(next)) !== false
    } finally {
      enCours.current = false
      setOccupe(false)
    }
  }

  async function submit(p: Passage): Promise<string | void> {
    if (!editing) return
    const { passage } = editing
    if (passage && !passages.some((x) => memePassage(x, passage))) return t("planning.fete.passageRetire")
    // Un passage reçoit son identifiant à sa création (CF1) ; modifier garde l'identifiant et les médias.
    const next = !passage ? [...passages, { ...p, id: p.id ?? nouvelIdPassage() }] : passages.map((x) => (memePassage(x, passage) ? p : x))
    if (!(await enregistrer(next))) return
    setEditing(null)
  }

  async function remove(i: number) {
    const oui = await confirmer({
      titre: t("planning.programme.confirmRemovePassage"),
      texte: passages[i].titre,
      action: t("planning.programme.remove"),
      destructif: true,
    })
    if (!oui) return
    if (await enregistrer(passages.filter((_, j) => j !== i))) setEditing((e) => (e?.passage && memePassage(e.passage, passages[i]) ? null : e))
  }

  return (
    <div className="space-y-4">
      {canEdit && !editing && (
        <div className="flex justify-end">
          <Button size="sm" style={{ background: COLOR }} disabled={occupe} onClick={() => ouvrir(null)}>{t("planning.programme.addPassage")}</Button>
        </div>
      )}
      {editing && (
        <PassageForm
          key={editing.cle}
          title={!editing.passage ? t("planning.programme.newPassage") : t("planning.programme.editPassage")}
          initial={editing.passage ?? { quoi: "Chant", qui: [], titre: "" }}
          occupe={occupe}
          onSubmit={submit}
          onCancel={() => setEditing(null)}
        />
      )}
      <section className="carte-groupe overflow-hidden">
        <h3 className="px-4 py-2.5 text-sm font-semibold text-white" style={{ background: COLOR }}>{t("planning.programme.ordreTitle")}</h3>
        {passages.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">{t("planning.programme.noPassage")}</p>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="divide-y divide-border" aria-label={t("planning.programme.ordreTitle")}>
              {passages.map((p, i) => {
                const mien = !!detail?.droits?.find((d) => d.id === p.id)?.mien
                if (seulementMiens && !mien) return null
                return (
                  <Row key={ids[i]} id={ids[i]} index={i} passage={p} canEdit={canEdit} occupe={occupe} detail={detail} mien={mien}
                    onEdit={() => ouvrir(p)} onRemove={() => remove(i)} />
                )
              })}
            </ol>
          </SortableContext>
        </DndContext>
      </section>
    </div>
  )
}

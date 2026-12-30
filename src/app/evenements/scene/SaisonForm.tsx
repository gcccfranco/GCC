"use client"

// Carte « Mettre en place la saison » (lot U1, docs/spec-scene-saison.md) :
// ouverture et fermeture, jours réservables, plages horaires, durée d'un
// créneau, qui peut réserver. Enregistrement à chaque changement, comme
// l'éditeur de setlist ; une erreur s'affiche sous le champ et rien n'est écrit.
// Pâques · Noël, P7 (Q8, Q19) : le jour J en tête (calculé pour la fête, modifiable), les aides
// (premier jour réservable, fin, créneaux par jour) et le refus d'une période qui croise celle
// de l'autre fête (`autre`) ; `onErreur` dit à l'écran si une erreur bloque « Lancer ».
// P9 (Q22) : `seul` ne montre qu'un réglage, pour la feuille ouverte depuis le résumé du téléphone.

import { useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react"
import { useTranslation } from "react-i18next"
import { Plus } from "lucide-react"
import {
  DATE, erreursSaison, FAMILLES, famillesDe, joursDes, joursReservables, ORDRE_JOURS, PLAGES_DEFAUT,
  quiDesFamilles, saisonDe, triPlages, type Famille, type Saison,
} from "@/lib/scene/saison"
import type { Plage, Programme } from "@/types/programme"
import { Button } from "@/components/ui/button"
import { ChampSelect } from "@/components/ui/champ-select"
import { Input } from "@/components/ui/input"
import { jourEnLettres } from "./libelles"

type Champ = "jourJ" | "dates" | "jours" | "plages" | "qui"
export type SaisonPatch = Partial<Pick<Programme, "jourJ" | "debut" | "fin" | "plages" | "quiAutorises">>

/** Un réglage seul (P9, une feuille du téléphone) ; les jours et les plages vont ensemble. */
export type ReglageSeul = "jourJ" | "dates" | "joursPlages" | "qui"

/** « Terminé » de la feuille du téléphone : enregistre la plage en cours d'édition, sauf une nouvelle plage laissée intacte ; faux si elle est refusée. */
export type SaisonFormHandle = { terminer: () => boolean }

/** La période de réservation de l'édition de l'autre fête (Q8), et son titre pour l'erreur. */
export type AutreFete = { debut: string; fin: string; titre: string }

/** Les champs de la saison qui ont changé par rapport à ce qui est en base. */
function difference(avant: Saison, apres: Saison): SaisonPatch {
  const patch: SaisonPatch = {}
  if (apres.debut !== avant.debut) patch.debut = apres.debut
  if (apres.fin !== avant.fin) patch.fin = apres.fin
  if (JSON.stringify(apres.plages) !== JSON.stringify(avant.plages)) patch.plages = apres.plages
  if (JSON.stringify(apres.quiAutorises) !== JSON.stringify(avant.quiAutorises)) patch.quiAutorises = apres.quiAutorises
  return patch
}

/** Bouton à bascule, neutre ou en encre (comme les pilules de la planche). */
function Pilule({ actif, onClick, children }: { actif: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={actif}
      onClick={onClick}
      className={`h-8 px-3 rounded-full text-sm font-semibold whitespace-nowrap transition-colors duration-150 active:scale-[.97] ${
        actif ? "bg-foreground text-background" : "bg-secondary text-foreground/80 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  )
}

/** Un réglage : son titre, ses commandes, l'aide et l'erreur dessous. */
function Reglage({ titre, aide, erreurs, children }: { titre: string; aide?: string; erreurs?: string[]; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} className="space-y-1.5">
      <p id={id} className="text-sm font-semibold text-muted-foreground">{titre}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
      {aide && <p className="text-xs text-muted-foreground">{aide}</p>}
      {erreurs?.map((e) => <p key={e} role="alert" className="text-sm text-destructive">{e}</p>)}
    </div>
  )
}

const pastille = "h-9 inline-flex items-center gap-1.5 rounded-full bg-secondary px-3.5 text-sm font-semibold whitespace-nowrap"

/** « du jeudi 1er octobre » en toutes lettres, comme la planche ; le champ date
 *  natif, transparent, couvre la pastille : un clic ouvre le sélecteur du système. */
function DatePastille({ prefixe, label, value, max, avecAnnee = false, onChange }: {
  prefixe?: string
  label: string
  value: string
  max?: string
  /** « dimanche 28 mars 2027 » (le jour J) plutôt que « dimanche 28 mars ». */
  avecAnnee?: boolean
  onChange: (value: string) => void
}) {
  const { i18n } = useTranslation()
  const ref = useRef<HTMLInputElement>(null)
  const date = DATE.test(value) ? jourEnLettres(value, i18n.language) : "…"
  const texte = avecAnnee && DATE.test(value)
    ? (i18n.language === "zh-CN" ? `${value.slice(0, 4)}年${date}` : `${date} ${value.slice(0, 4)}`)
    : date
  return (
    <label className={`${pastille} relative cursor-pointer focus-within:ring-2 focus-within:ring-ring`}>
      <span aria-hidden>{prefixe ? `${prefixe} ${texte}` : texte}</span>
      <input
        ref={ref} type="date" aria-label={label} value={value} max={max}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        // showPicker : Chrome n'ouvre sinon le calendrier que sur son icône.
        onClick={() => { try { ref.current?.showPicker() } catch { /* sélecteur déjà ouvert ou indisponible */ } }}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

export function SaisonForm({ programme, onSave, jourJCalcule, autre, onErreur, seul, ref }: {
  programme: Programme
  /** Écrit les champs changés (updateMask), puis recharge la page ; ne rejette
   *  jamais (un échec d'écriture s'affiche en haut de l'écran de la saison) : `false`, rien n'est écrit. */
  onSave: (patch: SaisonPatch) => Promise<boolean>
  /** Le jour J calculé pour la fête (Q3) et son nom : l'aide « Calculé pour Pâques ; modifiable. ». */
  jourJCalcule?: { date: string; fete: string }
  autre?: AutreFete
  /** Vrai tant qu'une erreur s'affiche (rien n'est écrit) : « Lancer » attend. */
  onErreur?: (erreur: boolean) => void
  /** Ce réglage seul, sans la carte autour (P9). */
  seul?: ReglageSeul
  ref?: Ref<SaisonFormHandle>
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  // La saison montrée est celle du programme, sauf le temps d'une erreur (rien
  // n'est écrit) ou d'une écriture : une copie gardée plus longtemps resterait
  // périmée quand le programme change ailleurs (jour J, autre coordinateur) et
  // repartirait en base au réglage suivant.
  const [local, setLocal] = useState<Saison | null>(null)
  const s = local ?? saisonDe(programme)
  const [erreur, setErreur] = useState<{ champ: Champ; textes: string[] } | null>(null)
  const [editeur, setEditeur] = useState<{ index: number | null; plage: Plage } | null>(null)
  // Le jour J montré : celui du programme, sauf le temps d'une erreur ou d'une écriture.
  const [jourJLocal, setJourJLocal] = useState<string | null>(null)
  const jourJ = jourJLocal ?? programme.jourJ
  // Deux réglages rapprochés : le second se compare à ce qui vient d'être envoyé, pas au programme lu avant (revenir en
  // arrière doit s'écrire), et part après le premier.
  const envoye = useRef<SaisonPatch>({})
  const file = useRef<Promise<unknown>>(Promise.resolve())
  const enVol = useRef(0)
  const tour = useRef(0)
  // Un échec abandonne les réglages déjà en file : ils partaient de ce qui n'a pas été écrit.
  const echecs = useRef(0)

  useEffect(() => { onErreur?.(erreur !== null) }, [erreur, onErreur])

  const jourCourt = (j: number) => t(`planning.saison.jourCourt.${j}`)
  const montrer = (r: ReglageSeul) => !seul || seul === r
  const erreursDe = (champ: Champ) => (erreur?.champ === champ ? erreur.textes : undefined)
  const verifier = (next: Saison, jj = jourJ) => erreursSaison(next, jj, autre).map((c) =>
    t(`planning.saison.erreurs.${c}`, autre ? { edition: autre.titre, date: jourEnLettres(autre.fin, lang) } : {}))

  /** Le jour J : vérifié avec la saison qu'il donne (la fermeture par défaut le suit). */
  function changerJourJ(v: string) {
    if (!DATE.test(v)) { tour.current++; setJourJLocal(v); return }
    soumettre(local, v, "jourJ")
  }

  /** Affiche `next` ; s'il est valable, écrit ce qui a changé, sinon montre l'erreur sous le champ. */
  function appliquer(next: Saison, champ: Champ) {
    soumettre(next, null, champ)
  }

  /** La saison et le jour J montrés se vérifient et s'écrivent ensemble : un réglage refusé plus tôt, redevenu valable
   *  avec celui-ci, part avec lui. `saison` nulle : celle du programme ; `v` nul : le jour J ne change pas. */
  function soumettre(saison: Saison | null, v: string | null, champ: Champ) {
    const moi = ++tour.current
    const base = { ...programme, ...envoye.current }
    const jourJMontre = DATE.test(jourJ) ? jourJ : base.jourJ
    const jj = v ?? jourJMontre
    // Une fermeture laissée par défaut suit le jour J.
    const finSuit = saison && base.fin === undefined && saison.fin === saisonDe({ ...base, jourJ: jourJMontre }).fin
    const defaut = saisonDe({ ...base, jourJ: jj })
    const next = !saison ? defaut : finSuit ? { ...saison, fin: defaut.fin } : saison
    setLocal(next)
    if (v !== null) setJourJLocal(v)
    const textes = verifier(next, jj)
    if (textes.length > 0) {
      // La même erreur qu'avant reste sous le champ qui l'a causée.
      setErreur((e) => (e && e.textes.join() === textes.join() ? e : { champ, textes }))
      return
    }
    setErreur(null)
    const patch: SaisonPatch = { ...difference(defaut, next), ...(jj !== base.jourJ && { jourJ: jj }) }
    // On revient au programme, sauf si un autre réglage a suivi entre-temps.
    const revenir = () => { if (tour.current === moi) { setLocal(null); setJourJLocal(null) } }
    if (Object.keys(patch).length === 0) { if (enVol.current === 0) revenir(); return }
    envoye.current = { ...envoye.current, ...patch }
    enVol.current++
    const serie = echecs.current
    // Écrit puis relu (un échec se dit en haut de l'écran).
    file.current = file.current.then(() => serie === echecs.current && onSave(patch).catch(() => false)).then((ecrit) => {
      if (!ecrit && serie === echecs.current) { echecs.current++; envoye.current = {} }
      if (--enVol.current === 0) envoye.current = {}
      revenir()
    })
  }

  /** Cocher un jour lui donne une plage (celle du jour coché avant) ; décocher retire ses plages. */
  function basculerJour(j: number) {
    // Les plages changent de rang : une plage en cours de modification n'est plus la même.
    if (editeur?.index != null) setEditeur(null)
    if (s.jours.includes(j)) {
      appliquer({ ...s, jours: s.jours.filter((x) => x !== j), plages: s.plages.filter((p) => p.jour !== j) }, "jours")
      return
    }
    const modele = s.plages.at(-1) ?? PLAGES_DEFAUT[0]
    const plages = triPlages([...s.plages, { jour: j, debut: modele.debut, fin: modele.fin }])
    appliquer({ ...s, jours: ORDRE_JOURS.filter((x) => x === j || s.jours.includes(x)), plages }, "jours")
  }

  function validerPlage() {
    if (!editeur) return true
    const plages = triPlages(editeur.index === null
      ? [...s.plages, editeur.plage]
      : s.plages.map((p, i) => (i === editeur.index ? editeur.plage : p)))
    const next = { ...s, plages, jours: joursDes(plages) }
    const dejaLa = verifier(s)
    const textes = verifier(next).filter((x) => !dejaLa.includes(x))
    // Plage refusée : l'éditeur reste ouvert sur elle, rien ne bouge.
    if (textes.length > 0) { setErreur({ champ: "plages", textes }); return false }
    setEditeur(null)
    appliquer(next, "plages")
    return true
  }

  /** « Terminé » : comme « OK », sauf une nouvelle plage restée telle que « + Plage » l'a proposée, oubliée. */
  function terminer() {
    const proposee = s.plages.at(-1) ?? PLAGES_DEFAUT[0]
    if (editeur?.index === null && editeur.plage.jour === proposee.jour && editeur.plage.debut === proposee.debut && editeur.plage.fin === proposee.fin) {
      setEditeur(null)
      return true
    }
    return validerPlage()
  }

  useImperativeHandle(ref, () => ({ terminer }))

  function retirerPlage() {
    if (editeur?.index == null) return
    const index = editeur.index
    setEditeur(null)
    // Le jour reste coché : s'il n'a plus de plage, l'erreur le dit et rien n'est écrit.
    appliquer({ ...s, plages: s.plages.filter((_, i) => i !== index) }, "plages")
  }

  const familles = famillesDe(s.quiAutorises)
  function basculerFamille(f: Famille) {
    const next = familles.includes(f) ? familles.filter((x) => x !== f) : [...familles, f]
    appliquer({ ...s, quiAutorises: quiDesFamilles(next) }, "qui")
  }

  // Les aides (Q19) : premier jour réservable et fin. La durée d'un créneau est sortie (docs/spec-salles.md, AR22).
  const jours = joursReservables(s, jourJ)
  const finParDefaut = programme.fin === undefined && s.fin === saisonDe(programme).fin
  const aideDates = jours.length === 0 ? undefined : [
    t("planning.gestion.premierJour", { date: jourEnLettres(jours[0], lang) }),
    finParDefaut ? t("planning.gestion.finParDefaut") : t("planning.gestion.dernierJour", { date: jourEnLettres(jours.at(-1)!, lang) }),
  ].join(" ")

  return (
    <section aria-label={t("planning.saison.carte")} className={seul ? "space-y-4" : "carte-groupe p-5 space-y-4"}>

      {montrer("jourJ") && <Reglage
        titre={t("planning.gestion.jourJ")}
        aide={jourJCalcule && jourJ === jourJCalcule.date ? t("planning.gestion.jourJCalcule", { fete: jourJCalcule.fete }) : undefined}
        erreurs={erreursDe("jourJ")}
      >
        <DatePastille label={t("planning.gestion.choisirJourJ")} value={jourJ} avecAnnee onChange={changerJourJ} />
      </Reglage>}

      {montrer("dates") && <Reglage titre={t("planning.saison.periode")} aide={aideDates} erreurs={erreursDe("dates")}>
        <DatePastille prefixe={t("planning.saison.du")} label={t("planning.saison.ouverture")} value={s.debut} max={jourJ}
          onChange={(debut) => appliquer({ ...s, debut }, "dates")} />
        <DatePastille prefixe={t("planning.saison.au")} label={t("planning.saison.fermeture")} value={s.fin}
          onChange={(fin) => appliquer({ ...s, fin }, "dates")} />
      </Reglage>}

      {montrer("joursPlages") && <Reglage titre={t("planning.saison.jours")} erreurs={erreursDe("jours")}>
        {ORDRE_JOURS.map((j) => (
          <Pilule key={j} actif={s.jours.includes(j)} onClick={() => basculerJour(j)}>{jourCourt(j)}</Pilule>
        ))}
      </Reglage>}

      {montrer("joursPlages") && <Reglage titre={t("planning.saison.plages")} erreurs={erreursDe("plages")}>
        {s.plages.map((p, i) => (
          <button key={`${p.jour}-${p.debut}-${i}`} type="button" className={pastille} aria-expanded={editeur?.index === i}
            onClick={() => setEditeur(editeur?.index === i ? null : { index: i, plage: p })}>
            {jourCourt(p.jour)} {p.debut} – {p.fin}
          </button>
        ))}
        <button type="button" aria-label={t("planning.saison.ajouterPlage")} aria-expanded={editeur?.index === null}
          className="h-[30px] self-center inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 text-sm font-semibold"
          onClick={() => setEditeur({ index: null, plage: { ...(s.plages.at(-1) ?? PLAGES_DEFAUT[0]) } })}>
          <Plus className="h-3.5 w-3.5" aria-hidden /> {t("planning.saison.plage")}
        </button>
        {editeur && (
          <div className="basis-full mt-1 flex flex-wrap items-end gap-2 rounded-xl border border-border p-3">
            <label className="space-y-1 text-xs font-semibold">
              <span className="block">{t("planning.saison.jour")}</span>
              <ChampSelect aria-label={t("planning.saison.jourPlage")} value={editeur.plage.jour}
                onChange={(e) => setEditeur({ ...editeur, plage: { ...editeur.plage, jour: Number(e.target.value) } })}>
                {ORDRE_JOURS.map((j) => <option key={j} value={j}>{jourCourt(j)}</option>)}
              </ChampSelect>
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span className="block">{t("planning.programme.debut")}</span>
              <Input type="time" step={900} aria-label={t("planning.saison.debutPlage")} value={editeur.plage.debut} className="w-32"
                onChange={(e) => setEditeur({ ...editeur, plage: { ...editeur.plage, debut: e.target.value } })} />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span className="block">{t("planning.programme.fin")}</span>
              <Input type="time" step={900} aria-label={t("planning.saison.finPlage")} value={editeur.plage.fin} className="w-32"
                onChange={(e) => setEditeur({ ...editeur, plage: { ...editeur.plage, fin: e.target.value } })} />
            </label>
            <div className="flex gap-1">
              <Button type="button" size="sm" onClick={validerPlage}>{t("planning.saison.validerPlage")}</Button>
              {editeur.index !== null && (
                <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={retirerPlage}>{t("planning.saison.retirerPlage")}</Button>
              )}
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditeur(null)}>{t("planning.saison.annuler")}</Button>
            </div>
          </div>
        )}
      </Reglage>}

      {montrer("qui") && <Reglage titre={t("planning.saison.qui")} erreurs={erreursDe("qui")}>
        <Pilule actif={s.quiAutorises.length === 0} onClick={() => appliquer({ ...s, quiAutorises: [] }, "qui")}>{t("planning.saison.tous")}</Pilule>
        {FAMILLES.map((f) => (
          <Pilule key={f.cle} actif={familles.includes(f.cle)} onClick={() => basculerFamille(f.cle)}>{t(`planning.saison.familles.${f.cle}`)}</Pilule>
        ))}
      </Reglage>}

      {!seul && <p className="text-sm text-muted-foreground">{t("planning.saison.regle")}</p>}
    </section>
  )
}

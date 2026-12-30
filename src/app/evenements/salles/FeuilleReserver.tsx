"use client"

// La feuille « Réserver » (docs/spec-salles.md, lot 3, T3a ; SA6, SA7, SA10, AR8, AR16) : le moment d'abord (date, de,
// à), puis les salles, libres en tête, occupées grisées et non choisissables avec leur raison (« Groupe Bonté jusqu'à
// 14:30 »), puis pour qui et pour quoi. La même feuille modifie une réservation : elle-même ne compte pas dans les
// occupations (SA10). Feuille du bas au téléphone, panneau à droite dès les deux volets (`FeuilleOuPanneau`).
// AS2 à AS7 (lot AS, T2) : la Grande salle se réserve toujours ; en saison d'une fête, la question « C'est pour <fête> ? »
// (Oui : pour qui, pour quoi, note de la fête ; Non : réservation ordinaire).
// T3b (SA8) : une salle choisie que le moment fait croiser une occupation (le moment changé, ou une réservation
// relue à l'envoi) est refusée en mots : l'occupant et son heure, les salles libres au même moment, « Décaler ».
// T7 (AS13, RS8) : la pastille de la salle devant son nom ; dans la phrase d'une salle libre, « Libre » en graisse 600.

import { Fragment, useEffect, useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { FeuilleOuPanneau } from "@/components/stats/FeuilleOuPanneau"
import { ChoixPersonnes, type Personne } from "@/components/salles/ChoixPersonnes"
import { MotLibre } from "@/components/salles/MotLibre"
import { Pastille } from "@/components/salles/Pastille"
import { RefusSalle } from "@/components/salles/RefusSalle"
import { Button } from "@/components/ui/button"
import { Champ } from "@/components/ui/champ"
import { ChampSelect } from "@/components/ui/champ-select"
import { Input } from "@/components/ui/input"
import { segmentOption, segmentPiste } from "@/components/ui/segment"
import { cleNomEquipe, EQUIPES } from "@/lib/equipes/table"
import { libelleQui } from "@/lib/fetes/qui"
import { pourDe } from "@/lib/firebase/programmes"
import type { Reservation } from "@/lib/firebase/reservations"
import { chevauchement, decalage, sallesLibres } from "@/lib/salles/conflit"
import { etatA, etatEnMots, type Occupation } from "@/lib/salles/occupations"
import { styleTexteService } from "@/lib/couleurSombre"
import { COULEUR_SALLE, nomSalle, SALLES, type SalleId } from "@/lib/salles/salles"
import type { Saison } from "@/lib/scene/saison"
import { PLANNING_COLORS } from "@/lib/serviceColors"
import { QUI, QUI_RETIRES, QUOI } from "@/types/programme"

type Langue = "fr" | "zh"

/** Ce que la feuille écrit ; `fete`, `qui`, `note` : une réservation de fête (AS4), `personnes` : « Des personnes… » (AS15), `libre` est posé par l'écriture. */
export type Saisie = Pick<Reservation, "salle" | "date" | "debut" | "fin" | "pour" | "quoi"> & Partial<Pick<Reservation, "fete" | "qui" | "note" | "libre" | "personnes">>

/** La feuille ouverte : une nouvelle réservation (moment pré-rempli, et la salle d'une case de la Grille, T3c) ou celle
 *  à modifier. */
export type Ouverture = { date: string; debut: string; fin: string; salle?: SalleId; /** RS4 : on vient de la page de la fête, « Oui, pour <fête> » d'avance. */ pourFete?: boolean; reservation?: undefined } | { reservation: Reservation; salle?: undefined }

/** Les occupations d'un jour : lues, en cours de lecture (ou à lire), illisibles. */
export type EtatJour = "lu" | "lecture" | "echec"

const PERSONNES = "personnes"
const enMinutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
const enHeure = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
const estDeLaListe = (pour: string) => pour === "" || (QUI as readonly string[]).includes(pour) || pour.startsWith("equipe:")

/** SA7 : le moment est-il valable ? La clé du message, sinon null. */
export function erreurDuMoment(date: string, debut: string, fin: string, today: string): string | null {
  if (!date || !debut || !fin) return "incomplet"
  if (date < today) return "datePassee"
  if (debut < "06:00" || fin > "23:59") return "horsHeures"
  if (fin <= debut) return "finAvantDebut"
  return null
}

/** AS3 : la fête dont la saison couvre une date, pour la question « C'est pour <fête> ? » ; null hors saison. */
export type FeteDeLaFeuille = {
  id: string
  /** « Noël 2026 ». */
  nom: string
  /** « Noël », sans l'année. */
  court: string
  ouverte: boolean
  permis: boolean
  quiOptions: string[]
  quiAutre: boolean
  /** Les familles permises, jointes (« Groupes et EDD »). */
  familles: string
  saison: Saison
}

export function FeuilleReserver({ ouverture, fermer, today, langue, occupationsDu, etatJour, lireJour, feteDu, nomFete, enregistrer }: {
  ouverture: Ouverture | null
  fermer: () => void
  today: string
  langue: Langue
  occupationsDu: (date: string) => Occupation[]
  /** Un jour que la page n'a pas lu se lit ici : ses salles ne se disent pas libres avant (audit, n° 5). */
  etatJour: (date: string) => EtatJour
  lireJour: (date: string) => void
  feteDu?: (date: string) => FeteDeLaFeuille | null
  /** AS7 : le nom d'une fête (« Noël 2026 ») pour la ligne en lecture d'une réservation qui la porte. */
  nomFete?: (id: string) => string | null
  /** Écrit la réservation (création, ou modification de `ancienne`) ; « refus » si, relue, la salle est prise (SA8) ;
   *  rejette en cas d'échec ; une autre chaîne est un message à afficher. */
  enregistrer: (saisie: Saisie, ancienne?: Reservation) => Promise<"ok" | "refus" | string>
}) {
  const { t } = useTranslation()
  const titre = ouverture?.reservation ? t("salles.feuille.modifierTitre") : t("salles.reserver")
  // Pendant l'envoi, la feuille ne se ferme pas : un refus ou un échec s'y lit (audit, n° 161).
  const [envoi, setEnvoi] = useState(false)
  return (
    <FeuilleOuPanneau ouvert={Boolean(ouverture)} onOpenChange={(o) => { if (!o && !envoi) fermer() }} titre={titre} testidPanneau="salles-reserver-panneau" testidFeuille="salles-reserver-feuille">
      {/* Une clé par ouverture : le formulaire repart de ce qui l'a ouvert. */}
      {ouverture && <Formulaire key={JSON.stringify(ouverture)} ouverture={ouverture} fermer={fermer} today={today} langue={langue} occupationsDu={occupationsDu} etatJour={etatJour} lireJour={lireJour} feteDu={feteDu} nomFete={nomFete} enregistrer={enregistrer} envoi={envoi} setEnvoi={setEnvoi} />}
    </FeuilleOuPanneau>
  )
}

function Formulaire({ ouverture, fermer, today, langue, occupationsDu, etatJour, lireJour, feteDu, nomFete, enregistrer, envoi, setEnvoi }: {
  ouverture: Ouverture
  envoi: boolean
  setEnvoi: (envoi: boolean) => void
  fermer: () => void
  today: string
  langue: Langue
  occupationsDu: (date: string) => Occupation[]
  /** Un jour que la page n'a pas lu se lit ici : ses salles ne se disent pas libres avant (audit, n° 5). */
  etatJour: (date: string) => EtatJour
  lireJour: (date: string) => void
  feteDu?: (date: string) => FeteDeLaFeuille | null
  /** AS7 : le nom d'une fête (« Noël 2026 ») pour la ligne en lecture d'une réservation qui la porte. */
  nomFete?: (id: string) => string | null
  enregistrer: (saisie: Saisie, ancienne?: Reservation) => Promise<"ok" | "refus" | string>
}) {
  const { t } = useTranslation()
  const id = useId()
  const r = ouverture.reservation
  // Le moment de départ : celui de la réservation à modifier, ou celui qui a ouvert la feuille.
  const depart = r ?? ouverture
  const [date, setDate] = useState(depart.date)
  const [debut, setDebut] = useState(depart.debut)
  const [fin, setFin] = useState(depart.fin)
  // La fin suit le début et garde la durée (n° 422), tant qu'on ne l'a pas choisie soi-même ; choisie, elle ne bouge que
  // si le début la dépasse.
  const [duree, setDuree] = useState(() => enMinutes(depart.fin) - enMinutes(depart.debut))
  const [finChoisie, setFinChoisie] = useState(false)
  const changerDebut = (d: string) => {
    setDebut(d)
    if (d && fin && duree > 0 && (!finChoisie || d >= fin)) setFin(enHeure(Math.min(enMinutes(d) + duree, 23 * 60 + 59)))
  }
  const changerFin = (f: string) => {
    setFin(f)
    setFinChoisie(true)
    if (f && debut) setDuree(enMinutes(f) - enMinutes(debut))
  }
  const [salle, setSalle] = useState<SalleId | null>(r?.salle ?? ouverture.salle ?? null)
  // AS15 : une ancienne valeur libre (ni de la liste ni « Des personnes… ») reste une option choisie, jamais ajoutable.
  const ancienPour = r && !r.personnes?.length && !estDeLaListe(r.pour) ? r.pour : null
  const [choixPour, setChoixPour] = useState(r ? (r.personnes?.length && !r.fete ? PERSONNES : r.pour) : "")
  const [personnes, setPersonnes] = useState<Personne[]>(r?.personnes ?? [])
  const [quoi, setQuoi] = useState(r?.quoi ?? "")
  // AS3, AS4 : la réponse à « C'est pour <fête> ? » (aucune d'avance) et les champs de la fête.
  const [choisie, setReponse] = useState<"oui" | "non" | null>(!r && ouverture.pourFete ? "oui" : null)
  // Les noms des personnes choisies sont aussi dans `qui` : ils ne reviennent pas en pastilles libres.
  const [quiDepart] = useState<string[]>(() => r?.qui?.filter((q) => !r.personnes?.some((p) => p.nom === q)) ?? [])
  const [quiFete, setQuiFete] = useState<string[]>(quiDepart)
  const [personnesCoche, setPersonnesCoche] = useState(Boolean(r?.fete && r.personnes?.length))
  const [quoiFete, setQuoiFete] = useState(r?.fete ? r.quoi : "")
  const [note, setNote] = useState(r?.note ?? "")
  const [echec, setEchec] = useState<string | boolean>(false)

  const erreur = erreurDuMoment(date, debut, fin, today)
  const jour = erreur ? "lu" : etatJour(date)
  useEffect(() => { if (jour === "lecture") lireJour(date) }) // sans dépendances : `lireJour` ne relance pas un jour en cours
  // Les occupations du jour, sans la réservation qu'on modifie (SA10).
  const occupations = erreur ? [] : occupationsDu(date).filter((o) => !r || o.id !== r.id)
  const raisonDe = (s: SalleId): string | null => {
    const o = chevauchement(occupations, s, { debut, fin })
    return o ? etatEnMots({ type: "occupe", occupation: o, jusqua: o.fin }, langue) : null
  }
  // Une salle libre dit jusqu'à quand, comme la Liste (critique-design T3a : lignes de même hauteur).
  const libreDe = (s: SalleId): string | null => (erreur || jour !== "lu" ? null : etatEnMots(etatA(occupations, s, debut), langue))
  // La réservation d'une fête reste dans la Grande salle (AS14 ; audit, n° 73).
  const lignes = SALLES.filter((s) => !r?.fete || s.id === "grande").map((s) => ({ s, raison: raisonDe(s.id) }))
  const triees = [...lignes.filter((l) => !l.raison), ...lignes.filter((l) => l.raison)]
  const salleLibre = salle !== null && !lignes.find((l) => l.s.id === salle)?.raison
  // SA8 : la salle choisie est prise sur ce moment ; ce qui l'occupe, les salles libres et la fenêtre « Décaler ».
  const bloque = salle && !erreur ? chevauchement(occupations, salle, { debut, fin }) : null
  const libres = bloque && !r?.fete ? sallesLibres(occupations, { debut, fin }) : []
  const decale = bloque && salle ? decalage(occupations, salle, { debut, fin }) : null
  const noms = personnes.map((p) => p.nom)
  const pour = (choixPour === PERSONNES ? noms.join(", ") : choixPour).trim().slice(0, 200)
  const fete = salle === "grande" && !erreur ? feteDu?.(date) ?? null : null
  // La question : fête ouverte et permise, sur une nouvelle réservation seulement (AS7 : « pour la fête » ne se change pas en modification).
  const question = !r && fete !== null && fete.ouverte && fete.permis
  // La réponse ne vaut que tant que la question est posée ; gardée si elle revient (date changée puis remise, sources
  // arrivées après l'ouverture).
  const reponse = question ? choisie : null
  const modeFete = Boolean(r?.fete) || reponse === "oui"
  // Venue de la page de la fête avant que ses sources soient lues : les champs attendent la question, une saisie faite
  // avant serait perdue (audit, n° 320).
  const attendFete = !r && Boolean(ouverture.pourFete) && !fete && jour !== "lu"
  const quiFinal = [...new Set([...quiFete, ...(personnesCoche ? noms : [])])]
  const detailPret = modeFete
    ? quiFinal.length > 0 && (!personnesCoche || personnes.length > 0) && (QUOI as readonly string[]).includes(quoiFete)
    : quoi.trim().length > 0 && (choixPour !== PERSONNES || personnes.length > 0)
  const pret = !erreur && jour === "lu" && salleLibre && (!question || reponse !== null) && detailPret && !envoi
  const reponduA = fete?.court ?? ""

  async function envoyer(ev: React.FormEvent) {
    ev.preventDefault()
    if (!pret || !salle) return
    setEnvoi(true)
    setEchec(false)
    try {
      // « refus » : la feuille, relue, montre ce qui a pris la salle entre-temps (SA8) et reste ouverte.
      // `personnes` retiré à l'écriture (undefined) quand une modification n'en garde plus.
      const avec = modeFete ? personnesCoche : choixPour === PERSONNES
      const saisie: Saisie = modeFete
        ? { salle, date, debut, fin, pour: pourDe(quiFinal, avec && personnes.length > 0 ? 200 : 60), quoi: quoiFete, fete: r?.fete ?? fete!.id, qui: quiFinal, note: note.trim().slice(0, 120) }
        : { salle, date, debut, fin, pour, quoi: quoi.trim().slice(0, 80) }
      if (avec) saisie.personnes = personnes
      else if (r?.personnes) saisie.personnes = undefined
      const res = await enregistrer(saisie, r)
      setEnvoi(false)
      if (res === "ok") return fermer()
      if (res !== "refus") setEchec(res)
    } catch {
      setEchec(true)
      setEnvoi(false)
    }
  }

  return (
    <form onSubmit={envoyer} className="space-y-5">
      {/* Le moment d'abord (SA6, AR8). */}
      <div className="space-y-3">
        <Champ id={`${id}-date`} label={t("salles.feuille.date")}>
          <Input data-champ="date" id={`${id}-date`} className="h-11" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ id={`${id}-de`} label={t("salles.feuille.de")}>
            <Input data-champ="de" id={`${id}-de`} className="h-11" type="time" step={300} value={debut} onChange={(e) => changerDebut(e.target.value)} />
          </Champ>
          <Champ id={`${id}-a`} label={t("salles.feuille.a")}>
            <Input data-champ="a" id={`${id}-a`} className="h-11" type="time" step={300} value={fin} onChange={(e) => changerFin(e.target.value)} />
          </Champ>
        </div>
        {erreur && erreur !== "incomplet" && <p role="status" className="text-sm text-destructive">{t(`salles.feuille.erreurs.${erreur}`)}</p>}
        {jour === "lecture" && <p role="status" className="text-sm text-muted-foreground">{t("salles.feuille.jourEnLecture")}</p>}
        {jour === "echec" && (
          <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-destructive">
            {t("salles.feuille.jourNonLu")}
            <Button type="button" variant="outline" onClick={() => lireJour(date)}>{t("common.retry")}</Button>
          </div>
        )}
      </div>

      {/* Le refus (SA8), sous le moment : ce qui prend la salle, les salles libres au même moment, « Décaler ». */}
      {bloque && salle && (
        <RefusSalle salle={salle} bloque={bloque} libres={libres} decale={decale} langue={langue}
          decaler={(p) => { setDebut(p.debut); setFin(p.fin) }} choisir={setSalle} />
      )}

      {/* Les salles : libres en tête, occupées grisées avec leur raison (SA6). */}
      <div data-champ="salle" className="space-y-1.5">
        <p id={`${id}-salle`} className="text-sm font-semibold text-muted-foreground">{t("salles.feuille.salle")}</p>
        <div role="radiogroup" aria-labelledby={`${id}-salle`} className="carte-groupe divide-y divide-border/60 overflow-hidden">
          {triees.map(({ s, raison }) => (
            <Fragment key={s.id}>
            <label
              data-salle={s.id}
              style={s.id === "grande" && modeFete ? { background: `${PLANNING_COLORS.scene}14` } : undefined}
              className={`flex min-h-12 items-start gap-3 px-4 py-2.5 ${raison ? "cursor-not-allowed" : "cursor-pointer hover:bg-secondary/60"} ${salle === s.id && !raison ? "bg-secondary" : ""}`}
            >
              <input
                type="radio"
                name={`${id}-salle`}
                value={s.id}
                checked={salle === s.id}
                disabled={Boolean(raison)}
                onChange={() => setSalle(s.id)}
                className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--foreground))]"
              />
              <span className="min-w-0 flex-1">
                <span className={`flex flex-wrap items-baseline gap-x-2 ${raison ? "text-muted-foreground" : ""}`}>
                  <span
                    aria-hidden
                    data-couleur-salle
                    className={`couleur-salle h-[9px] w-[9px] shrink-0 self-center rounded-full bg-[var(--salle)] ${raison ? "opacity-40" : ""}`}
                    style={styleTexteService(COULEUR_SALLE[s.id])}
                  />
                  <span className="font-semibold">{nomSalle(s.id, langue)}</span>
                  {s.autreNom && <span className="text-sm text-muted-foreground">{s.autreNom}</span>}
                </span>
                {(raison ?? libreDe(s.id)) && (
                  <span className="block text-sm text-muted-foreground">
                    {raison ? raison.replace(/ (\d\d:\d\d)/g, "\u00a0$1") : <MotLibre texte={libreDe(s.id)!.replace(/ (\d\d:\d\d)/g, "\u00a0$1")} />}
                  </span>
                )}
              </span>
            </label>
            {s.id === "grande" && fete && (
              question ? (
                <div role="radiogroup" aria-labelledby={`${id}-fete`} data-fete-question className="space-y-1.5 pb-3 pl-11 pr-4 pt-2.5">
                  <p id={`${id}-fete`} className="text-sm font-semibold">{t("salles.feuille.pourFete", { fete: fete.nom })}</p>
                  <div className={`inline-flex ${segmentPiste()}`}>
                    {(["oui", "non"] as const).map((v) => (
                      <label key={v} className={`relative cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${segmentOption(reponse === v)}`}>
                        <input type="radio" name={`${id}-fete`} checked={reponse === v} onChange={() => setReponse(v)} className="absolute inset-0 z-10 cursor-pointer opacity-0" />
                        {v === "oui" ? t("salles.feuille.pourFeteOui", { court: fete.court }) : t("salles.feuille.pourFeteNon")}
                      </label>
                    ))}
                  </div>
                </div>
              ) : !r?.fete && !(fete.ouverte && fete.permis) && (
                <p data-fete-ligne className="pb-2.5 pl-11 pr-4 text-sm text-muted-foreground">
                  {fete.ouverte ? t("salles.feuille.feteNonPermis", { fete: fete.nom, qui: fete.familles }) : t("salles.feuille.feteFermee", { fete: fete.nom })}
                </p>
              )
            )}
            </Fragment>
          ))}
        </div>
      </div>

      {attendFete ? null : modeFete ? (
        <>
          {r?.fete && <p data-fete-lecture className="text-sm font-semibold">{t("salles.feuille.pourFeteLecture", { fete: nomFete?.(r.fete) ?? r.fete })}</p>}
          <fieldset data-champ="pour" className="space-y-2">
            <legend className="mb-2 text-sm font-semibold text-muted-foreground">{t("salles.feuille.pourQui")}</legend>
            <div className="flex flex-wrap gap-2">
              {[...(fete?.quiOptions ?? []), ...quiFete.filter((q) => !fete?.quiOptions.includes(q))].map((q) => (
                <Pastille key={q} type="checkbox" name={`${id}-qui`} retire={(QUI_RETIRES as readonly string[]).includes(q)}
                  label={(QUI_RETIRES as readonly string[]).includes(q) ? `${libelleQui(q, langue)} · ${t("planning.programme.quiRetire")}` : libelleQui(q, langue)} checked={quiFete.includes(q)}
                  onChange={() => setQuiFete(quiFete.includes(q) ? quiFete.filter((x) => x !== q) : [...quiFete, q])} />
              ))}
              {(fete?.quiAutre || personnesCoche) && <Pastille type="checkbox" name={`${id}-qui`} label={t("salles.feuille.personnes")} checked={personnesCoche} onChange={() => setPersonnesCoche(!personnesCoche)} />}
            </div>
            {personnesCoche && <ChoixPersonnes value={personnes} onChange={setPersonnes} />}
          </fieldset>
          <fieldset data-champ="quoi">
            <legend className="mb-2 text-sm font-semibold text-muted-foreground">{t("salles.feuille.pourQuoi")}</legend>
            <div className="flex flex-wrap gap-2">
              {QUOI.map((q) => <Pastille key={q} type="radio" name={`${id}-quoi`} label={q} checked={quoiFete === q} onChange={() => setQuoiFete(q)} />)}
            </div>
          </fieldset>
          <Champ id={`${id}-note`} label={t("salles.feuille.note")}>
            <Input id={`${id}-note`} className="h-11" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
          </Champ>
        </>
      ) : (
        <>
      {/* Pour qui (AR16) : les valeurs de QUI, les équipes, « Des personnes… » (AS15) ; une ancienne valeur libre se lit telle quelle. */}
      <div data-champ="pour" className="space-y-2">
        <Champ id={`${id}-pour`} label={t("salles.feuille.pourQui")}>
          <ChampSelect id={`${id}-pour`} value={choixPour} onChange={(e) => setChoixPour(e.target.value)}>
            <option value="">{t("salles.feuille.personne")}</option>
            <optgroup label={t("salles.feuille.groupes")}>
              {QUI.map((q) => <option key={q} value={q}>{libelleQui(q, langue)}</option>)}
            </optgroup>
            <optgroup label={t("salles.feuille.equipes")}>
              {EQUIPES.map((e) => <option key={e.id} value={`equipe:${e.id}`}>{t(cleNomEquipe(e.id, true))}</option>)}
            </optgroup>
            {ancienPour !== null && <option value={ancienPour}>{ancienPour}</option>}
            <option value={PERSONNES}>{t("salles.feuille.personnes")}</option>
          </ChampSelect>
        </Champ>
        {choixPour === PERSONNES && <ChoixPersonnes value={personnes} onChange={setPersonnes} />}
      </div>

      <div data-champ="quoi">
        <Champ id={`${id}-quoi`} label={t("salles.feuille.pourQuoi")}>
          <Input id={`${id}-quoi`} className="h-11" maxLength={80} value={quoi} onChange={(e) => setQuoi(e.target.value)} />
        </Champ>
      </div>
        </>
      )}

      {/* Pied collant : l’action reste à portée sans faire défiler les neuf salles (critique-design T3a) ; collé au bord
          de la feuille, par-dessus le pb-6 de `FeuilleOuPanneau`. L'échec s'y lit, au-dessus du bouton (n° 416). */}
      <div className="sticky -bottom-6 -mx-4 -mb-6 border-t border-border/60 bg-background px-4 pb-[max(1.5rem,var(--sab))] pt-3">
        {echec && <p role="alert" className="mb-2 text-sm text-destructive">{typeof echec === "string" ? echec : t("salles.feuille.echec")}</p>}
        <button
          type="submit"
          disabled={!pret}
          className="flex h-11 w-full items-center justify-center rounded-full bg-foreground px-5 text-base font-semibold text-background transition-opacity disabled:opacity-40"
        >
          {r ? t("common.buttons.save") : question && reponse === null ? t("salles.feuille.pourFeteRepondre", { court: reponduA }) : t("salles.feuille.valider")}
        </button>
      </div>
    </form>
  )
}

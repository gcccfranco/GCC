"use client"

// Back-Office › Évènements › Pâques ou Noël (docs/spec-scene-paques-noel.md, P7, Q6, Q18, Q19 ;
// planche `v18-scene-a-coord-avant-ordinateur`). La coordination prépare la fête dans son onglet.
// À gauche (la liste en carte de `DeuxVolets`) : le titre de l'édition et le menu des années, la
// pastille d'état, « Cette fête › Saison », les années passées tant que rien n'est lancé, l'ordre
// de passage en bas. À droite : la saison (jour J, aides, aperçu d'une semaine, « Lancer les
// réservations »), ou l'ordre de passage, modifiable jusqu'au jour J. Une édition qui n'existe pas
// encore se montre avec les réglages qu'elle aura (`reglagesRepris`) ; elle naît à la première
// action (`creerEdition`, en brouillon) : ouvrir l'onglet n'écrit rien. Paramètres d'adresse
// (`?annee=`, `?vue=`, `?semaine=`) remplacés sans entrée d'historique (Q9).
// P8 (Q18, Q20, Q21 ; planches `v18-scene-a-coord-pendant/apres-ordinateur`) : une fois lancée,
// « Toutes les réservations » (vue par défaut jusqu'au jour J) et les semaines des membres dans la
// colonne, avec « ⋯ » sur toutes les réservations ; après le jour J, la carte « … est passé »,
// « Préparer {fête} {année + 1} » et l'ordre de passage en lecture, à imprimer.
// P9 (Q22 ; planches `v18-scene-a-coord-avant/pendant-telephone`) : sur une colonne (téléphone,
// tablette debout), la fête puis ce qui se lit par défaut — avant le lancement la saison (en
// résumé sur téléphone, une feuille par réglage ; la carte entière sur tablette), « Lancer » en
// pleine largeur, l'aperçu ; pendant la saison « Cette fête » et « Cette semaine » en cartes par
// jour ; après le jour J l'ordre de passage — et l'ordre de passage en carte tout en bas. Une autre
// vue (`?vue=`, `?semaine=`) s'ouvre en page, avec un retour vers la fête.

import { langueCourte } from "@/lib/utils/formatDate";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslation } from "react-i18next"
import { CircleCheck, ChevronDown, ChevronRight, History, ImagePlus, List, ListOrdered, Lock, LockOpen, Plus, Printer, Send, SlidersHorizontal, type LucideIcon } from "lucide-react"
import styles from "./FeteGestion.module.css"
import { useAuth } from "@/lib/firebase/auth"
import { useProfile } from "@/lib/firebase/users"
import { isCoordination } from "@/lib/access"
import { getSetlistsDeFete, mettreALaCorbeilleGroupe, updateSetlist } from "@/lib/firebase/setlists"
import { ecartsSetlistsFete } from "@/lib/fetes/suiviSetlists"
import { creerEdition, getProgramme, lireImageEdition, listCreneaux, listProgrammes, ModifieEntreTemps, PROGRAMMES_CHANGED, updateProgramme } from "@/lib/firebase/programmes"
import { compressImage } from "@/lib/utils/compressImage"
import { archiveDate, todayIso } from "@/lib/scene/dimanches"
import {
  anneeDe, editionCourante, editionsDe, etatEdition, FETES, idEdition, jourJParDefaut, libelleEdition, reglagesRepris,
  type Edition, type Fete,
} from "@/lib/scene/fetes"
import { erreursSaison, famillesDe, joursReservables, saisonDe } from "@/lib/scene/saison"
import { fdFullL } from "@/lib/planning/utils"
import { useDisposition } from "@/hooks/useDisposition"
import type { Creneau, Passage, Plage, Programme } from "@/types/programme"
import { Button } from "@/components/ui/button"
import { DeuxVolets } from "@/components/layout/DeuxVolets"
import { Retour } from "@/components/layout/EnTetePage"
import { useConfirmer } from "@/components/layout/Confirmer"
import { PastilleEtat } from "@/components/evenements/PastilleEtat"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Apercu } from "@/app/evenements/scene/Apercu"
import { Entrainements, type MorceauxEntrainements } from "@/app/evenements/scene/Entrainements"
import { OrdreAvecChants } from "@/app/evenements/scene/OrdreAvecChants"
import { SaisonForm, type AutreFete, type SaisonPatch } from "@/app/evenements/scene/SaisonForm"
import { heureCourte, jourEnLettres } from "@/app/evenements/scene/libelles"
import { rangerReservations, ToutesReservations } from "./ToutesReservations"
import { CetteSemaine } from "./CetteSemaine"
import { ResumeSaison } from "./ResumeSaison"
import { Squelette } from "@/components/layout/Squelette";

/** Image de la fête (spec « Image de fête ») : plus grand côté à 1280 px (16/9 → 1280×720, assez pour la carte en 2×),
 *  250 000 caractères au plus, loin du mégaoctet d'un document Firestore. */
const IMAGE_LARGEUR_MAX = 1280
const IMAGE_CARACTERES_MAX = 250_000

/** « cetteSemaine » : la vue par défaut d'une saison ouverte, sur une colonne (P9). */
type Vue = "saison" | "reservations" | "ordre" | "semaine" | "cetteSemaine"

/** L'édition montrée : celle de `?annee=` si elle existe, sinon l'édition courante (Q4). */
function editionMontree(fete: Fete, programmes: Programme[], today: string, annee: number | null): Edition {
  const courante = editionCourante(fete, programmes, today)
  if (!annee || annee === courante.annee) return courante
  const p = editionsDe(fete, programmes).find((x) => anneeDe(x) === annee)
  return p ? { fete, annee, programme: p } : courante
}

/** Les réservations d'une édition ; `null` si elles n'ont pas pu être lues. */
const creneauxOuNull = (id: string): Promise<Creneau[] | null> => listCreneaux(id).catch(() => null)

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function FeteGestion({ fete }: { fete: Fete }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const langue = langueCourte(lang)
  const { user } = useAuth()
  const { profile, loading: profileLoading } = useProfile()
  const router = useRouter()
  const pathname = usePathname() ?? `/back-office/evenements/scene/${fete}`
  const params = useSearchParams()
  const disposition = useDisposition()
  const confirmer = useConfirmer()
  const deuxVolets = disposition === "grand"
  const [programmes, setProgrammes] = useState<Programme[] | null>(null)
  const [charge, setCharge] = useState<{ pour: string; creneaux: Creneau[] } | null>(null)
  const [erreurSaison, setErreurSaison] = useState(false)
  const [erreur, setErreur] = useState("")
  // La lecture a échoué (réseau coupé) : un message et « Réessayer » plutôt qu'un chargement sans fin.
  const [echec, setEchec] = useState(false)
  // Les réservations de la fête n'ont pas pu être lues : le reste s'affiche, celles déjà lues restent.
  const [echecCreneaux, setEchecCreneaux] = useState(false)
  // Le programme est écrit, mais ses setlists n'ont pas suivi : ce qui a raté, et de quoi le relancer seul.
  const [suivi, setSuivi] = useState<{ pour: string; cause: "lecture" | "ecriture"; retires: boolean } | null>(null)
  // Nos écritures (`ecrire`) relisent elles-mêmes, après coup : l'événement qu'elles émettent ne
  // relance pas une seconde lecture de tous les programmes et créneaux.
  const ecritures = useRef(0)
  const anneeVoulue = Number(params.get("annee")) || null
  // Seule la dernière demande pose l'état : une réponse plus lente, partie avant, mettrait
  // sinon les créneaux d'une autre édition sous l'écran.
  const demandes = useRef(0)

  // L'image de l'édition montrée, lue seule (`listProgrammes` ne la ramène pas) et relue à chaque rechargement des programmes.
  // `echec` : la lecture a raté ; ce qu'on avait déjà lu de cette édition reste montré.
  const [imageDe, setImageDe] = useState<{ pour: string; image: string | null; echec: boolean } | null>(null)
  const [essaiImage, setEssaiImage] = useState(0)
  const [imageEnCours, setImageEnCours] = useState(false)
  useEffect(() => {
    const id = programmes && editionMontree(fete, programmes, todayIso(), anneeVoulue).programme?.id
    if (!id) return
    let actuel = true
    lireImageEdition(id).then((image) => { if (actuel) setImageDe({ pour: id, image, echec: false }) },
      () => { if (actuel) setImageDe((i) => ({ pour: id, image: i?.pour === id ? i.image : null, echec: true })) })
    return () => { actuel = false }
  }, [programmes, fete, anneeVoulue, essaiImage])

  const reload = useCallback(async () => {
    const n = ++demandes.current
    const tous = await listProgrammes()
    const p = editionMontree(fete, tous, todayIso(), anneeVoulue).programme
    const creneaux = p ? await creneauxOuNull(p.id) : []
    if (n !== demandes.current) return
    setProgrammes(tous)
    setEchecCreneaux(creneaux === null)
    if (!p) setCharge(null)
    else if (creneaux) setCharge({ pour: p.id, creneaux })
  }, [fete, anneeVoulue])
  // Une écriture relit après coup : par la dernière version de `reload`, l'année a pu changer entre-temps.
  const dernierReload = useRef<(() => Promise<void>) | null>(null)

  const charger = useCallback(() => { reload().then(() => setEchec(false), () => setEchec(true)) }, [reload])

  useEffect(() => {
    dernierReload.current = reload
    if (!user) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- l'état ne se pose qu'une fois les lectures revenues
    charger()
    const surChangement = () => { if (!ecritures.current) charger() }
    window.addEventListener(PROGRAMMES_CHANGED, surChangement)
    return () => window.removeEventListener(PROGRAMMES_CHANGED, surChangement)
  }, [user, reload, charger])

  const chargement = <Squelette enTete={false} />
  if (profileLoading || !user) return chargement
  if (!isCoordination(user, profile)) return <p className="px-[var(--marge-page)] text-sm text-muted-foreground">{t("backOffice.sceneReserve")}</p>
  if (!programmes && echec) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 px-[var(--marge-page)]">
        <p className="text-sm text-muted-foreground">{t("planning.fete.erreurChargement")}</p>
        <Button variant="outline" onClick={charger}>{t("common.retry")}</Button>
      </div>
    )
  }
  if (!programmes) return chargement

  const today = todayIso()
  const courante = editionCourante(fete, programmes, today)
  const edition = editionMontree(fete, programmes, today, anneeVoulue)
  const etat = etatEdition(edition, today)
  const titre = libelleEdition(fete, edition.annee, langue)
  const editions = editionsDe(fete, programmes)
  const precedent = editions.find((p) => anneeDe(p)! < edition.annee) ?? null
  const reglages = reglagesRepris(precedent, fete, edition.annee)
  // L'édition telle qu'elle est, ou telle qu'elle naîtra à la première action (Q6, Q7).
  const programme: Programme = edition.programme ?? { id: idEdition(fete, edition.annee), ...reglages, createdBy: "", updatedAt: "" }
  const saison = saisonDe(programme)
  const jours = joursReservables(saison, programme.jourJ)
  const lance = !!edition.programme && edition.programme.ouvert !== false
  const creneauxLus = !edition.programme || charge?.pour === edition.programme.id
  const creneaux = edition.programme && charge?.pour === edition.programme.id ? charge.creneaux : []
  // Les semaines des membres, une fois lancée et jusqu'au jour J (Q18).
  const avecSemaines = lance && etat !== "passee"
  const vueParam = params.get("vue")
  const vueDemandee = vueParam === "ordre" || vueParam === "saison" || (vueParam === "reservations" && lance) ? vueParam : null
  // Sur une colonne, une saison ouverte se lit d'abord par « Cette semaine » (P9).
  const vueParDefaut: Vue = etat === "passee" ? "ordre"
    : !lance ? "saison"
      : !deuxVolets && etat === "ouvertes" ? "cetteSemaine" : "reservations"
  const vue: Vue = vueDemandee ?? (avecSemaines && params.get("semaine") ? "semaine" : vueParDefaut)
  const { aVenir, hors } = rangerReservations(programme, creneaux)

  // Q8 : la période de l'édition de l'autre fête (non archivée), que celle-ci ne croise pas.
  const autreFete = FETES.find((f) => f !== fete)!
  const autreProgramme = editionCourante(autreFete, programmes, today).programme
  const autre: AutreFete | undefined = autreProgramme ? {
    debut: saisonDe(autreProgramme).debut,
    fin: saisonDe(autreProgramme).fin,
    titre: libelleEdition(autreFete, anneeDe(autreProgramme)!, langue),
  } : undefined
  const bloque = erreurSaison || erreursSaison(saison, programme.jourJ, autre).length > 0

  /** Change un paramètre d'adresse, sans entrée d'historique (Q9). */
  function changer(changements: Record<string, string | null>) {
    const q = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(changements)) {
      if (v === null) q.delete(k)
      else q.set(k, v)
    }
    const s = q.toString()
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false })
  }

  /** Écrit sur l'édition, ou la crée en brouillon avec ce changement (Q6), puis relit. Chaque
   *  écriture signe du prénom (`modifiePar`) ; `protege` (l'ordre de passage, D20) : refusée si
   *  quelqu'un a modifié l'édition depuis la lecture, ou l'a créée entre-temps : « Modifié par …
   *  entre-temps ». Rend `false` si rien n'a été écrit. */
  async function ecrire(changement: Partial<Omit<Programme, "id">>, protege = false): Promise<boolean> {
    setErreur("")
    const signe = { ...changement, modifiePar: profile?.firstName ?? "" }
    try {
      ecritures.current++
      try {
        if (edition.programme) await updateProgramme(edition.programme.id, signe, protege ? edition.programme.version : undefined)
        else await creerEdition(fete, edition.annee, { ...reglages, createdBy: user!.uid, updatedAt: new Date().toISOString() }, signe, protege)
      } finally {
        ecritures.current--
      }
    } catch (e) {
      if (!(e instanceof ModifieEntreTemps)) setErreur(t("planning.programmes.error"))
      else setErreur(e.prenom ? t("planning.programme.modifieEntreTemps", { prenom: e.prenom }) : t("planning.programme.modifieEntreTempsSansNom"))
      return false
    }
    // R3 (parcours du 14/11/2026) : jour J ou ordre de passage changé, les setlists de l'édition suivent.
    if ("jourJ" in changement || "passages" in changement) {
      await suivreSetlists(programme.id, "passages" in changement)
    }
    // Écrit : une relecture qui échoue (réseau) ne le défait pas.
    await dernierReload.current!().catch(() => setErreur(t("planning.gestion.relectureRatee")))
    return true
  }

  const imageId = edition.programme?.id
  const imageLue = imageId && imageDe?.pour === imageId ? imageDe : null
  const image = imageLue?.image ?? null
  // L'édition a une image, même si elle n'a pas pu être lue : « Remplacer » et « Retirer » restent offerts.
  const aUneImage = !!image || edition.programme?.aImage === true
  async function choisirImage(fichier: File | undefined) {
    if (!fichier) return
    setErreur(""); setImageEnCours(true)
    try {
      const choisie = await compressImage(fichier, IMAGE_LARGEUR_MAX, IMAGE_CARACTERES_MAX)
      if (await ecrire({ image: choisie, aImage: true })) setImageDe({ pour: programme.id, image: choisie, echec: false })
    } catch (e) {
      // `compressImage` : « Image trop lourde… » ou « Image illisible » (HEIC sous Chrome, fichier abîmé).
      setErreur(t(e instanceof Error && e.message.startsWith("Image trop lourde") ? "planning.gestion.imageErreur" : "planning.gestion.imageIllisible"))
    } finally {
      setImageEnCours(false)
    }
  }

  async function retirerImage() {
    if (await ecrire({ image: undefined, aImage: undefined })) setImageDe({ pour: programme.id, image: null, echec: false })
  }

  /** Recale la date des setlists de l'édition sur le jour J et, si l'ordre de passage a changé (`retires`), met à la
   *  corbeille celles des passages retirés. Toujours d'après l'édition relue (les setlists d'abord : un passage ajouté
   *  entre les deux lectures compte) ; une lecture qui échoue ne touche à rien. Un échec se dit et se relance seul. */
  async function suivreSetlists(id: string, retraits: boolean) {
    // Un retrait resté en attente (« Réessayer » non touché) se rattrape avec ce suivi.
    const retires = retraits || (suivi?.pour === id && suivi.retires)
    setSuivi(null)
    let ecarts: ReturnType<typeof ecartsSetlistsFete>, jourJ: string
    try {
      const setlists = await getSetlistsDeFete(id, true)
      const relue = await getProgramme(id)
      if (!relue) throw new Error("édition absente")
      jourJ = relue.jourJ
      ecarts = ecartsSetlistsFete(relue, setlists)
    } catch {
      setSuivi({ pour: id, cause: "lecture", retires })
      return
    }
    let rate = false
    for (const s of ecarts.recaler) await updateSetlist(s, { date: jourJ }).catch(() => { rate = true })
    if (retires && ecarts.corbeille.length && user) {
      const { ko } = await mettreALaCorbeilleGroupe(ecarts.corbeille, user.uid).catch(() => ({ ko: ecarts.corbeille }))
      if (ko.length) rate = true
    }
    if (rate) setSuivi({ pour: id, cause: "ecriture", retires })
  }

  /** Lance les réservations ; la saison reste à l'écran (« Fermer les réservations » à la place du bouton) au lieu de
   *  céder la place à « Toutes les réservations », vue par défaut d'une édition lancée. */
  async function lancer() {
    changer({ vue: "saison" })
    await ecrire({ ouvert: true })
  }

  /** Ferme les réservations avant la date de fin (FR6), après confirmation ; les dates restent. */
  async function fermer() {
    if (!(await confirmer({
      titre: t("planning.gestion.fermerConfirmTitre", { edition: titre }),
      texte: t("planning.gestion.fermerConfirmTexte"),
      action: t("planning.gestion.fermerConfirmer"),
    }))) return
    await ecrire({ fermees: true })
  }

  /** Le jour J, avec l'année quand ce n'est pas celle d'aujourd'hui (« dimanche 28 mars 2027 »). */
  const dateDuJour = (iso: string) => {
    const y = iso.slice(0, 4)
    if (y === today.slice(0, 4)) return jourEnLettres(iso, lang)
    return lang === "zh-CN" ? `${y}年${jourEnLettres(iso, lang)}` : `${jourEnLettres(iso, lang)} ${y}`
  }
  const numeros = (p: Programme) => (p.passages.length ? t("planning.fete.numeros", { count: p.passages.length }) : t("planning.fete.aucunNumero"))
  const pastilleEtat = (testId?: string) => (
    <PastilleEtat etat={etat} testId={testId}>{t(`planning.gestion.etats.${etat}`)}</PastilleEtat>
  )

  /** « sam. 10–12, dim. 14–19 · 4 familles ». */
  function resumeSaison(): string {
    const plages = saison.plages.map((p: Plage) => `${t(`planning.saison.jourCourt.${p.jour}`)} ${heureCourte(p.debut)}–${heureCourte(p.fin)}`).join(", ")
    const qui = saison.quiAutorises.length === 0
      ? t("planning.gestion.toutMembre")
      : t("planning.gestion.familles", { count: famillesDe(saison.quiAutorises).length })
    return [plages, qui].join(" · ")
  }

  // ─── La colonne de la fête ───────────────────────────────────────────────

  const annees = [...new Set([courante.annee, ...editions.map((p) => anneeDe(p)!)])].sort((a, b) => b - a)
  const enTeteEdition = (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl leading-tight font-bold tracking-tight text-foreground">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {titre}
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" aria-label={t("planning.gestion.annees")} className="min-w-44">
              {annees.map((y) => (
                <DropdownMenuItem key={y} onSelect={() => changer({ annee: y === courante.annee ? null : String(y), vue: null })}>
                  {libelleEdition(fete, y, langue)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </h2>
        {pastilleEtat("etat-edition")}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("planning.programmes.jourJLabel", { date: dateDuJour(programme.jourJ) })}
        {(etat === "bientot" || etat === "ouvertes") && jours.length > 0 && <> · {t("planning.fete.jusquau", { date: jourEnLettres(jours.at(-1)!, lang) })}</>}
      </p>
      <section data-testid="fete-image" aria-labelledby="scene-gestion-image" className="carte-groupe mt-4 space-y-3 rounded-2xl p-4">
        <div>
          <h3 id="scene-gestion-image" className="text-sm font-semibold text-muted-foreground">{t("planning.gestion.imageTitre")}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("planning.gestion.imageAide")}</p>
        </div>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img data-testid="fete-image-apercu" src={image} alt="" className="aspect-video w-full rounded-xl object-cover" />
        )}
        {imageLue?.echec && !image && (
          <div role="alert" data-testid="fete-image-echec" className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-center">
            <p className="text-sm text-muted-foreground">{t("planning.gestion.imageNonLue")}</p>
            <Button variant="outline" onClick={() => setEssaiImage((n) => n + 1)}>{t("common.retry")}</Button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-secondary px-4 text-base font-semibold text-foreground transition-colors hover:bg-secondary/70 focus-within:ring-2 focus-within:ring-ring">
            <ImagePlus className="h-4 w-4" aria-hidden />
            {imageEnCours ? t("common.loading") : t(aUneImage ? "planning.gestion.imageRemplacer" : "planning.gestion.imageChoisir")}
            <input data-testid="fete-image-choisir" type="file" accept="image/*" className="sr-only" disabled={imageEnCours}
              onChange={(e) => { void choisirImage(e.target.files?.[0]); e.target.value = "" }} />
          </label>
          {aUneImage && (
            <button type="button" data-testid="fete-image-retirer" disabled={imageEnCours}
              onClick={() => { void retirerImage() }}
              className="inline-flex h-10 items-center rounded-full px-4 text-base font-semibold text-destructive transition-colors hover:bg-secondary disabled:opacity-45">
              {t("planning.gestion.imageRetirer")}
            </button>
          )}
        </div>
      </section>
    </div>
  )

  const avantLancement = etat === "aucune" || etat === "brouillon"
  const phraseMembres = etat === "aucune"
    ? t("planning.fete.pasOuvertes", { edition: titre })
    : t("planning.fete.ouvriront", { date: jourEnLettres(programme.debut, lang) })
  const passees = editions.filter((p) => anneeDe(p)! < edition.annee && p.ouvert !== false)

  const sousReservations = !lance ? t("planning.gestion.apresLancement")
    : !creneauxLus ? (echecCreneaux ? t("planning.gestion.reservationsNonLuesCourt") : t("common.loading"))
    : etat === "passee" ? t("planning.gestion.bilan", { reservations: t("planning.gestion.nReservations", { count: creneaux.length }), hors: hors.length })
      : t("planning.gestion.resume", { aVenir: aVenir.length, hors: hors.length })

  const erreurEcriture = (erreur || suivi?.pour === programme.id) && (
    <div className="space-y-2">
      {erreur && <p role="alert" className="text-sm text-destructive">{erreur}</p>}
      {suivi?.pour === programme.id && (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive">{t(suivi.cause === "lecture" ? "planning.gestion.setlistsNonLues" : "planning.gestion.setlistsPasSuivi")}</p>
          <Button variant="outline" onClick={() => void suivreSetlists(suivi.pour, suivi.retires)}>{t("common.retry")}</Button>
        </div>
      )}
    </div>
  )
  // Réservations illisibles : l'alerte au-dessus de ce qu'on avait lu, ou seule si rien n'a jamais été lu.
  const alerteCreneaux = echecCreneaux && (
    <div role="alert" className="flex flex-col items-start gap-2">
      <p className="text-sm text-destructive">{t(creneauxLus ? "planning.gestion.reservationsPasAJour" : "planning.gestion.reservationsNonLues")}</p>
      <Button variant="outline" onClick={charger}>{t("common.retry")}</Button>
    </div>
  )
  const entrees = (
    <>
      <Entree
          icone={SlidersHorizontal}
          titre={t("planning.gestion.saison")}
          sous={avantLancement ? t("planning.gestion.saisonARegler") : resumeSaison()}
          actif={vue === "saison"}
          onClick={() => changer({ vue: "saison" })}
        />
        <Entree
          icone={List}
          titre={lance ? t("planning.gestion.toutes") : t("planning.gestion.reservations")}
          sous={sousReservations}
          actif={vue === "reservations"}
          disabled={!lance}
          onClick={() => changer({ vue: "reservations" })}
        />
    </>
  )
  const texteBrouillon = avantLancement && (
    <p className="px-1 text-sm text-muted-foreground">{t("planning.gestion.brouillonTexte", { phrase: phraseMembres })}</p>
  )
  const anneesPassees = avantLancement && (
    <>
      {passees.length > 0 && (
        <section aria-labelledby="scene-gestion-annees" className="space-y-1">
          <h3 id="scene-gestion-annees" className="px-1 text-sm font-semibold text-muted-foreground">{t("planning.fete.anneesPassees")}</h3>
          {passees.map((p) => (
            <Entree
              key={p.id}
              icone={History}
              titre={libelleEdition(fete, anneeDe(p)!, langue)}
              sous={`${jourEnLettres(p.jourJ, lang)} · ${numeros(p)}`}
              actif={false}
              onClick={() => changer({ annee: String(anneeDe(p)), vue: null })}
            />
          ))}
        </section>
      )}
    </>
  )
  const entreeOrdre = (
    <Entree
      icone={ListOrdered}
      titre={t("planning.fete.ordreEntree")}
      sous={`${jourEnLettres(programme.jourJ, lang)} · ${numeros(programme)}`}
      actif={vue === "ordre"}
      onClick={() => changer({ vue: "ordre" })}
    />
  )

  /** La colonne de gauche, en deux volets. */
  const colonne = (m: MorceauxEntrainements | null) => (
    <section aria-label={t("planning.gestion.cetteFete")} className="space-y-5 p-5">
      {enTeteEdition}
      {erreurEcriture}
      <div className="space-y-1">
        <p className="px-1 text-sm font-semibold text-muted-foreground">{t("planning.gestion.cetteFete")}</p>
        {entrees}
        {entreeOrdre}
      </div>
      {m?.semaines}
      {texteBrouillon}
      {anneesPassees}
    </section>
  )

  // ─── Ce qui se lit à droite (dessous sur une colonne) ────────────────────

  const proprietesSaison = {
    programme,
    onSave: (patch: SaisonPatch) => ecrire(patch),
    jourJCalcule: { date: jourJParDefaut(fete, edition.annee), fete: t(`evenements.tabs.${fete}`) },
    autre,
    onErreur: setErreurSaison,
  }
  // P9 (Q22) : sur téléphone, la saison en résumé, une feuille par réglage ; ailleurs, la carte entière.
  const reglagesSaison = disposition === "telephone"
    ? <ResumeSaison key={`saison-${programme.id}`} {...proprietesSaison} />
    : <SaisonForm key={`saison-${programme.id}`} {...proprietesSaison} />
  const apercu = <Apercu key={`apercu-${programme.id}`} programme={programme} creneaux={creneaux} />
  // Sur une colonne, pleine largeur sous la saison (planche `v18-scene-a-coord-avant-telephone`).
  const boutonLancer = (
    <Button className={deuxVolets ? "rounded-full" : "h-12 w-full rounded-full text-base"} disabled={bloque} onClick={lancer}>
      <Send aria-hidden /> {t("planning.gestion.lancer")}
    </Button>
  )
  // FR6, FR7 : à la place de « Lancer », une fois lancée et jusqu'au jour J ; après, l'édition est passée.
  const fermeeALaMain = edition.programme?.fermees === true
  const boutonFermer = lance && etat !== "passee" && (
    <Button variant="outline" className={deuxVolets ? "rounded-full" : "h-12 w-full rounded-full text-base"}
      onClick={fermeeALaMain ? () => ecrire({ fermees: false }) : fermer}>
      {fermeeALaMain ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
      {t(fermeeALaMain ? "planning.gestion.rouvrir" : "planning.gestion.fermer")}
    </Button>
  )
  const vueSaison = (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-[min(100%,320px)] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl leading-tight font-bold tracking-tight text-foreground">{t("planning.gestion.titreSaison", { edition: titre })}</h2>
            {pastilleEtat()}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t("planning.gestion.sousTitreSaison")}</p>
        </div>
        {deuxVolets && (lance ? boutonFermer : boutonLancer)}
      </header>
      {deuxVolets ? (
        <div className="flex flex-wrap items-start gap-5">
          <div className="min-w-0 flex-[1_1_380px]">{reglagesSaison}</div>
          <div className="min-w-0 flex-[1_1_260px]">{apercu}</div>
        </div>
      ) : (
        <>
          {reglagesSaison}
          {lance ? boutonFermer : boutonLancer}
          {apercu}
        </>
      )}
    </div>
  )

  // Q21 : l'édition courante passée annonce la suivante ; « Préparer » la crée en brouillon avec
  // les réglages repris (Q7), puis ouvre sa saison. Plus de bouton si elle existe déjà.
  const suivante = edition.annee + 1
  const titreSuivante = libelleEdition(fete, suivante, langue)
  const suivanteExiste = editions.some((p) => anneeDe(p) === suivante)
  async function preparer() {
    setErreur("")
    try {
      await creerEdition(fete, suivante, { ...reglagesRepris(edition.programme, fete, suivante), createdBy: user!.uid, updatedAt: new Date().toISOString() })
      changer({ annee: String(suivante), vue: "saison", semaine: null })
    } catch {
      setErreur(t("planning.programmes.error"))
    }
  }
  const cartePassee = etat === "passee" && edition.annee === courante.annee && (
    <section aria-labelledby="scene-gestion-passee" className="carte-groupe flex flex-wrap items-center gap-4 rounded-2xl p-5 print:hidden">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary">
        <CircleCheck className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-[min(100%,240px)] flex-1">
        <h3 id="scene-gestion-passee" className="text-lg font-bold text-foreground">{t("planning.gestion.passeeTitre", { edition: titre })}</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("planning.gestion.passeeTexte", { date: jourEnLettres(archiveDate(programme.jourJ), lang), suivante: titreSuivante })}
        </p>
      </div>
      {!suivanteExiste && (
        <Button className="w-full rounded-full sm:w-auto" onClick={preparer}>
          <Plus aria-hidden /> {t("planning.gestion.preparer", { edition: titreSuivante, fete: t(`evenements.tabs.${fete}`), annee: suivante })}
        </Button>
      )}
    </section>
  )

  const enLecture = today > programme.jourJ
  const vueOrdre = (
    <div className="space-y-4">
      {cartePassee}
      {/* À l'impression, la liste seule (`.scene-imprimer`, globals.css). */}
      <section className="scene-imprimer space-y-3" aria-labelledby="scene-gestion-ordre">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="scene-gestion-ordre" className="text-xl leading-tight font-bold tracking-tight text-foreground">
              {t("planning.fete.ordreTitre", { edition: titre })}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{majuscule(fdFullL(programme.jourJ, lang))}</p>
          </div>
          {enLecture && (
            <button type="button" onClick={() => window.print()}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-secondary px-4 text-base font-semibold text-foreground transition-colors hover:bg-secondary/70 print:hidden">
              <Printer className="h-4 w-4" aria-hidden /> {t("planning.gestion.imprimer")}
            </button>
          )}
        </div>
        {/* Q16 : modifiable jusqu'au jour J compris, ensuite en lecture. */}
        {/* Chants, musiques et danses en lecture sous chaque passage (CF9) ; l'impression les garde. */}
        <OrdreAvecChants
          programme={programme}
          actions={false}
          canEdit={!enLecture}
          onSave={(passages: Passage[]) => ecrire({ passages }, true)}
        />
      </section>
    </div>
  )

  const droite = (m: MorceauxEntrainements | null): ReactNode => {
    if (vue === "ordre") return vueOrdre
    if (vue === "saison") return vueSaison
    if (!creneauxLus && echecCreneaux) return alerteCreneaux
    if (!m) return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
    if (alerteCreneaux) return <div className="space-y-4">{alerteCreneaux}{reservations(m)}</div>
    return reservations(m)
  }
  const reservations = (m: MorceauxEntrainements): ReactNode => {
    if (vue === "semaine") return m.semaine
    if (vue === "cetteSemaine") return <CetteSemaine programme={programme} creneaux={creneaux} menu={m.menu} erreur={m.erreur} />
    return (
      <ToutesReservations
        programme={programme}
        creneaux={creneaux}
        titre={titre}
        voirCommeMembre={`/evenements/scene/${fete}${edition.annee === courante.annee ? "" : `?annee=${edition.annee}`}`}
        menu={m.menu}
        deplacer={m.deplacer}
        erreur={m.erreur}
      />
    )
  }

  const retourFete = edition.annee === courante.annee ? pathname : `${pathname}?annee=${edition.annee}`
  const disposer = (m: MorceauxEntrainements | null) => {
    if (deuxVolets) {
      return (
        <DeuxVolets racine={pathname} liste={colonne(m)} premier={<PanneauCollant>{droite(m)}</PanneauCollant>} largeurListe={400} listeNaturelle>
          {null}
        </DeuxVolets>
      )
    }
    // Une colonne (P9) : une vue autre que celle par défaut s'ouvre en page, avec un retour, plafonnée à
    // `--colonne-liste` (720 px, L1) et alignée à gauche.
    if (vue !== vueParDefaut) {
      return (
        <div className="max-w-[calc(var(--colonne-liste)+2*var(--marge-page))] space-y-3 px-[var(--marge-page)]">
          <Retour href={retourFete}>{titre}</Retour>
          {erreurEcriture}
          {droite(m)}
        </div>
      )
    }
    // Sinon la fête, ce qui se lit par défaut, puis l'ordre de passage en carte tout en bas ; à partir de 720 px de
    // conteneur, deux colonnes (bo-evenements-12, `FeteGestion.module.css`).
    const ordreEnBas = vue !== "ordre"
    return (
      <div className={styles.cadre}>
        <div className={`${styles.deux} px-[var(--marge-page)]`}>
          <section data-zone="fete" aria-label={t("planning.gestion.cetteFete")} className="min-w-0 space-y-4">
            {enTeteEdition}
            {texteBrouillon}
            {erreurEcriture}
            {lance && (
              <div className="carte-groupe space-y-1 rounded-2xl p-1.5">
                {entrees}
                {ordreEnBas && <div className={styles.ordreDansCarte}>{entreeOrdre}</div>}
              </div>
            )}
          </section>
          <div data-zone="droite">{droite(m)}</div>
          <div data-zone="annees" className="min-w-0">{anneesPassees}</div>
          {ordreEnBas && <div data-zone="ordre" className={`${lance ? styles.ordreBas : ""} carte-groupe min-w-0 rounded-2xl p-1.5`}>{entreeOrdre}</div>}
        </div>
      </div>
    )
  }

  // Lancée : les morceaux des membres (semaines, menu « ⋯ », feuille Déplacer), comme dans l'App.
  if (lance && edition.programme && charge?.pour === edition.programme.id) {
    const p = edition.programme
    return (
      <Entrainements
        programme={p} creneaux={creneaux} user={user} profile={profile} onChanged={reload}
        semaineActive={vue === "semaine"}
      >
        {(m) => disposer(avecSemaines ? m : { ...m, semaines: null })}
      </Entrainements>
    )
  }
  return disposer(null)
}

/** Une entrée de la colonne : icône, titre, une ligne dessous ; l'entrée choisie à l'encre. */
function Entree({ icone: Icone, titre, sous, actif, disabled, onClick }: {
  icone: LucideIcon
  titre: string
  sous: string
  actif: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-current={actif ? "true" : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors disabled:opacity-45 ${actif ? "bg-foreground text-background" : "enabled:hover:bg-secondary"}`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${actif ? "bg-background/15" : "bg-secondary"}`}>
        <Icone className="h-[18px] w-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold">{titre}</span>
        <span className={`block text-sm ${actif ? "opacity-75" : "text-muted-foreground"}`}>{sous}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
    </button>
  )
}


/** Le panneau de droite reste en place pendant que la page défile (bo-evenements-13), 20 px sous la barre du haut
 *  comme la carte des autres pages en deux volets. S'il est plus haut que la fenêtre, on ne le colle pas : sans quoi
 *  son bas resterait inatteignable, il défile avec la page. */
function PanneauCollant({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [colle, setColle] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const mesurer = () => {
      const haut = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 58
      setColle(el.offsetHeight <= window.innerHeight - haut - 40)
    }
    mesurer()
    const taille = new ResizeObserver(mesurer)
    taille.observe(el)
    window.addEventListener("resize", mesurer)
    return () => { taille.disconnect(); window.removeEventListener("resize", mesurer) }
  }, [])
  return <div ref={ref} data-testid="panneau-collant" className={colle ? "sticky top-[calc(var(--nav-h)+20px)]" : undefined}>{children}</div>
}

// Publication des plannings par trimestre.
//
// Les pages planning (Culte, Groupes) lisent le Google Sheet en direct : dès
// qu'une cellule du trimestre suivant est remplie, elle s'affiche. Pour ne
// révéler un trimestre que lorsqu'il est prêt, on garde dans Firestore la liste
// des trimestres « publiés » par planning et par année
// (planningReleases/{key}_{year}, champ `published: string[]`). Un trimestre
// futur non publié est masqué aux membres ; le trimestre courant et les passés
// restent toujours visibles (filet de sécurité).
//
// Module PUR (aucune dépendance Firebase/serveur) : importable par les pages
// client, le panneau de publication ET la route serveur /api/planning/release.

import { NOTIFY_ALL } from "@/lib/push/audiences"
import { BACK_OFFICE } from "@/lib/backOffice"
import { previentPlanning, publiePlanning, type ProfilOrganigramme } from "@/lib/acces/organigramme"
import type { EtatAnnonce } from "@/types/planning"
import { delaiMax } from "@/lib/delaiMax"
import { noterEchec, noterLecture, nomPublication } from "./lectures"
import { TRI_ORDER, triRank, triVisibilities, triVisibilitiesAnnee } from "./trimestres"

// Les trimestres vivent dans `trimestres.ts` (module feuille, voir son en-tête) ; réexportés pour les pages.
export { TRI_ORDER, triRank, triVisibilities, triVisibilitiesAnnee }

export interface PublishablePlanning {
  /** Clé stable : id Firestore + sélecteur de groupe de la page Groupes. */
  key: string
  /** Libellé affiché (panneau de publication, texte de notification). */
  label: string
  /** Audience qui reçoit la notif à la publication (NOTIFY_ALL ou une catégorie). */
  notifyAudience: string
  /** Droit `notify` requis pour publier (en plus des admins). */
  permission: string
}

// Périmètre actuel : Culte Franco + les 3 groupes. Les clés des groupes
// correspondent au sélecteur de la page Groupes ("paix" | "fidelite" | "bonte").
export const PUBLISHABLE_PLANNINGS: PublishablePlanning[] = [
  { key: "culte",    label: "Culte Franco",    notifyAudience: NOTIFY_ALL,        permission: "Culte Francophone" },
  { key: "paix",     label: "Groupe Paix",     notifyAudience: "Groupe Paix",     permission: "Groupe Paix" },
  { key: "fidelite", label: "Groupe Fidélité", notifyAudience: "Groupe Fidélité", permission: "Groupe Fidélité" },
  { key: "bonte",    label: "Groupe Bonté",    notifyAudience: "Groupe Bonté",    permission: "Groupe Bonté" },
]

export function getPlanning(key: string): PublishablePlanning | undefined {
  return PUBLISHABLE_PLANNINGS.find((p) => p.key === key)
}

/** Admins + porteurs du droit notif « tout le monde » + porteurs du droit notif
 *  propre à ce planning peuvent le publier ; plus, lot 2 (OG23), qui le publie par un rôle de
 *  son groupe (`publieParRole`, recopié par le serveur). « Notifier » ne donne pas « Publier ». */
export function canPublishPlanning(
  planning: PublishablePlanning,
  isAdmin: boolean,
  notifyRights: string[],
  publieParRole: string[] = []
): boolean {
  return isAdmin || notifyRights.includes(NOTIFY_ALL) || notifyRights.includes(planning.permission)
    || publieParRole.includes(planning.key)
}

/** Lot 3 (PG35), étendu au lot 2 (OG23, décision 25 : « ceux qui publient ou notifient ce planning ») :
 *  qui voit « Prévenir des changements » et peut l'envoyer. Un rôle « Notifier » seul prévient donc
 *  sans pouvoir publier. Un seul endroit, la page et la route l'appellent. */
export function peutPrevenir(
  planning: PublishablePlanning,
  isAdmin: boolean,
  notifyRights: string[],
  publieParRole: string[] = [],
  notifieParRole: string[] = []
): boolean {
  return canPublishPlanning(planning, isAdmin, notifyRights, publieParRole) || notifieParRole.includes(planning.notifyAudience)
}

/** Les listes d'un profil que lisent la publication et « Prévenir » ; celles des rôles ne comptent
 *  que si `backOffice` (OG27 : local et en ligne partagent Firestore). Lot AO : l'organigramme aussi. */
type ProfilPublie = { notify?: string[]; publieParRole?: string[]; notifieParRole?: string[] } & ProfilOrganigramme

/** Publier ce planning, profil relu (route /api/planning/release, pages du planning). Lot AO (`backOffice`) :
 *  plus de droit `notify`. Lot RS : le gestionnaire du planning le publie (`publiePlanning`,
 *  src/lib/acces/organigramme.ts) ; ni les référents ni les rôles de groupe. */
export function droitsDePublication(
  planning: PublishablePlanning, isAdmin: boolean, profil: ProfilPublie | null, backOffice: boolean = BACK_OFFICE
): boolean {
  if (backOffice) return isAdmin || publiePlanning(profil, planning.key)
  return canPublishPlanning(planning, isAdmin, profil?.notify ?? [], backOffice ? profil?.publieParRole ?? [] : [])
}

/** Prévenir des changements de ce planning, profil relu (route /api/planning/changements, pages). Lot AO
 *  (`backOffice`) : ceux qui le publient. Lot RS : son gestionnaire (`previentPlanning`) ; un rôle « Notifier »
 *  (`notifieParRole`) ne donne plus rien. */
export function droitsDePrevenir(
  planning: PublishablePlanning, isAdmin: boolean, profil: ProfilPublie | null, backOffice: boolean = BACK_OFFICE
): boolean {
  if (backOffice) return isAdmin || previentPlanning(profil, planning.key)
  return peutPrevenir(planning, isAdmin, profil?.notify ?? [],
    backOffice ? profil?.publieParRole ?? [] : [], backOffice ? profil?.notifieParRole ?? [] : [])
}

// ─── Lecture publique de l'état de publication (REST Firestore, sans auth) ─────
// Les pages planning sont consultées sans compte → lecture publique du doc
// planningReleases/{key}_{year}. Doc absent = rien de publié ; erreur réseau aussi, mais notée au journal des lectures.

const FS_DOCS =
  "https://firestore.googleapis.com/v1/projects/gcclouange/databases/(default)/documents"

// Le dernier état lu de chaque année : ce qu'une lecture ratée rend, plutôt que « rien de publié ».
const derniersPublies = new Map<string, string[]>()

export async function getPublishedQuarters(key: string, year: number): Promise<string[]> {
  noterLecture()
  const retenir = (publies: string[]) => { derniersPublies.set(`${key}_${year}`, publies); return publies }
  try {
    const res = await fetch(`${FS_DOCS}/planningReleases/${key}_${year}`, { cache: "no-store", signal: delaiMax(8_000) })
    if (res.status === 404) return retenir([])
    if (!res.ok) throw new Error(`Publication ${key} ${year} : réponse ${res.status}`)
    const raw = (await res.json()) as {
      fields?: { published?: { arrayValue?: { values?: { stringValue?: string }[] } } }
    }
    return retenir((raw.fields?.published?.arrayValue?.values ?? [])
      .map((v) => v.stringValue ?? "")
      .filter(Boolean))
  } catch {
    const connus = derniersPublies.get(`${key}_${year}`)
    noterEchec(nomPublication(key, year), () => getPublishedQuarters(key, year), !!connus)
    return connus ?? []
  }
}

/**
 * Lot 3 (PG36) : ce qui a été annoncé de chaque trimestre d'une année (champ `annonces` du même
 * document), par trimestre. Document absent = aucun état ; illisible = `null` (l'appelant garde ce qu'il sait).
 */
export async function lireAnnonces(key: string, year: number): Promise<Record<string, EtatAnnonce> | null> {
  type Champs = Record<string, { stringValue?: string; mapValue?: { fields?: Champs } }>
  try {
    const res = await fetch(`${FS_DOCS}/planningReleases/${key}_${year}`, { cache: "no-store" })
    if (res.status === 404) return {}
    if (!res.ok) return null
    const raw = (await res.json()) as { fields?: { annonces?: { mapValue?: { fields?: Champs } } } }
    const out: Record<string, EtatAnnonce> = {}
    for (const [tri, v] of Object.entries(raw.fields?.annonces?.mapValue?.fields ?? {})) {
      const f = v.mapValue?.fields ?? {}
      const cases: Record<string, string> = {}
      for (const [k, x] of Object.entries(f.cases?.mapValue?.fields ?? {})) if (x.stringValue) cases[k] = x.stringValue
      out[tri] = { cases, le: f.le?.stringValue, par: f.par?.stringValue, publieLe: f.publieLe?.stringValue }
    }
    return out
  } catch {
    return null
  }
}

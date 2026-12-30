// Outils des routes /api/equipes/* (serveur seulement, Admin SDK).

import { adminDb } from "@/lib/push/admin";
import { canEditerEquipes, isAdminEmail } from "@/lib/access";
import { BACK_OFFICE } from "@/lib/backOffice";
import { peutChangerReferents, type ProfilOrganigramme } from "@/lib/acces/organigramme";
import { HttpError } from "@/lib/evenements/serveur";
import { rattachementDe } from "./organigramme";
import { comptesCites, groupeDe, lireGroupe, recopieDeGroupe } from "@/lib/groupes/organigramme";
import { COMITES, TABLE_GROUPES, type GroupeId } from "@/lib/groupes/table";
import type { MembreEquipe } from "@/types/equipe";
import type { OrganigrammeGroupe } from "@/types/groupe";

/** Droit de tenir l'organigramme, revérifié ici : admin, ou profil portant le
 *  droit `equipes` (miroir de canEditerEquipes et de isEquipier). C'est ce
 *  contrôle qui remplace `allow update` sur users/{uid}, resté aux admins.
 *  Lot AO (`backOffice`, A2) : plus de case — quiconque tient quelque chose (`tientOrganigramme` : Orga, un
 *  référent d'équipe, un référent de sous-équipe). La route ne fait que recalculer depuis l'organigramme, sur des
 *  comptes qu'on lui désigne : l'ouvrir à tous ces profils est sans risque. */
export async function exigerDroitEquipes(
  user: { uid: string; email: string } | null,
  db: FirebaseFirestore.Firestore = adminDb(),
  backOffice: boolean = BACK_OFFICE,
): Promise<void> {
  if (!user) throw new HttpError(401, "Non authentifié");
  if (isAdminEmail(user.email)) return;
  const data = (await db.collection("users").doc(user.uid).get()).data() as ({ equipes?: boolean } & ProfilOrganigramme) | undefined;
  if (!canEditerEquipes(user, data ?? null, backOffice)) throw new HttpError(403, "Réservé à qui tient l'organigramme");
}

type EquipeServeur = { id: string; membres: MembreEquipe[] };

export async function lireEquipes(db: FirebaseFirestore.Firestore): Promise<EquipeServeur[]> {
  const snap = await db.collection("equipes").get();
  return snap.docs.map((d) => {
    const data = d.data() as Partial<EquipeServeur>;
    return { id: d.id, membres: data.membres ?? [] };
  });
}

/** Les champs du profil que la recopie pose (lot U6, R4 ; lot 2, OG19-OG20). `groupe` à part : il ne s'écrit que
 *  lorsqu'une personne sans groupe entre dans un groupe (OG3), ou que le champ manque et que `groupeDe` le déduit. */
const LISTES = [
  "dansEquipes", "referentDe", "remplitParRole", "publieParRole", "notifieParRole",
  // Lot AO : ce que l'organigramme de l'église dit de Louange et de Régie (sous-équipes, lieux, instruments).
  "sousEquipes", "referentSous", "lieuxLouange", "lieuxRegie", "joue",
] as const;
type Listes = Record<(typeof LISTES)[number], string[]>;

/** Ce que l'organigramme de l'église et ceux des groupes disent d'un compte, pour son profil : les
 *  équipes de l'église puis le comité, dans l'ordre de `[...EQUIPES, ...COMITES]` (OG20) ; les
 *  listes par rôle ; le groupe où il entre. Un document `equipes/comite-*` n'y compte pas :
 *  `rattachementDe` ne garde que les ids de `EQUIPES`, les membres d'un comité ne viennent que de
 *  groupes/{id}. */
export function recopieDuCompte(uid: string, data: Record<string, unknown>, equipes: EquipeServeur[], groupes: OrganigrammeGroupe[]) {
  const eglise = rattachementDe(uid, equipes);
  const groupe = recopieDeGroupe(uid, groupeDe(data), groupes);
  const listes: Listes = {
    dansEquipes: [...eglise.dansEquipes, ...groupe.dansEquipes],
    referentDe: [...eglise.referentDe, ...groupe.referentDe],
    remplitParRole: groupe.remplitParRole,
    publieParRole: groupe.publieParRole,
    notifieParRole: groupe.notifieParRole,
    sousEquipes: eglise.sousEquipes,
    referentSous: eglise.referentSous,
    lieuxLouange: eglise.lieuxLouange,
    lieuxRegie: eglise.lieuxRegie,
    joue: eglise.joue,
  };
  return { listes, groupe };
}

type Ignore = { uid: string; groupe: GroupeId };

/** Ce que l'appelant peut poser comme référents (docs/spec-corrections-audit.md, A2, C7) : un référent NOUVEAU
 *  (absent de `actuel`) n'est gardé que si `peut(équipe)`. Un retrait (id présent dans `actuel`, absent de `voulu`) ne
 *  s'applique que si `peut(équipe)` : sinon l'id reste, tant que le compte figure encore dans l'équipe
 *  (`encoreDans(équipe)`) ; une ligne retirée de l'équipe retire le référent. Avec `retraitLibre`, tout retrait
 *  s'applique. L'ordre de `voulu` est conservé ; les ids gardés s'ajoutent à la suite. `peut` ne vaut que pour
 *  l'équipe éditée (`appelantPeut`) : pour les autres équipes, le profil garde ce qu'il avait. */
export function referentsPermis(
  actuel: string[],
  voulu: string[],
  peut: (equipe: string) => boolean,
  retraitLibre = false,
  encoreDans: (equipe: string) => boolean = () => true,
): string[] {
  const gardes = retraitLibre ? [] : actuel.filter((id) => !voulu.includes(id) && !peut(id) && encoreDans(id));
  return [...voulu.filter((id) => actuel.includes(id) || peut(id)), ...gardes];
}

/** `peut(équipe)` d'un appelant de la recopie : admin, ou profil relu qui peut changer les référents de l'équipe, et
 *  seulement pour l'équipe éditée (`equipe`). Sans équipe éditée (`null`, route des groupes) : faux partout, seuls
 *  les comités suivent le groupe. */
export function appelantPeut(admin: boolean, profil: ProfilOrganigramme | null, equipe: string | null): (equipe: string) => boolean {
  return (id) => id === equipe && (admin || peutChangerReferents(profil, id));
}

/** Repose, pour les comptes donnés, ce que les équipes et les groupes disent : `dansEquipes`,
 *  `referentDe` (réunions et tâches d'équipe, lot U6, R4 ; comités, lot 2), les trois listes par
 *  rôle et `groupe` (OG3, OG19, OG20). Seule écriture de profil des organigrammes ; seuls les champs
 *  changés s'écrivent, un profil inchangé n'est pas réécrit. Les deux routes (rattachement, groupes)
 *  l'appellent avec les deux organigrammes : aucune n'efface ce que l'autre a posé. Renvoie le
 *  nombre de profils modifiés et les comptes cités dans un groupe qui n'est pas le leur (OG3). */
export async function recalculerRattachement(
  db: FirebaseFirestore.Firestore,
  uids: string[],
  equipes: EquipeServeur[],
  groupes: OrganigrammeGroupe[],
  /** Appelant d'une route (pas du chemin `tous`) : `equipe` = l'équipe éditée (`null` : aucune, route des groupes) ;
   *  `peut(équipe)` = il peut changer les référents de cette équipe (voir `appelantPeut`). */
  appelant?: { peut: (equipe: string) => boolean; equipe: string | null },
): Promise<{ maj: number; ignores: Ignore[] }> {
  let maj = 0;
  const ignores: Ignore[] = [];
  for (const uid of [...new Set(uids)].filter(Boolean)) {
    const ref = db.collection("users").doc(uid);
    const snap = await ref.get();
    if (!snap.exists) continue;
    const data = snap.data() ?? {};
    const { listes, groupe } = recopieDuCompte(uid, data, equipes, groupes);
    ignores.push(...groupe.ignores.map((g) => ({ uid, groupe: g })));
    if (appelant) {
      // `referentDe` : ids d'équipes, et de comités (tirés de groupes/{id}, dont président et VP ne s'écrivent que par
      // un admin : ajout et retrait libres) ; un id d'une autre équipe que l'équipe éditée reste tel que le profil
      // l'avait, tant que le compte figure dans l'équipe. `referentSous` : sous-équipes de Louange, qui ne changent
      // que si l'équipe éditée est Louange (on sort librement d'une sous-équipe).
      listes.referentDe = referentsPermis((data.referentDe as string[] | undefined) ?? [], listes.referentDe,
        (id) => COMITES.includes(id) || appelant.peut(id), false, (id) => listes.dansEquipes.includes(id));
      const referentSousActuel = (data.referentSous as string[] | undefined) ?? [];
      listes.referentSous = appelant.equipe === "louange"
        ? referentsPermis(referentSousActuel, listes.referentSous, () => appelant.peut("louange"), true)
        : referentSousActuel;
    }
    const changes: Record<string, unknown> = {};
    for (const k of LISTES) {
      if (((data[k] as string[] | undefined) ?? []).join(",") !== listes[k].join(",")) changes[k] = listes[k];
    }
    // Le groupe déduit s'écrit aussi : les règles Firestore ne lisent que le champ `groupe` (audit lot 3).
    if (groupe.groupe && (groupe.entre || typeof data.groupe !== "string")) changes.groupe = groupe.groupe;
    if (Object.keys(changes).length === 0) continue;
    await ref.update(changes);
    maj++;
  }
  return { maj, ignores };
}

/** Un référent que l'organigramme annonce et que le profil n'a pas encore. `equipe` : une équipe, ou `louange:<s>` pour
 *  une sous-équipe. */
export type ReferentNouveau = { uid: string; nom: string; equipe: string };
export const cleReferent = (r: Pick<ReferentNouveau, "uid" | "equipe">) => `${r.uid}|${r.equipe}`;

/** « Recalculer depuis l'organigramme » (bouton admin, lot U6, R4) : pose les champs recopiés de
 *  tous les comptes rangés dans une équipe ou cités dans un groupe (lot 2, OG20) — les profils
 *  d'avant R4 ne les ont pas — et de ceux qui portent encore un comité ou un droit par rôle sans
 *  être cités (une recopie qui a échoué après une écriture) : ils les perdent.
 *  Un référent se nomme par un admin seul (lot RS, Q16) : ceux que l'organigramme ajoute sont d'abord rendus
 *  (`nouveaux`), sans rien écrire ; l'admin les lit et les renvoie dans `confirmes` (`cleReferent`). */
export async function recalculerDepuisOrganigramme(
  db: FirebaseFirestore.Firestore,
  confirmes: readonly string[] = [],
): Promise<{ maj: number; nouveaux: ReferentNouveau[] }> {
  const [equipes, groupes, users] = await Promise.all([lireEquipes(db), lireGroupes(db), db.collection("users").get()]);
  const restes = users.docs.filter((d) => {
    const x = d.data();
    const liste = (k: string) => (Array.isArray(x[k]) ? (x[k] as string[]) : []);
    return [...liste("dansEquipes"), ...liste("referentDe")].some((id) => COMITES.includes(id))
      || ["remplitParRole", "publieParRole", "notifieParRole", "sousEquipes", "referentSous", "lieuxLouange", "lieuxRegie", "joue"].some((k) => liste(k).length > 0)
      || (typeof x.groupe !== "string" && groupeDe(x) !== null);
  }).map((d) => d.id);
  const uids = [...equipes.flatMap((e) => e.membres.map((m) => m.uid)), ...groupes.flatMap(comptesCites), ...restes];
  const cites = new Set(uids);
  const nouveaux = users.docs.filter((d) => cites.has(d.id)).flatMap((d) => {
    const x = d.data();
    const liste = (k: string) => (Array.isArray(x[k]) ? (x[k] as string[]) : []);
    const { listes } = recopieDuCompte(d.id, x, equipes, groupes);
    // Les comités viennent de groupes/{id}, dont président et VP ne s'écrivent que par un admin.
    const equipesNouvelles = listes.referentDe.filter((id) => !COMITES.includes(id) && !liste("referentDe").includes(id));
    const sousNouvelles = listes.referentSous.filter((id) => !liste("referentSous").includes(id)).map((id) => `louange:${id}`);
    const nom = [x.firstName, x.lastName].filter(Boolean).join(" ") || String(x.planningName ?? d.id);
    return [...equipesNouvelles, ...sousNouvelles].map((equipe) => ({ uid: d.id, nom, equipe }));
  });
  const aConfirmer = nouveaux.filter((r) => !confirmes.includes(cleReferent(r)));
  if (aConfirmer.length) return { maj: 0, nouveaux };
  return { maj: (await recalculerRattachement(db, uids, equipes, groupes)).maj, nouveaux: [] };
}

/** Les cinq documents groupes/{id} (lot 2), lus avec les défauts du modèle ; un document absent
 *  se lit vide (un groupe dont aucun admin n'a encore nommé personne). */
export async function lireGroupes(db: FirebaseFirestore.Firestore): Promise<OrganigrammeGroupe[]> {
  const snap = await db.collection("groupes").get();
  return TABLE_GROUPES.map((def) => lireGroupe(def.id, snap.docs.find((d) => d.id === def.id)?.data()));
}

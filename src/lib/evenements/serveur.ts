// Outils partagés des routes /api/evenements/* (serveur seulement).

import { NextResponse, type NextRequest } from "next/server";
import { verifyIdToken } from "@/lib/push/admin";
import { uidsForCategory } from "@/lib/push/recipients";
import { canEditEvenement, canInscrireEvenement, equipeDuPour } from "@/lib/access";
import type { ProfilOrganigramme } from "@/lib/acces/organigramme";
import { NOM_INVITE_MAX, NOM_INVITE_MIN, SANS_NOM, aCommence, invitesParMembre, nowIsoParis, refusInscription, type RefusInscription } from "@/lib/evenements/agenda";

export { SANS_NOM };
import { membresDeLEquipe } from "@/lib/taches/serveur";
import type { Evenement, Invite } from "@/types/evenement";

export class HttpError extends Error {
  /** `code` : court, renvoyé au client qui traduit le refus (src/lib/evenements/inscription.ts). */
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

export const ID = /^[\w-]+$/;

/** Utilisateur du jeton, ou null s'il n'y en a pas ; 401 si le jeton est invalide. */
export async function optionalUser(req: NextRequest): Promise<{ uid: string; email: string } | null> {
  const authz = req.headers.get("authorization") ?? "";
  const token = authz.startsWith("Bearer ") ? authz.slice(7) : "";
  if (!token) return null;
  try {
    const decoded = await verifyIdToken(token);
    return { uid: decoded.uid, email: (decoded.email ?? "").toLowerCase() };
  } catch {
    throw new HttpError(401, "Token invalide");
  }
}

export function errorResponse(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message, ...(e.code ? { code: e.code } : {}) }, { status: e.status });
  return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
}

/** Membres concernés par un évènement : toute l'église, les membres de la
 *  section visée, ceux de l'équipe pour une réunion ou un évènement d'équipe
 *  (lot U6, R4 ; retouches v18 D23 ; EQ20 : `membresDeLEquipe`, Louange élargi,
 *  ce que lisent les règles), lus dans la même base. */
export async function destinatairesEvenement(db: FirebaseFirestore.Firestore, e: Pick<Evenement, "pour">): Promise<string[]> {
  const equipe = equipeDuPour(e.pour);
  if (e.pour === "eglise") return (await db.collection("users").get()).docs.map((d) => d.id);
  return equipe ? membresDeLEquipe(equipe, db) : uidsForCategory(e.pour);
}

const REFUS: Record<RefusInscription, string> = {
  externe: "Les inscriptions se font sur un formulaire externe.",
  fermee: "Les inscriptions sont fermées.",
  pasEncore: "Les inscriptions ne sont pas encore ouvertes.",
  terminee: "Les inscriptions sont closes.",
  commencee: "L'évènement a déjà commencé.",
  complet: "Il n'y a plus assez de places.",
};

/** Places (personnes + invités) offertes aux inscriptions sans compte, par évènement. */
export const PLAFOND_SANS_COMPTE = 60;

/** Invités ajoutés en un appel, au plus. */
export const AJOUTS_MAX = 10;

/** Les noms d'invités d'une requête : une liste de textes valides, ou null (requête refusée en 400). */
export function nomsInvitesValides(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > AJOUTS_MAX) return null;
  const noms = v.map((n) => (typeof n === "string" ? n.trim().replace(/\s+/g, " ") : ""));
  return noms.every((n) => n.length >= NOM_INVITE_MIN && n.length <= NOM_INVITE_MAX) ? noms : null;
}

/** Deux noms d'invité égaux à la casse près sont le même invité. */
const cleNom = (n: string) => n.toLocaleLowerCase("fr");

const lireListe = (snap: { exists: boolean; data: () => FirebaseFirestore.DocumentData | undefined } | null): Invite[] =>
  snap?.exists && Array.isArray(snap.data()?.liste) ? (snap.data()!.liste as Invite[]) : [];

/** L'inscription de /api/evenements/inscription, base passée (testable) : avec compte, une place au
 *  nom du profil (id = uid) et, lot BA, les invités nommés `ajouter` ajoutés à sa liste (document
 *  `invites/{uid}`, lu par le membre et par qui gère) ; un membre déjà inscrit sans ajout ne change rien,
 *  et un nom déjà dans sa liste ne s'ajoute pas deux fois (appel rejouable).
 *  Sans compte, `nomLibre` et `invites` en nombre, id aléatoire. Le compteur, la place et les invités
 *  s'écrivent dans une même transaction. HttpError 403 (sans compte refusé, évènement d'équipe pour qui
 *  ne le voit pas, retouches v18 E6), 404, 409 (refus de la période, `tropDInvites`, `nomsInvites`). */
export async function inscrire(
  db: FirebaseFirestore.Firestore,
  user: { uid: string; email: string } | null,
  { evenementId, invites, nomLibre, ajouter = [] }: { evenementId: string; invites: number; nomLibre: string; ajouter?: string[] },
) {
  // Un client resté en cache (PWA) envoie encore un nombre d'invités sans leurs noms (lot BA, § 5.1).
  if (user && invites > 0 && !ajouter.length) throw new HttpError(409, "Recharge la page pour donner le nom de tes invités.", "nomsInvites");
  const ref = db.collection("evenements").doc(evenementId);
  let nom = nomLibre;
  let profil: Parameters<typeof canInscrireEvenement>[1] = null;
  if (user) {
    // Le profil entier : ses sections et ses équipes (Louange élargi) décident de l'accès (E6).
    const p = (await db.collection("users").doc(user.uid).get()).data() as { firstName?: string; lastName?: string; email?: string; serviceRoles?: Record<string, unknown>; dansEquipes?: string[] } | undefined;
    nom = [p?.firstName, p?.lastName].filter(Boolean).join(" ").trim() || p?.email || user.email;
    profil = p ?? null;
  }

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, "Évènement introuvable", "introuvable");
    const e = snap.data() as Evenement;
    if (!user && !e.sansCompte) throw new HttpError(403, "Inscription réservée aux membres connectés.", "reserveMembres");
    // Évènement d'équipe (retouches v18, E6 ; EQ20) : ceux qui le voient seulement.
    if (!canInscrireEvenement(user, profil, e)) throw new HttpError(403, "Évènement réservé aux membres de l'équipe.", "reserveEquipe");
    const iid = user ? user.uid : ref.collection("inscriptions").doc().id;
    const iref = ref.collection("inscriptions").doc(iid);
    const lref = ref.collection("invites").doc(iid);
    const existing = user ? await tx.get(iref) : null;
    const liste = user ? lireListe(await tx.get(lref)) : [];
    const avant = existing?.exists ? ((existing.data()?.invites as number) ?? 0) : 0;
    // Rejouable : un nom déjà dans la liste du membre ne s'ajoute pas deux fois (réponse perdue, puis
    // « Confirmer » ou « Ajouter » renvoyé ; relecture de fin de lot BA).
    // Un même nom deux fois dans la requête ne compte qu'une fois (deux invités du même nom ne se distinguent pas).
    const deja = new Set(liste.map((g) => cleNom(g.nom)));
    ajouter = ajouter.filter((n) => !deja.has(cleNom(n)) && (deja.add(cleNom(n)), true));
    // Un membre déjà inscrit qui n'ajoute personne : rien ne change (le retrait passe par la désinscription).
    if (existing?.exists && !ajouter.length) {
      const mine = { id: iid, uid: user!.uid, nom: existing.data()?.nom as string, invites: avant, createdAt: existing.data()?.createdAt as string };
      return { inscrits: e.inscrits ?? 0, mine, invites: liste };
    }
    // Un membre déjà inscrit n'ajoute plus d'invité une fois l'évènement commencé, même « Ouvertes » forcées : l'écran
    // ne l'offre plus, et il ne pourrait plus le retirer (son retrait se ferme au début). Décision déléguée, 12/12.
    if (existing?.exists && ajouter.length && aCommence(e, nowIsoParis())) throw new HttpError(409, REFUS.commencee, "commencee");
    const total = user ? avant + ajouter.length : invites;
    if (user && ajouter.length && total > invitesParMembre(e)) {
      throw new HttpError(409, "Tu as atteint le nombre d'invités permis.", "tropDInvites");
    }
    const prev = existing?.exists ? 1 + avant : 0;
    const sansMoi = (e.inscrits ?? 0) - prev;
    const refus = refusInscription({ ...e, inscrits: sansMoi }, total, nowIsoParis());
    if (refus) throw new HttpError(409, REFUS[refus], refus);
    // Plafond des places sans compte, tenu dans la même transaction.
    const sansCompte = e.inscritsSansCompte ?? 0;
    if (!user && sansCompte + 1 + invites > PLAFOND_SANS_COMPTE) {
      throw new HttpError(409, "La limite des inscriptions sans compte est atteinte.", "limiteSansCompte");
    }
    const maintenant = new Date().toISOString();
    const createdAt = existing?.exists ? (existing.data()?.createdAt as string) : maintenant;
    const inscrits = sansMoi + 1 + total;
    const nouvelle = [...liste, ...ajouter.map((n) => ({ id: ref.collection("invites").doc().id, nom: n, le: maintenant }))];
    tx.set(iref, { uid: user?.uid ?? null, nom, invites: total, createdAt });
    if (user && ajouter.length) tx.set(lref, { parUid: user.uid, parNom: nom, liste: nouvelle });
    tx.update(ref, user ? { inscrits } : { inscrits, inscritsSansCompte: sansCompte + 1 + invites });
    return { inscrits, mine: { id: iid, uid: user?.uid ?? null, nom, invites: total, createdAt }, invites: nouvelle };
  });
}

/** La désinscription de /api/evenements/desinscription, base passée (testable). Sans `inviteId` : l'inscription
 *  entière, avec les invités du membre (document `invites` supprimé). Avec `inviteId` : ce seul invité, une place
 *  rendue. Le membre lui-même tant que l'évènement n'a pas commencé ; organisateur, coordination et admins
 *  (`canEditEvenement`) à tout moment. HttpError 403, 404, 409 (`commencee`). */
export async function desinscrire(
  db: FirebaseFirestore.Firestore,
  user: { uid: string; email: string },
  { evenementId, inscriptionId, inviteId }: { evenementId: string; inscriptionId: string | null; inviteId: string | null },
) {
  const ref = db.collection("evenements").doc(evenementId);
  const profile = ((await db.collection("users").doc(user.uid).get()).data() ?? null) as ({ coordination?: boolean } & ProfilOrganigramme) | null; // Lot RS : `responsabilites` (orga) y passe

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, "Évènement introuvable", "introuvable");
    const e = { id: snap.id, ...snap.data() } as Evenement;
    const gestion = canEditEvenement(user, profile, e);
    const iid = inscriptionId ?? user.uid;
    if (iid !== user.uid && !gestion) throw new HttpError(403, "Non autorisé", "nonAutorise");
    const iref = ref.collection("inscriptions").doc(iid);
    const lref = ref.collection("invites").doc(iid);
    const ins = await tx.get(iref);
    const liste = lireListe(await tx.get(lref));
    // Rejouable, comme le retrait d'un invité : ma place déjà rendue (réponse perdue, puis « Me désinscrire » renvoyé)
    // rend l'état du moment, rien ne s'écrit (audit, n° 200).
    if (!ins.exists && iid === user.uid && !inviteId) return { inscrits: e.inscrits ?? 0, invites: [] as Invite[] };
    if (!ins.exists) throw new HttpError(404, "Inscription introuvable", "inscriptionIntrouvable");
    if (iid === user.uid && !gestion && aCommence(e, nowIsoParis())) throw new HttpError(409, "L'évènement a déjà commencé.", "commencee");
    const invites = (ins.data()?.invites as number) ?? 0;

    if (inviteId) {
      const reste = liste.filter((i) => i.id !== inviteId);
      if (inviteId === SANS_NOM && invites - liste.length <= 0) throw new HttpError(404, "Invité introuvable", "inviteIntrouvable");
      // Rejouable : un invité nommé déjà retiré (réponse perdue, puis « Retirer » renvoyé) ne lève plus 404 ; rien ne
      // s'écrit et l'état du moment est rendu, pour que l'écran retire la ligne (relecture du 12/12). Un invité sans
      // nom ne se rejoue pas : rien ne distingue le même du suivant.
      if (inviteId !== SANS_NOM && reste.length === liste.length) return { inscrits: e.inscrits ?? 0, invites: liste, nombre: invites };
      const inscrits = Math.max(0, (e.inscrits ?? 0) - 1);
      tx.update(iref, { invites: Math.max(0, invites - 1) });
      if (inviteId !== SANS_NOM) {
        if (reste.length) tx.update(lref, { liste: reste });
        else tx.delete(lref);
      }
      // Un invité d'une inscription sans compte rend aussi sa place au plafond des inscriptions sans compte.
      const sansCompte = !ins.data()?.uid && e.inscritsSansCompte !== undefined ? { inscritsSansCompte: Math.max(0, e.inscritsSansCompte - 1) } : {};
      tx.update(ref, { inscrits, ...sansCompte });
      return { inscrits, invites: inviteId === SANS_NOM ? liste : reste, nombre: Math.max(0, invites - 1) };
    }

    const inscrits = Math.max(0, (e.inscrits ?? 0) - 1 - invites);
    tx.delete(iref);
    tx.delete(lref);
    // Une place sans compte rend aussi sa place au plafond des inscriptions sans compte.
    const sansCompte = ins.data()?.uid ? null : Math.max(0, (e.inscritsSansCompte ?? 0) - 1 - invites);
    tx.update(ref, e.inscritsSansCompte !== undefined && sansCompte !== null ? { inscrits, inscritsSansCompte: sansCompte } : { inscrits });
    return { inscrits, invites: [] as Invite[] };
  });
}

/** Les noms d'invités à effacer (lot BA, § 3.4, Q12) : évènement disparu, ou fini depuis plus de 30 jours.
 *  `today` : « AAAA-MM-JJ ». Un évènement sans date garde ses noms tant qu'il existe. */
export function nomsInvitesPerimes(e: Pick<Evenement, "date" | "dateFin"> | null, today: string): boolean {
  if (!e) return true;
  const fin = e.dateFin || e.date;
  if (!fin) return false;
  const limite = new Date(`${today}T12:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() - 30);
  return fin < limite.toISOString().slice(0, 10);
}

/** Efface les noms d'invités périmés (cron quotidien) ; rend le nombre de documents effacés. */
export async function purgerNomsInvites(db: FirebaseFirestore.Firestore, today: string): Promise<number> {
  let n = 0;
  // Un évènement se lit une fois, pas une fois par membre qui a des invités (le cron a 60 s).
  const perimes = new Map<string, Promise<boolean>>();
  for (const doc of (await db.collectionGroup("invites").get()).docs) {
    const parent = doc.ref.parent.parent;
    if (!parent || parent.parent.id !== "evenements") continue;
    let perime = perimes.get(parent.path);
    if (!perime) {
      perime = parent.get().then((e) => nomsInvitesPerimes(e.exists ? (e.data() as Evenement) : null, today));
      perimes.set(parent.path, perime);
    }
    if (await perime) { await doc.ref.delete(); n++; }
  }
  return n;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { setlists } from "@/db/schema";
import { api, body, forbidden, notFound } from "@/lib/server/http";
import { canCreateSetlistIn, canDeleteSetlist, canEditSetlist, requireMe, requireThat } from "@/lib/server/access";
import { db } from "@/lib/server/db";
import {
  CLIENT_FIELDS, getSetlistRow, parseSetlist, toSetlist, updateSetlistRow,
} from "@/lib/server/repo/setlists";

type P = { id: string };

/** Firestore permet à tout membre connecté de lire une setlist ; le filtrage de visibilité reste côté client. */
export const GET = api<P>(async (req, { id }) => {
  await requireMe(req);
  const row = await getSetlistRow(id);
  if (!row) throw notFound("Setlist introuvable");
  return toSetlist(row);
});

/** updateSetlist(id, data) — champs donnés seulement ; `updatedAt` posé par le serveur.
 *  Partage (`editeurs`, `isPrivate`) : propriétaire ou admin. */
export const PATCH = api<P>(async (req, { id }) => {
  const me = await requireMe(req);
  const s = await getSetlistRow(id);
  if (!s) throw notFound("Setlist introuvable");
  requireThat(canEditSetlist(me, s));
  const data = await body(req);
  const patch = parseSetlist(data, CLIENT_FIELDS);
  const ownerOrAdmin = me.admin || s.ownerId === me.uid;
  const category = patch.category ?? s.category ?? "";
  const oldCategory = s.category ?? "";
  const categoryChanged = category !== oldCategory;
  const isPrivate = patch.isPrivate ?? s.isPrivate ?? false;
  const wasPrivate = s.isPrivate ?? false;
  const editeursChanged = patch.editeurs !== undefined
    && JSON.stringify(patch.editeurs) !== JSON.stringify(s.editeurs ?? []);
  const rolesChanged = patch.rolesPartage !== undefined
    && JSON.stringify(patch.rolesPartage) !== JSON.stringify(s.rolesPartage ?? {});

  if (categoryChanged && !ownerOrAdmin) {
    throw forbidden("Seul le propriétaire ou un admin peut changer la catégorie");
  }
  if ((editeursChanged || rolesChanged) && !ownerOrAdmin) {
    throw forbidden("Réservé au propriétaire");
  }
  if (patch.isPrivate !== undefined && isPrivate !== wasPrivate && !canDeleteSetlist(me, s)) {
    throw forbidden("Seul le propriétaire ou un admin autorisé peut changer la visibilité");
  }
  if ((category === "Noël" || category === "Pâques") && categoryChanged) {
    throw forbidden("Une setlist ordinaire ne peut pas devenir une setlist de fête");
  }
  if (s.fete != null && (categoryChanged || editeursChanged || rolesChanged || isPrivate)) {
    throw forbidden("Les caractéristiques d'une setlist de fête sont gérées par le serveur");
  }
  const mêmeÉtatPublic = !categoryChanged && isPrivate === wasPrivate;
  if (!isPrivate && !me.admin && !mêmeÉtatPublic && !canCreateSetlistIn(me, category)) {
    throw forbidden("Tu ne peux pas rendre cette setlist publique dans cette catégorie");
  }
  await updateSetlistRow(id, data, CLIENT_FIELDS);
  return { ok: true };
});

/** deleteSetlist(id) — suppression définitive : propriétaire ou admin (sinon 403, jamais « réussi » à tort). */
export const DELETE = api<P>(async (req, { id }) => {
  const me = await requireMe(req);
  const s = await getSetlistRow(id);
  if (!s) throw notFound("Setlist introuvable");
  requireThat(canDeleteSetlist(me, s));
  await db.delete(setlists).where(eq(setlists.id, id));
  return { ok: true };
});

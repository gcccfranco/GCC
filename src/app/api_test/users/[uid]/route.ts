export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { api, body, ident, notFound } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { getUser, saveProfile, toProfile } from "@/lib/server/repo/users";

type P = { uid: string };

/** Firestore permet à tout membre connecté de lire un profil. */
export const GET = api<P>(async (req, { uid }) => {
  await requireMe(req);
  const row = await getUser(ident(uid, "uid"));
  if (!row) throw notFound("Profil introuvable");
  return toProfile(row);
});

/** Firestore : l'intéressé crée son profil avec droits vides ; seuls les admins modifient ensuite. */
export const PATCH = api<P>(async (req, { uid }) => {
  const me = await requireMe(req);
  const id = ident(uid, "uid");
  const patch = await body(req);
  return toProfile(await saveProfile(id, patch, me));
});

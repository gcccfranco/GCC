export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { setlists } from "@/db/schema";
import { api, forbidden, notFound } from "@/lib/server/http";
import { canDeleteSetlist, requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";
import { getSetlistRow } from "@/lib/server/repo/setlists";

type P = { id: string };

async function changerCorbeille(id: string, uid: string, supprimer: boolean) {
  const values = supprimer
    ? { supprimeeLe: new Date().toISOString(), supprimeePar: uid }
    : { supprimeeLe: null, supprimeePar: null };
  await db.update(setlists).set(values).where(eq(setlists.id, id));
}

async function verifierDroit(req: NextRequest, id: string) {
  const me = await requireMe(req);
  const setlist = await getSetlistRow(id);
  if (!setlist) throw notFound("Setlist introuvable");
  if (!canDeleteSetlist(me, setlist)) throw forbidden();
  return me;
}

/** Met une setlist à la corbeille ; l'auteur et l'heure sont fixés côté serveur. */
export const POST = api<P>(async (req, { id }) => {
  const me = await verifierDroit(req, id);
  await changerCorbeille(id, me.uid, true);
  return { ok: true };
});

/** Restaure une setlist de la corbeille, avec le même droit que sa suppression. */
export const DELETE = api<P>(async (req, { id }) => {
  const me = await verifierDroit(req, id);
  await changerCorbeille(id, me.uid, false);
  return { ok: true };
});

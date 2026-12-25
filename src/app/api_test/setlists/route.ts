export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { asc, desc, gt, gte, or, sql } from "drizzle-orm";
import { setlists } from "@/db/schema";
import { api, body, created, dateJour, forbidden, intQuery } from "@/lib/server/http";
import { canCreateSetlistIn, requireMe } from "@/lib/server/access";
import { newId } from "@/lib/server/ids";
import { BACK_OFFICE } from "@/lib/backOffice";
import {
  CLIENT_FIELDS, NON_CORBEILLE, NON_BROUILLON, PUBLIQUES, SANS_FETES, insertSetlist, listSetlists,
  parseSetlist, toSetlist, visible,
} from "@/lib/server/repo/setlists";

/** Lectures de la collection (le client choisit son mode par la query) :
 *  - (rien)              getSetlists        — publiques : ni privées, ni brouillons, ni fêtes interdites, ni corbeille.
 *  - ?from=AAAA-MM-JJ    getSetlistsFrom    — datées de ce jour ou après, par date, `max` au plus (30). Brouillons inclus
 *                        (le client les trie) ; les privées des autres ne sont plus renvoyées du tout.
 *  - ?depuis=AAAA-MM-JJ  getSetlistsDepuis  — comme (rien), bornées par la date (tableau de bord du Back-Office).
 *  - ?since=<ms>&max=<n> getSetlistsSince   — créées OU modifiées après `since`, les plus récentes d'abord (cloche). */
export const GET = api(async (req) => {
  const me = await requireMe(req);
  const sp = req.nextUrl.searchParams;

  if (sp.has("fete")) {
    if (!BACK_OFFICE) return [];
    const programme = sp.get("fete") ?? "";
    const rows = await listSetlists(
      [sql`${setlists.fete}::jsonb ->> 'programme' = ${programme}`, NON_BROUILLON, NON_CORBEILLE],
      [asc(setlists.date)],
    );
    return rows.map(toSetlist);
  }
  if (sp.has("from")) {
    const rows = await listSetlists(
      [gte(setlists.date, dateJour(sp.get("from"), "from")), SANS_FETES, visible(me), NON_CORBEILLE],
      [asc(setlists.date)], intQuery(req.nextUrl, "max", 30, 200));
    return rows.map(toSetlist);
  }
  if (sp.has("depuis")) {
    return (await listSetlists([gte(setlists.date, dateJour(sp.get("depuis"), "depuis")), PUBLIQUES, NON_CORBEILLE])).map(toSetlist);
  }
  if (sp.has("since")) {
    const ms = Number(sp.get("since")) || 0;
    const d = new Date(ms);
    const rows = await listSetlists(
      [PUBLIQUES, NON_CORBEILLE, ms > 0 ? or(gt(setlists.createdAt, d), gt(setlists.updatedAt, d)) : undefined],
      [sql`greatest(${setlists.createdAt}, coalesce(${setlists.updatedAt}, ${setlists.createdAt})) desc`],
      intQuery(req.nextUrl, "max", 50, 200));
    return rows.map(toSetlist);
  }
  return (await listSetlists([PUBLIQUES, NON_CORBEILLE], [desc(setlists.createdAt)])).map(toSetlist);
});

/** createSetlist(data) → { id } — le propriétaire est le compte connecté ; `createdAt` est posé par le serveur. */
export const POST = api(async (req) => {
  const me = await requireMe(req);
  const data = await body(req);
  const parsed = parseSetlist(data, CLIENT_FIELDS);
  const category = parsed.category ?? "";
  const isPrivate = parsed.isPrivate ?? false;
  if (category === "Noël" || category === "Pâques") {
    throw forbidden("Les setlists de fête sont créées par le serveur");
  }
  if (!isPrivate && !canCreateSetlistIn(me, category)) {
    throw forbidden("Tu ne peux pas créer de setlist publique dans cette catégorie");
  }
  const id = newId();
  await insertSetlist(data, CLIENT_FIELDS, id, me.uid);
  return created({ id });
});


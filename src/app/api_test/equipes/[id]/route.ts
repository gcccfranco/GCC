export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { and, eq } from "drizzle-orm";
import { equipes } from "@/db/schema";
import type { MembreEquipe } from "@/types/equipe";
import { api, bad, body, ident, modifieEntreTemps } from "@/lib/server/http";
import { canEditerEquipes, requireMe, requireThat } from "@/lib/server/access";
import { db, first, stamp } from "@/lib/server/db";

/** saveEquipe(id, membres, par, version?) — réécrit la liste des membres en bloc.
 *  Avec `version` (le jeton lu) : seulement si personne n'a modifié l'équipe depuis, sinon 409
 *  `{ code: "MODIFIE_ENTRE_TEMPS", prenom }` et rien n'est écrit. Sans version : écrit tel quel (crée si besoin).
 *  `par` vient du compte connecté, jamais du corps. Rend `{ version }`. */
export const PUT = api<{ id: string }>(async (req, { id }) => {
  const me = await requireMe(req);
  ident(id, "id");
  requireThat(canEditerEquipes(me, id));
  const b = await body<{ membres?: unknown; version?: unknown }>(req);
  if (!Array.isArray(b.membres) || b.membres.length > 500) throw bad("membres : liste attendue");
  const membres = b.membres as MembreEquipe[];
  const version = typeof b.version === "string" && b.version ? b.version : null;
  const par = { parUid: me.uid, parNom: me.nom };

  if (version === null) {
    const cur = first(await db.select().from(equipes).where(eq(equipes.id, id)));
    const updatedAt = stamp(cur?.updatedAt);
    await db.insert(equipes).values({ id, membres, updatedAt, ...par })
      .onConflictDoUpdate({ target: equipes.id, set: { membres, updatedAt, ...par } });
    return { version: updatedAt };
  }
  const updatedAt = stamp(version);
  const done = await db.update(equipes).set({ membres, updatedAt, ...par })
    .where(and(eq(equipes.id, id), eq(equipes.updatedAt, version))).returning({ id: equipes.id });
  if (!done.length) {
    const actuel = first(await db.select().from(equipes).where(eq(equipes.id, id)));
    throw modifieEntreTemps(actuel?.parNom ?? "");
  }
  return { version: updatedAt };
});

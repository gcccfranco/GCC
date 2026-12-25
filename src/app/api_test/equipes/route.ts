export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { equipes } from "@/db/schema";
import { api } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { db } from "@/lib/server/db";

/** listEquipes() — toutes les équipes (lecture : tout connecté). `version` = jeton à rendre à l'écriture.
 *  Une panne renvoie 5xx : le client en tient compte (`strict`) au lieu de la lire comme « aucune équipe ». */
export const GET = api(async (req) => {
  await requireMe(req);
  return (await db.select().from(equipes)).map((r) => ({
    id: r.id, membres: r.membres, updatedAt: r.updatedAt ?? "", parUid: r.parUid ?? "", parNom: r.parNom ?? "",
    version: r.updatedAt,
  }));
});

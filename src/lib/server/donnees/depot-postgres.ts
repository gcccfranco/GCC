import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { COLLECTIONS } from "@/db/schema/documents";
import type { Depot, Doc } from "./types";

/** La base, ou la transaction en cours. */
type Executeur = Pick<typeof db, "select" | "insert" | "delete" | "execute" | "transaction">;
type Ligne = (typeof COLLECTIONS)["setlists"]["$inferSelect"];

const versDoc = ({ creeLe, modifieLe, ...reste }: Ligne): Doc => ({
  ...reste,
  creeLe: creeLe.toISOString(),
  modifieLe: modifieLe.toISOString(),
});

function depot(base: Executeur): Depot {
  return {
    async lire(cle, parent, id) {
      const t = COLLECTIONS[cle];
      const [ligne] = await base.select().from(t).where(and(eq(t.parent, parent), eq(t.id, id))).limit(1);
      return ligne ? versDoc(ligne) : null;
    },
    async lister(cle, parent) {
      const t = COLLECTIONS[cle];
      const lignes = await base.select().from(t).where(parent === null ? undefined : eq(t.parent, parent));
      return lignes.map(versDoc);
    },
    async ecrire(cle, parent, id, donnees) {
      const t = COLLECTIONS[cle];
      const nouveau = { donnees, version: randomUUID(), modifieLe: new Date() };
      const [ligne] = await base
        .insert(t)
        .values({ parent, id, ...nouveau })
        .onConflictDoUpdate({ target: [t.parent, t.id], set: nouveau })
        .returning();
      return versDoc(ligne);
    },
    async supprimer(cle, parent, id) {
      const t = COLLECTIONS[cle];
      await base.delete(t).where(and(eq(t.parent, parent), eq(t.id, id)));
    },
    verrouiller(cle, parent, id, f) {
      return base.transaction(async (tx) => {
        // Verrou jusqu'à la fin de la transaction, même si le document n'existe pas encore.
        const nom = JSON.stringify([cle, parent, id]);
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${nom}, 0))`);
        return f(depot(tx));
      });
    },
  };
}

/** Pour les routes serveur : lire et écrire sans passer par les droits. */
export const depotPostgres: Depot = depot(db);

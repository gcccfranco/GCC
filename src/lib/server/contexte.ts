import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyIdToken } from "@/lib/push/admin";
import type { Contexte, Donnees } from "./droits";

/** La ligne `users` sous la forme attendue par les droits. */
export function documentProfil({ id, autres, createdAt, ...champs }: typeof users.$inferSelect): Donnees {
  return { ...autres, ...champs };
}

/** Qui fait la requête ? null = jeton refusé (répondre 401). Sans en-tête = visiteur. */
export async function lireContexte(req: Request): Promise<Contexte | null> {
  const entete = req.headers.get("authorization");
  if (!entete) return { auth: null, profil: null };
  const jeton = entete.match(/^Bearer (.+)$/)?.[1];
  if (!jeton) return null;
  const decode = await verifyIdToken(jeton).catch(() => null);
  if (!decode) return null;
  const [ligne] = await db.select().from(users).where(eq(users.id, decode.uid)).limit(1);
  return {
    auth: { uid: decode.uid, email: decode.email ?? "" },
    profil: ligne ? documentProfil(ligne) : null,
  };
}

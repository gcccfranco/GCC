import "server-only";
import { verifyIdToken } from "@/lib/push/admin";
import type { Contexte, Donnees } from "./droits";
import type { User } from "@/db/schema";
import { getUser } from "./repo/users";

/** La ligne `users` sous la forme attendue par les droits. */
export function documentProfil({ id, ...champs }: User): Donnees {
  return { uid: id, ...champs };
}

/** Qui fait la requête ? null = jeton refusé (répondre 401). Sans en-tête = visiteur. */
export async function lireContexte(req: Request): Promise<Contexte | null> {
  const entete = req.headers.get("authorization");
  if (!entete) return { auth: null, profil: null };
  const jeton = entete.match(/^Bearer (.+)$/)?.[1];
  if (!jeton) return null;
  const decode = await verifyIdToken(jeton).catch(() => null);
  if (!decode) return null;
  const profil = await getUser(decode.uid);
  return {
    auth: { uid: decode.uid, email: decode.email ?? "" },
    profil: profil ? documentProfil(profil) : null,
  };
}

import type { Equipe, MembreEquipe } from "@/types/equipe";
import { ModifieEntreTemps } from "./programmes";
import { checkPostgresApi, fetchPostgresApi } from "./api";
import { authHeader } from "./setlists";
import { viderCacheProfils } from "./users";

// Organigramme (lot 16, docs/spec-organigramme.md) : equipes/{id} en REST comme
// le reste. Droits : firestore.rules (isEquipier) et canEditerEquipes
// (src/lib/access.ts). Le rattachement qui en découle ne s'écrit jamais d'ici —
// le profil reste fermé au navigateur : c'est /api/equipes/rattachement qui le pose.

/** Toutes les équipes. Une réponse en erreur donne une liste vide, sauf avec `strict` : elle lève alors
 *  (l'aperçu de Moi ne la prend pas pour « aucune équipe »). */
export async function listEquipes({ strict = false }: { strict?: boolean } = {}): Promise<Equipe[]> {
  try {
    const res = await fetchPostgresApi("/api_test/equipes");
    await checkPostgresApi(res);
    return await res.json() as Equipe[];
  } catch (error) {
    if (strict) throw error;
    return [];
  }
}

/** Réécrit la liste des membres en bloc (une liste, pas un ensemble de retouches), à la condition que personne
 *  n'ait modifié le document depuis la lecture (`version`, comme `enregistrerGroupe`) ; sans version, le document
 *  est écrit tel quel. Le PATCH porte un masque : l'ancien champ de rattachement, que le relevé de la migration lit
 *  encore (EQ-E), n'est ni écrit ni effacé. Refusé parce que le document a changé : `ModifieEntreTemps`, rien
 *  n'est écrit. L'auteur et la date sont établis par le serveur. Rend la nouvelle version. */
export async function saveEquipe(
  id: string,
  membres: MembreEquipe[],
  par: { uid: string; nom: string },
  version?: string | null,
): Promise<string | null> {
  void par;
  const res = await fetchPostgresApi(`/api_test/equipes/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ membres, version }),
  });
  if (res.status === 409) {
    const details = await res.json().catch(() => ({})) as { prenom?: string };
    throw new ModifieEntreTemps(details.prenom ?? "");
  }
  await checkPostgresApi(res);
  const data = await res.json() as { version?: unknown };
  return typeof data.version === "string" ? data.version : null;
}

/** Demande au serveur de recalculer `dansEquipes` et `referentDe` des comptes
 *  touchés (route Admin SDK : le navigateur n'écrit jamais un profil). `equipe` : l'équipe éditée, la seule dont
 *  les référents peuvent changer. */
export async function majRattachement(uids: string[], equipe: string): Promise<void> {
  if (uids.length === 0) return;
  const res = await fetch("/api/equipes/rattachement", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ uids, equipe }),
  });
  viderCacheProfils(); // même en cas d'échec : le serveur a pu écrire (lot LF)
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error ?? `Erreur ${res.status}`);
  }
}

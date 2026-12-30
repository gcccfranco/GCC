import { FS_BASE, authHeader, checkRest, fromFsValue, toFsFields, type RawDoc } from "./setlists";
import { fusionnerChangements, type ChangementGrille } from "@/lib/planning/historique";
import { enFile } from "@/lib/planning/file";
import type { HistoryAuthor } from "./setlistHistory";

// Historique nommé d'un planning (lot 17) : plannings/{key}/history/{entryId},
// mêmes champs que setlists/{id}/history (authorUid, authorName, at, changes).
// Lu par tout connecté, écrit par qui peut remplir le planning, sous son propre
// nom (firestore.rules). Écrire l'historique ne fait jamais échouer la case.

export type EntreeGrille = {
  id: string;
  authorUid: string;
  authorName: string;
  at: Date;
  changes: ChangementGrille[];
};

/** Une retouche moins de 15 min après la précédente, par la même personne, rejoint son entrée (D8). */
const SAME_PASS_MS = 15 * 60_000;

const newEntryId = (author: HistoryAuthor) => `${Date.now().toString(36)}-${author.uid}`;

/** Entrées les plus récentes d'abord (`limit` absent : toutes). */
export async function getHistoriqueGrille(key: string, limit?: number): Promise<EntreeGrille[]> {
  const res = await fetch(`${FS_BASE}/plannings/${key}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "history" }],
        orderBy: [{ field: { fieldPath: "at" }, direction: "DESCENDING" }],
        ...(limit ? { limit } : {}),
      },
    }),
  });
  await checkRest(res);
  const rows = (await res.json()) as Array<{ document?: RawDoc }>;
  return rows.flatMap(({ document }) => {
    if (!document) return [];
    const data = Object.fromEntries(Object.entries(document.fields).map(([k, v]) => [k, fromFsValue(v)]));
    return [{
      id: document.name.split("/").pop()!,
      authorUid: String(data.authorUid ?? ""),
      authorName: String(data.authorName ?? ""),
      at: new Date(data.at as string | Date),
      changes: (data.changes as ChangementGrille[] | null) ?? [],
    }];
  });
}

async function ecrireEntree(key: string, entryId: string, author: HistoryAuthor, changes: ChangementGrille[]) {
  const res = await fetch(`${FS_BASE}/plannings/${key}/history/${entryId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({
      fields: {
        ...toFsFields({ authorUid: author.uid, authorName: author.name, changes }),
        at: { timestampValue: new Date().toISOString() },
      },
    }),
  });
  await checkRest(res);
}

/**
 * Note des cases modifiées en UN passage (lot 3, PG5) : elles rejoignent l'entrée en cours si la
 * même personne a écrit il y a moins de 15 minutes, sinon elles en ouvrent une. Une lecture, une
 * écriture, quel que soit leur nombre. Ne lève jamais — les cases, elles, sont écrites. En file par planning : deux
 * passages rapprochés liraient sinon la même entrée, et le second effacerait les lignes du premier.
 */
export function noterChangements(
  key: string,
  author: HistoryAuthor,
  changements: ChangementGrille[]
): Promise<void> {
  return enFile(`historique ${key}`, () => noter(key, author, changements));
}

async function noter(
  key: string,
  author: HistoryAuthor,
  changements: ChangementGrille[]
): Promise<void> {
  if (!changements.length) return;
  try {
    const [derniere] = await getHistoriqueGrille(key, 1);
    const memePassage =
      derniere && derniere.authorUid === author.uid && Date.now() - derniere.at.getTime() < SAME_PASS_MS;
    const entryId = memePassage ? derniere.id : newEntryId(author);
    const changes = changements.reduce(fusionnerChangements, memePassage ? derniere.changes : []);
    await ecrireEntree(key, entryId, author, changes);
  } catch {
    // Règles pas encore publiées, hors-ligne… : les cases sont enregistrées.
  }
}

/** Une seule case modifiée : un passage à un changement. */
export function noterChangement(key: string, author: HistoryAuthor, changement: ChangementGrille): Promise<void> {
  return noterChangements(key, author, [changement]);
}

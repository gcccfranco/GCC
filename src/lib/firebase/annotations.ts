import { delaiMax } from "@/lib/delaiMax";
import { auth } from "@/lib/firebase/config";
import { FS_BASE, authHeader } from "@/lib/firebase/setlists";
import { garderTraits, reprendreTraits } from "@/lib/partition/copieTraits";

function docId(userId: string, setlistId: string, pageKey: string) {
  return `${userId}__${setlistId}__${pageKey}`;
}

const cleCopie = (setlistId: string, pageKey: string) => `page/${setlistId}/${pageKey}`;
const garder = (uid: string, setlistId: string, pageKey: string, lu: string | null) => {
  if (auth.currentUser?.uid === uid) void garderTraits(uid, cleCopie(setlistId, pageKey), lu, !!lu);
};

/**
 * Charge les traits vectoriels (champ `strokes`, JSON sérialisé).
 * Les anciennes annotations PNG (champ `data`) sont ignorées.
 * `null` = document absent (404) : la page est vide. Une lecture impossible (réseau, 5xx, refus) LÈVE :
 * l'appelant n'initialise pas la page à vide et n'enregistre rien, sinon le premier trait écraserait les anciens.
 * Base qui ne répond pas : la copie de l'appareil, si cette page y a déjà été lue.
 */
export async function loadAnnotation(
  userId: string,
  setlistId: string,
  pageKey: string,
): Promise<string | null> {
  let res: Response | undefined;
  try {
    const headers = await authHeader();
    res = await fetch(`${FS_BASE}/annotations/${encodeURIComponent(docId(userId, setlistId, pageKey))}`, {
      headers,
      signal: delaiMax(10_000),
    });
    if (!res.ok && res.status !== 404) throw new Error(`Annotations illisibles (HTTP ${res.status})`);
    const lu = res.status === 404 ? null : (((await res.json()).fields?.strokes?.stringValue as string) ?? null);
    garder(userId, setlistId, pageKey, lu);
    return lu;
  } catch (e) {
    const copie = !res || res.ok || res.status >= 500 ? await reprendreTraits<string | null>(userId, cleCopie(setlistId, pageKey)) : null;
    if (copie) return copie.valeur;
    throw e;
  }
}

/** Supprime l'ancien document d'annotation (repris dans ma partition). */
export async function deleteAnnotation(userId: string, setlistId: string, pageKey: string): Promise<void> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/annotations/${encodeURIComponent(docId(userId, setlistId, pageKey))}`, {
    method: "DELETE",
    headers,
    signal: delaiMax(10_000),
  });
  if (!res.ok && res.status !== 404) throw new Error(`Annotation non supprimée (HTTP ${res.status})`);
  garder(userId, setlistId, pageKey, null);
}

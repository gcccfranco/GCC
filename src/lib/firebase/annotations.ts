import { delaiMax } from "@/lib/delaiMax";
import { checkPostgresApi, fetchPostgresApi } from "./api";

/**
 * Charge les traits vectoriels (champ `strokes`, JSON sérialisé).
 * Les anciennes annotations PNG (champ `data`) sont ignorées.
 * `null` = document absent (404) : la page est vide. Une lecture impossible (réseau, 5xx, refus) LÈVE :
 * l'appelant n'initialise pas la page à vide et n'enregistre rien, sinon le premier trait écraserait les anciens.
 */
export async function loadAnnotation(
  _userId: string,
  setlistId: string,
  pageKey: string,
): Promise<string | null> {
  const res = await fetchPostgresApi(
    `/api_test/annotations/${encodeURIComponent(setlistId)}/${encodeURIComponent(pageKey)}`,
    {
      signal: delaiMax(10_000),
    },
  );
  if (res.status === 404) return null;
  await checkPostgresApi(res);
  const data = await res.json() as { strokes?: unknown };
  if (data.strokes !== null && typeof data.strokes !== "string") {
    throw new Error("Annotation invalide reçue de l'API");
  }
  return data.strokes ?? null;
}

<<<<<<< HEAD
/** Supprime l'ancien document d'annotation (repris dans ma partition). */
export async function deleteAnnotation(userId: string, setlistId: string, pageKey: string): Promise<void> {
  const headers = await authHeader();
  const res = await fetch(`${FS_BASE}/annotations/${encodeURIComponent(docId(userId, setlistId, pageKey))}`, {
    method: "DELETE",
    headers,
    signal: delaiMax(10_000),
  });
  if (!res.ok && res.status !== 404) throw new Error(`Annotation non supprimée (HTTP ${res.status})`);
=======
export async function saveAnnotation(
  _userId: string,
  setlistId: string,
  pageKey: string,
  strokesJson: string,
): Promise<void> {
  try {
    const res = await fetchPostgresApi(
      `/api_test/annotations/${encodeURIComponent(setlistId)}/${encodeURIComponent(pageKey)}`,
      {
        method: "PUT",
        body: JSON.stringify({ strokes: strokesJson }),
      },
    );
    await checkPostgresApi(res);
  } catch {
    // Annotations are best-effort
  }
}

export async function deleteAnnotation(
  _userId: string,
  setlistId: string,
  pageKey: string,
): Promise<void> {
  const res = await fetchPostgresApi(
    `/api_test/annotations/${encodeURIComponent(setlistId)}/${encodeURIComponent(pageKey)}`,
    { method: "DELETE" },
  );
  await checkPostgresApi(res);
>>>>>>> df5223d5 (Ton message de commit)
}
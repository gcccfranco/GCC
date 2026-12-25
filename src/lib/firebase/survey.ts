import { checkPostgresApi, fetchPostgresApi } from "./api";
import type { SurveyAnswers, SurveyResponse } from "@/types/survey";

function fromApiResponse(value: unknown): SurveyResponse {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Réponse au questionnaire invalide reçue de l'API");
  }
  const data = value as Record<string, unknown>;
  const readDate = (key: string) => {
    if (data[key] == null) return null;
    const date = new Date(String(data[key]));
    if (Number.isNaN(date.getTime())) throw new Error(`Date ${key} invalide reçue de l'API`);
    return date;
  };
  return {
    uid: String(data.uid ?? ""),
    authorName: String(data.authorName ?? ""),
    authorEmail: String(data.authorEmail ?? ""),
    answers: (data.answers as SurveyAnswers) ?? {},
    submitted: data.submitted === true,
    createdAt: readDate("createdAt"),
    updatedAt: readDate("updatedAt"),
  };
}

/** Réponse de la personne connectée (null si elle n'a pas encore répondu). */
export async function getMySurveyResponse(uid: string): Promise<SurveyResponse | null> {
  const res = await fetchPostgresApi(`/api_test/survey/${encodeURIComponent(uid)}`);
  if (res.status === 404) return null;
  await checkPostgresApi(res);
  return fromApiResponse(await res.json());
}

/** Toutes les réponses, les plus récentes d'abord (lecture réservée aux admins). */
export async function getSurveyResponses(): Promise<SurveyResponse[]> {
  const res = await fetchPostgresApi("/api_test/survey");
  await checkPostgresApi(res);
  const rows = await res.json() as unknown;
  if (!Array.isArray(rows)) throw new Error("Liste des réponses au questionnaire invalide reçue de l'API");
  return rows.map(fromApiResponse);
}

/** Enregistre (ou met à jour) la réponse d'un membre — l'id du document est son uid.
 *  Appelé à chaque étape (`submitted: false`) puis à l'envoi final (`true`), de sorte
 *  qu'un questionnaire abandonné en cours de route reste exploitable.
 *  `createdAt` conserve la date de la première réponse. */
export async function saveSurveyResponse(
  uid: string,
  data: Pick<SurveyResponse, "authorName" | "authorEmail" | "answers" | "submitted">
): Promise<void> {
  const res = await fetchPostgresApi(`/api_test/survey/${encodeURIComponent(uid)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
  await checkPostgresApi(res);
}

export async function deleteSurveyResponse(uid: string): Promise<void> {
  const res = await fetchPostgresApi(`/api_test/survey/${encodeURIComponent(uid)}`, { method: "DELETE" });
  await checkPostgresApi(res);
}

import { checkPostgresApi, fetchPostgresApi } from "./api";
import type { Report, ReportKind, ReportStatus } from "@/types/report";
import { viderGardesTableau } from "@/lib/tableauDeBord/gardes";

function fromApiReport(value: unknown): Report {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Signalement invalide reçu de l'API");
  }
  const data = value as Record<string, unknown>;
  const createdAt = data.createdAt == null ? null : new Date(String(data.createdAt));
  if (createdAt && Number.isNaN(createdAt.getTime())) throw new Error("Date de signalement invalide reçue de l'API");
  return {
    id: String(data.id ?? ""),
    kind: (data.kind as ReportKind) ?? "site",
    title: String(data.title ?? ""),
    description: String(data.description ?? ""),
    songSlug: String(data.songSlug ?? ""),
    songTitle: String(data.songTitle ?? ""),
    pageUrl: String(data.pageUrl ?? ""),
    status: (data.status as ReportStatus) ?? "pending",
    authorId: String(data.authorId ?? ""),
    authorName: String(data.authorName ?? ""),
    authorEmail: String(data.authorEmail ?? ""),
    createdAt,
  };
}

/** Tous les signalements, les plus récents d'abord (lecture réservée aux admins). */
export async function getReports(): Promise<Report[]> {
  const res = await fetchPostgresApi("/api_test/reports");
  await checkPostgresApi(res);
  const rows = await res.json() as unknown;
  if (!Array.isArray(rows)) throw new Error("Liste de signalements invalide reçue de l'API");
  return rows.map(fromApiReport);
}

/** Signalements (ou propositions de chants) en attente, pour la pastille de Messages (lot U6,
 *  Q15, admins) : la requête ne lit que ceux-là, et seulement leur statut. Lève si refusé. */
export async function compterEnAttente(collectionId: "reports" | "songProposals"): Promise<number> {
  const endpoint = collectionId === "reports" ? "reports" : "song-proposals";
  const res = await fetchPostgresApi(`/api_test/${endpoint}/pending-count`);
  await checkPostgresApi(res);
  const data = await res.json() as { count?: unknown };
  if (typeof data.count !== "number" || !Number.isInteger(data.count) || data.count < 0) {
    throw new Error("Nombre de signalements en attente invalide reçu de l'API");
  }
  return data.count;
}

export async function setReportStatus(id: string, status: ReportStatus): Promise<void> {
  const res = await fetchPostgresApi(`/api_test/reports/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  await checkPostgresApi(res);
}

export async function deleteReport(id: string): Promise<void> {
  const res = await fetchPostgresApi(`/api_test/reports/${encodeURIComponent(id)}`, { method: "DELETE" });
  await checkPostgresApi(res);
}

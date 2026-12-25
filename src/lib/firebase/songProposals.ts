import { checkPostgresApi, fetchPostgresApi } from "./api";
import type { SongProposal, SongProposalStatus } from "@/types/songProposal";

function fromApiProposal(value: unknown): SongProposal {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Proposition invalide reçue de l'API");
  }
  const data = value as Record<string, unknown>;
  const createdAt = data.createdAt == null ? null : new Date(String(data.createdAt));
  if (createdAt && Number.isNaN(createdAt.getTime())) throw new Error("Date de proposition invalide reçue de l'API");
  return {
    id: String(data.id ?? ""),
    title: String(data.title ?? ""),
    youtubeUrl: String(data.youtubeUrl ?? ""),
    pdfUrl: String(data.pdfUrl ?? ""),
    status: (data.status as SongProposalStatus) ?? "pending",
    authorId: String(data.authorId ?? ""),
    authorName: String(data.authorName ?? ""),
    createdAt,
    ...(typeof data.setlistId === "string" ? { setlistId: data.setlistId, setlistTitre: String(data.setlistTitre ?? "") } : {}),
  };
}

/** Toutes les propositions, les plus récentes d'abord (lecture réservée aux admins). */
export async function getSongProposals(): Promise<SongProposal[]> {
  const res = await fetchPostgresApi("/api_test/song-proposals");
  await checkPostgresApi(res);
  const rows = await res.json() as unknown;
  if (!Array.isArray(rows)) throw new Error("Liste de propositions invalide reçue de l'API");
  return rows.map(fromApiProposal);
}

export async function createSongProposal(
  data: Pick<SongProposal, "title" | "youtubeUrl" | "pdfUrl" | "setlistId" | "setlistTitre">
): Promise<string> {
  const res = await fetchPostgresApi("/api_test/song-proposals", {
    method: "POST",
    body: JSON.stringify(data),
  });
  await checkPostgresApi(res);
  const result = await res.json() as { id?: unknown };
  if (typeof result.id !== "string") throw new Error("Identifiant de proposition absent de l'API");
  return result.id;
}

export async function setProposalStatus(
  id: string,
  status: SongProposalStatus
): Promise<void> {
  const res = await fetchPostgresApi(`/api_test/song-proposals/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  await checkPostgresApi(res);
}

export async function deleteSongProposal(id: string): Promise<void> {
  const res = await fetchPostgresApi(`/api_test/song-proposals/${encodeURIComponent(id)}`, { method: "DELETE" });
  await checkPostgresApi(res);
}

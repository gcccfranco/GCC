import { checkPostgresApi, fetchPostgresApi } from "./api";
import { viderGardesTableau } from "@/lib/tableauDeBord/gardes";
import type { Absence } from "@/types/absence";

function fromApiAbsence(value: unknown): Absence {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Absence invalide reçue de l'API");
  }
  const data = value as Record<string, unknown>;
  const { id, uid, du, au } = data;
  if (typeof id !== "string" || typeof uid !== "string" || typeof du !== "string" || typeof au !== "string") {
    throw new Error("Absence invalide reçue de l'API");
  }
  return {
    id,
    uid,
    du,
    au,
    ...(typeof data.motif === "string" && data.motif ? { motif: data.motif } : {}),
  };
}

/** Les absences d'une personne, par date de début. */
export async function listerAbsences(uid: string): Promise<Absence[]> {
  const res = await fetchPostgresApi(`/api_test/absences?uid=${encodeURIComponent(uid)}`);
  await checkPostgresApi(res);
  const rows = await res.json() as unknown;
  if (!Array.isArray(rows)) throw new Error("Liste d'absences invalide reçue de l'API");
  return rows.map(fromApiAbsence);
}

/** Ajoute une absence (identifiant automatique) et rend son identifiant. */
export async function ajouterAbsence(uid: string, v: { du: string; au: string; motif?: string }): Promise<string> {
  const res = await fetchPostgresApi("/api_test/absences", {
    method: "POST",
    body: JSON.stringify({ uid, du: v.du, au: v.au, motif: v.motif?.trim() || undefined }),
  });
  await checkPostgresApi(res);
  const data: unknown = await res.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Identifiant d'absence invalide reçu de l'API");
  }
  const id = (data as Record<string, unknown>).id;
  if (typeof id !== "string") {
    throw new Error("Identifiant d'absence invalide reçu de l'API");
  }
  viderGardesTableau();
  return id;
}

export async function supprimerAbsence(uid: string, id: string): Promise<void> {
  const res = await fetchPostgresApi(
    `/api_test/absences/${encodeURIComponent(uid)}/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  await checkPostgresApi(res);
  viderGardesTableau();
}

/** Les absences de tout le monde d'un coup : réservé à qui fait les plannings. */
export async function listerToutesAbsences(): Promise<Absence[]> {
  const res = await fetchPostgresApi("/api_test/absences");
  await checkPostgresApi(res);
  const rows = await res.json() as unknown;
  if (!Array.isArray(rows)) throw new Error("Liste d'absences invalide reçue de l'API");
  return rows.map(fromApiAbsence);
}

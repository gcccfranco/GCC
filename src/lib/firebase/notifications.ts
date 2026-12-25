import { checkPostgresApi, fetchPostgresApi } from "./api";

// Lecture des notifications « cloche » (collection écrite côté serveur, cf.
// src/lib/push/notifications.ts). Même chemin léger et incrémental que
// getAnnoncesSince : si `sinceMs > 0`, ne lit que les docs créés APRÈS.
// Le ciblage par destinataire se fait CÔTÉ CLIENT (cf. useNotifications) :
// cohérent avec le modèle de confidentialité assumé du projet (read si connecté).

export interface PushNotif {
  id: string;
  title: string;
  body: string;
  url: string;
  kind: "manual" | "reminder" | "broadcast" | "presentation" | "scene" | "evenement" | "tache" | "salles";
  recipients: string[];
  everyone: boolean;
  createdAt: Date | null;
}

function fromApiNotif(value: unknown): PushNotif {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Notification invalide reçue de l'API");
  }
  const data = value as Record<string, unknown>;
  const createdAt = data.createdAt == null ? null : new Date(String(data.createdAt));
  if (createdAt && Number.isNaN(createdAt.getTime())) throw new Error("Date de notification invalide reçue de l'API");
  return {
    id: String(data.id ?? ""),
    title: String(data.title ?? ""),
    body: String(data.body ?? ""),
    url: String(data.url ?? "/"),
    kind: (data.kind as PushNotif["kind"]) ?? "manual",
    recipients: Array.isArray(data.recipients) ? data.recipients.filter((uid): uid is string => typeof uid === "string") : [],
    everyone: data.everyone === true,
    createdAt,
  };
}

export async function getNotifsSince(sinceMs: number, max: number): Promise<PushNotif[]> {
  const params = new URLSearchParams({ since: String(sinceMs), max: String(max) });
  const res = await fetchPostgresApi(`/api_test/notifications?${params}`);
  await checkPostgresApi(res);
  const rows = await res.json() as unknown;
  if (!Array.isArray(rows)) throw new Error("Liste de notifications invalide reçue de l'API");
  return rows.map(fromApiNotif);
}

/** Les `max` derniers envois de Notifier (`kind: "manual"`, « Derniers envois », B11). Une égalité
 *  seule, sans tri ni limite : pas d'index composite (un tri `createdAt` en demanderait un, à créer
 *  dans la console) ; Firestore ne renvoie que les envois manuels (un document par envoi), triés
 *  ici. Le filtre est rejoué ici, comme `listReunionsDu`. Une lecture refusée lève une erreur. */
export async function getEnvoisManuels(max: number): Promise<PushNotif[]> {
  const params = new URLSearchParams({ max: String(max) });
  const res = await fetchPostgresApi(`/api_test/notifications/envois-manuels?${params}`);
  await checkPostgresApi(res);
  const rows = await res.json() as unknown;
  if (!Array.isArray(rows)) throw new Error("Liste d'envois manuels invalide reçue de l'API");
  return rows.map(fromApiNotif);
}

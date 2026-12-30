import { FS_BASE, authHeader, lireRequete, checkRest, fromFsValue, type RawDoc } from "./setlists";
import { requeteCloche } from "./requeteCloche";

// Lecture des notifications « cloche » (collection écrite côté serveur, cf.
// src/lib/push/notifications.ts). Même chemin léger et incrémental que
// getAnnoncesSince : si `sinceMs > 0`, ne lit que les docs créés APRÈS.
// La requête ne demande que les miennes et celles de tous (audit du 30/12/2026, point 3) : lire les dernières de toute
// l'église puis trier ici en perdait dès qu'un envoi en créait plus de vingt.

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

function fromFsNotif(raw: RawDoc): PushNotif {
  const id = raw.name.split("/").pop()!;
  const data = Object.fromEntries(
    Object.entries(raw.fields ?? {}).map(([k, v]) => [k, fromFsValue(v)])
  );
  return {
    id,
    title: (data.title as string) ?? "",
    body: (data.body as string) ?? "",
    url: (data.url as string) ?? "/",
    kind: (data.kind as PushNotif["kind"]) ?? "manual",
    recipients: (data.recipients as string[]) ?? [],
    everyone: (data.everyone as boolean) ?? false,
    createdAt: (data.createdAt as Date | null) ?? null,
  };
}

// Index absents : retenu jusqu'au prochain chargement de la page, pour ne pas refaire à chaque relève une requête refusée.
let indexAbsents = false;

/** Mes notifications et celles de tous, créées après `sinceMs`. Tant que les index manquent (HTTP 400), lit comme avant
 *  les dernières de toute l'église : l'appelant garde donc son filtre par destinataire. */
export async function getNotifsSince(uid: string, sinceMs: number, max: number): Promise<PushNotif[]> {
  if (!indexAbsents) {
    const res = await fetch(`${FS_BASE}:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeader()) },
      body: JSON.stringify({ structuredQuery: requeteCloche(uid, sinceMs, max) }),
    });
    if (res.status !== 400) {
      // Une lecture ratée lève (BUG-03, lot AY) : rendre [] ferait avancer le curseur de la cloche (`useNotifications`).
      await checkRest(res);
      return ((await res.json()) as Array<{ document?: RawDoc }>).flatMap((r) => (r.document ? [fromFsNotif(r.document)] : []));
    }
    indexAbsents = true;
  }
  const docs = await lireRequete("", requeteCloche(null, sinceMs, max));
  if (!docs) throw new Error("Lecture des notifications impossible");
  return docs.map(fromFsNotif);
}

/** Les `max` derniers envois de Notifier (`kind: "manual"`, « Derniers envois », B11). Une égalité
 *  seule, sans tri ni limite : pas d'index composite (un tri `createdAt` en demanderait un, à créer
 *  dans la console) ; Firestore ne renvoie que les envois manuels (un document par envoi), triés
 *  ici. Le filtre est rejoué ici, comme `listReunionsDu`. Une lecture refusée lève une erreur. */
export async function getEnvoisManuels(max: number): Promise<PushNotif[]> {
  const res = await fetch(`${FS_BASE}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "notifications" }],
        where: { fieldFilter: { field: { fieldPath: "kind" }, op: "EQUAL", value: { stringValue: "manual" } } },
      },
    }),
  });
  await checkRest(res);
  const rows = (await res.json()) as Array<{ document?: RawDoc }>;
  return rows
    .filter((r) => r.document)
    .map((r) => fromFsNotif(r.document!))
    .filter((n) => n.kind === "manual")
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
    .slice(0, max);
}

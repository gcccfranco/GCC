// Envoi de notifications Web Push (VAPID) + nettoyage des abonnements périmés.
// Serveur uniquement.

import webpush from "web-push";
import { adminDb } from "./admin";
import { avecBarreFinale } from "./notifications";

let configured = false;
function configure() {
  if (configured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) throw new Error("Clés VAPID manquantes");
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:gcccfranco@gmail.com",
    publicKey,
    privateKey
  );
  configured = true;
}

interface PushPayload {
  title: string;
  body: string;
  /** URL ouverte au clic (relative à l'origine du site) */
  url?: string;
  /** Regroupe/remplace les notifs d'un même sujet (ex. id de setlist) */
  tag?: string;
}

interface SubDoc {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Tous les abonnements push des uid donnés (collection pushSubscriptions). */
async function subscriptionsForUids(uids: string[]): Promise<SubDoc[]> {
  if (!uids.length) return [];
  const db = adminDb();
  const out: SubDoc[] = [];
  // L'opérateur `in` accepte 30 valeurs max → on découpe.
  for (let i = 0; i < uids.length; i += 30) {
    const chunk = uids.slice(i, i + 30);
    const snap = await db
      .collection("pushSubscriptions")
      .where("uid", "in", chunk)
      .get();
    for (const doc of snap.docs) {
      const d = doc.data();
      // Même exigence que firestore.rules : la fiche d'un appareil porte l'uid de son compte dans son id et dans `uid`.
      if (doc.id.split("__")[0] !== d.uid) continue;
      if (d.endpoint && d.p256dh && d.auth) {
        out.push({ id: doc.id, endpoint: d.endpoint, p256dh: d.p256dh, auth: d.auth });
      }
    }
  }
  return out;
}

/** Tous les abonnements push enregistrés (toute la collection). */
async function allSubscriptions(): Promise<SubDoc[]> {
  const snap = await adminDb().collection("pushSubscriptions").get();
  const out: SubDoc[] = [];
  for (const doc of snap.docs) {
    const d = doc.data();
    if (d.endpoint && d.p256dh && d.auth) {
      out.push({ id: doc.id, endpoint: d.endpoint, p256dh: d.p256dh, auth: d.auth });
    }
  }
  return out;
}

/** Un envoi abandonné après ce délai : un service qui ne répond pas n'arrête ni le cron ni une route. */
const ENVOI_DELAI_MS = 8_000;

/** Les services push des navigateurs (Chrome, Edge, Samsung : FCM, dont l'hôte `jmt17` de certaines versions ; Firefox ; Safari ; Windows). */
const HOTES_PUSH = [/^fcm\.googleapis\.com$/, /^jmt17\.google\.com$/, /^android\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

/** L'adresse d'un abonnement est-elle celle d'un service push connu, en https ? Le serveur n'appelle que celles-là. */
export function adressePushConnue(endpoint: string): boolean {
  try {
    const { protocol, hostname } = new URL(endpoint);
    return protocol === "https:" && HOTES_PUSH.some((h) => h.test(hostname));
  } catch {
    return false;
  }
}

/** Le délai de web-push porte sur l'inactivité de la connexion : celui-ci borne l'envoi entier. */
function avecDelai<T>(envoi: Promise<T>): Promise<T> {
  let minuterie: ReturnType<typeof setTimeout>;
  const delai = new Promise<never>((_, refuser) => { minuterie = setTimeout(() => refuser(new Error("envoi push sans réponse")), ENVOI_DELAI_MS); });
  return Promise.race([envoi, delai]).finally(() => clearTimeout(minuterie));
}

/** Envoie `payload` à une liste d'abonnements. Supprime ceux rejetés en
 *  404/410 (désinstallés/expirés). Renvoie le nombre d'envois réussis/échoués. */
async function dispatch(subs: SubDoc[], payload: PushPayload): Promise<{ sent: number; failed: number }> {
  if (!subs.length) return { sent: 0, failed: 0 };
  configure();
  const db = adminDb();
  const body = JSON.stringify(payload.url ? { ...payload, url: avecBarreFinale(payload.url) } : payload);

  let sent = 0;
  let failed = 0;
  await Promise.all(
    subs.map(async (s) => {
      if (!adressePushConnue(s.endpoint)) {
        failed++;
        console.warn(`[push] abonnement ${s.id} : service push inconnu, non appelé`);
        return;
      }
      try {
        await avecDelai(webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          { timeout: ENVOI_DELAI_MS }
        ));
        sent++;
      } catch (err) {
        failed++;
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await db.collection("pushSubscriptions").doc(s.id).delete().catch(() => {});
        }
      }
    })
  );
  return { sent, failed };
}

/** Envoie `payload` à tous les appareils des uid donnés. */
export async function sendPushToUids(
  uids: string[],
  payload: PushPayload
): Promise<{ sent: number; failed: number; recipients: number }> {
  const unique = [...new Set(uids)];
  if (!unique.length) return { sent: 0, failed: 0, recipients: 0 };
  const subs = await subscriptionsForUids(unique);
  const { sent, failed } = await dispatch(subs, payload);
  return { sent, failed, recipients: unique.length };
}

/** uid distincts de tous les abonnés push : pour diffuser à tout le monde en
 *  fournées par langue (sendPushToUids), là où sendPushToAll ne sait envoyer
 *  qu'un seul texte. */
export async function allSubscriberUids(): Promise<string[]> {
  const snap = await adminDb().collection("pushSubscriptions").get();
  return [...new Set(snap.docs.map((d) => d.data().uid as string | undefined).filter((u): u is string => !!u))];
}

/** Diffuse `payload` à TOUS les abonnés (toutes notifications activées). */
export async function sendPushToAll(
  payload: PushPayload
): Promise<{ sent: number; failed: number; devices: number }> {
  const subs = await allSubscriptions();
  const { sent, failed } = await dispatch(subs, payload);
  return { sent, failed, devices: subs.length };
}

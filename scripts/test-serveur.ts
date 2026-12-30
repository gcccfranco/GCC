// Le code serveur contre une vraie base, celle de l'émulateur Firestore (docs/spec-corrections-depot-30-12.md, points 6,
// 8 et 12) : le passage du matin en entier, la publication d'un trimestre, les fois lues pour les rappels de tâches.
// Aucun secret ni vraie notification : l'envoi push est remplacé, le Google Sheet est vide, et les lectures REST du
// site vont à l'émulateur. Noms fictifs. Lancer : npm run test:regles.
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import webpush from "web-push";

const HOTE = process.env.FIRESTORE_EMULATOR_HOST;
if (!HOTE) throw new Error("FIRESTORE_EMULATOR_HOST absent : lancer par `npm run test:regles`");
const PROJET = "demo-gcc-serveur"; // une base à part de scripts/test-regles.ts, lancé en même temps

// Mercredi 13 janvier 2027, 09:00 UTC : le jour de la ligne du petit déj. L'horloge avance normalement.
const VraieDate = Date;
const decalage = VraieDate.UTC(2027, 0, 13, 9) - VraieDate.now();
globalThis.Date = class extends VraieDate {
  constructor(...a: unknown[]) {
    if (a.length) super(...(a as [number]));
    else super(VraieDate.now() + decalage);
  }
  static now() { return VraieDate.now() + decalage; }
} as DateConstructor;
const AUJOURDHUI = "2027-01-13";
const J3 = "2027-01-16";

const vapid = webpush.generateVAPIDKeys();
Object.assign(process.env, {
  NEXT_PUBLIC_BACK_OFFICE: "1", CRON_SECRET: "essai",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey,
});
if (!getApps().length) initializeApp({ projectId: PROJET });
const db = getFirestore();

const envois: { a: string; body: string }[] = [];
webpush.sendNotification = (async (sub: { endpoint: string }, corps: string) => {
  envois.push({ a: sub.endpoint.split("/").pop()!, body: JSON.parse(corps).body });
}) as unknown as typeof webpush.sendNotification;

const vraiFetch = globalThis.fetch;
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  const u = String(url);
  if (u.startsWith("https://docs.google.com/")) return new Response("", { status: 200, headers: { "Content-Type": "text/csv" } });
  if (u.startsWith("https://firestore.googleapis.com/v1/projects/gcclouange/")) {
    return vraiFetch(u.replace("https://firestore.googleapis.com/v1/projects/gcclouange/", `http://${HOTE}/v1/projects/${PROJET}/`), {
      ...init, headers: { ...init?.headers, Authorization: "Bearer owner" },
    });
  }
  if (u.startsWith(`http://${HOTE}/`)) return vraiFetch(u, init);
  throw new Error(`appel réseau non prévu : ${u}`);
}) as typeof fetch;

/** `db.collection(nom)` lève, `fois` fois (toujours sans nombre). Rend de quoi remettre la base d'aplomb. */
function casser(nom: string, fois = Infinity): () => void {
  const vraie = db.collection;
  let reste = fois;
  db.collection = ((chemin: string) => {
    if (chemin === nom && reste-- > 0) throw new Error(`panne simulée : ${nom}`);
    return vraie.call(db, chemin);
  }) as typeof db.collection;
  return () => { db.collection = vraie; };
}

let passage: () => Promise<{ status: number; corps: Record<string, unknown> }>;
before(async () => {
  const { GET } = await import("../src/app/api/cron/reminders/route");
  const { NextRequest } = await import("next/server");
  passage = async () => {
    const res = await GET(new NextRequest("http://localhost/api/cron/reminders", { headers: { authorization: "Bearer essai" } }));
    return { status: res.status, corps: await res.json() };
  };
});

beforeEach(async () => {
  envois.length = 0;
  await vraiFetch(`http://${HOTE}/emulator/v1/projects/${PROJET}/databases/(default)/documents`, { method: "DELETE" });
  // Anna sert dans trois jours ; Bruno n'a rien : la ligne du petit déj lui arrive seule.
  await db.doc("users/anna").set({ planningName: "Anna Essai" });
  await db.doc("users/bruno").set({ planningName: "Bruno Essai" });
  await db.doc(`plannings/culte/dimanches/${J3}`).set({ date: J3, piano: "Anna Essai" });
  for (const uid of ["anna", "bruno"]) {
    await db.doc(`pushSubscriptions/${uid}__1`).set({ uid, endpoint: `https://push.example/${uid}`, p256dh: "x", auth: "x" });
  }
});

const recu = (uid: string) => envois.filter((e) => e.a === uid).map((e) => e.body).join("\n");
const cles = async () => (await db.collection("notifLog").get()).docs.map((d) => d.id).sort();
const PETIT_DEJ = "petit-dej-libre-2027-01-17";

test("rappels du matin : le service à qui sert, la ligne du mercredi aux autres, une fois", async () => {
  const { status, corps } = await passage();
  assert.equal(status, 200);
  assert.equal(corps.ok, true);
  assert.deepEqual(corps.partiesRatees, []);
  assert.match(recu("anna"), /Culte Franco/);
  assert.equal(envois.filter((e) => e.a === "bruno").length, 1);
  assert.deepEqual(await cles(), [`${PETIT_DEJ}-anna`, `${PETIT_DEJ}-bruno`, `rappel-J3-${J3}-anna`]);
  envois.length = 0;
  await passage();
  assert.deepEqual(envois, [], "un second passage n'envoie rien");
});

test("rappels du matin : la scène en panne, les services et le petit déj partent, la réponse nomme la partie", async () => {
  const reparer = casser("programmes");
  try {
    const { status, corps } = await passage();
    assert.equal(status, 200);
    assert.equal(corps.ok, false);
    assert.deepEqual(corps.partiesRatees, ["scène"]);
  } finally {
    reparer();
  }
  assert.match(recu("anna"), /Culte Franco/);
  assert.equal(envois.filter((e) => e.a === "bruno").length, 1);
});

test("rappels du matin : les tâches ratent en route, leurs clés déjà réservées sont rendues", async () => {
  const tache = { titre: "Piles", echeance: J3, repetition: null, equipe: "regie" };
  await db.doc("equipes/regie/taches/t1").set({ ...tache, responsableUid: "anna" });
  await db.doc("equipes/regie/taches/t2").set({ ...tache, responsableUid: "pas/un-uid" }); // lecture de ses préférences impossible
  const { corps } = await passage();
  assert.deepEqual(corps.partiesRatees, ["tâches"]);
  assert.match(recu("anna"), /Culte Franco/);
  assert.deepEqual((await cles()).filter((c) => c.startsWith("rappel-tache")), []);
  await db.doc("equipes/regie/taches/t2").delete();
  envois.length = 0;
  await passage();
  assert.match(recu("anna"), /Piles/, "la tâche est rappelée au passage suivant");
});

test("rappels du matin : un envoi raté n'annule pas la ligne du mercredi ; le compte raté est repris ensuite", async () => {
  const reparer = casser("pushSubscriptions", 1); // l'envoi d'Anna, le premier
  try {
    await assert.rejects(passage(), /panne simulée/);
  } finally {
    reparer();
  }
  assert.equal(recu("anna"), "");
  assert.equal(envois.filter((e) => e.a === "bruno").length, 1);
  assert.deepEqual(await cles(), [`${PETIT_DEJ}-bruno`]);
  await passage();
  assert.match(recu("anna"), /Culte Franco/);
  assert.equal(envois.filter((e) => e.a === "bruno").length, 1, "Bruno n'est pas prévenu deux fois");
});

test("envoi : une fiche d'appareil dont l'id et `uid` ne sont pas du même compte n'est pas servie", async () => {
  await db.doc("pushSubscriptions/bruno__2").set({ uid: "anna", endpoint: "https://push.example/autre", p256dh: "x", auth: "x" });
  const { sendPushToUids } = await import("../src/lib/push/send");
  assert.equal((await sendPushToUids(["anna"], { title: "t", body: "b" })).sent, 1);
  assert.deepEqual(envois.map((e) => e.a), ["anna"]);
});

test("rappels de tâches : seules les fois d'hier à J+3 et celles en cours sont lues", async () => {
  const { foisDuRappel } = await import("../src/lib/taches/serveur");
  const ref = db.doc("equipes/regie/taches/t1");
  const poser = (date: string, champs: Record<string, unknown>) => ref.collection("fois").doc(date).set(champs);
  await poser("2026-06-07", { etat: "terminee" });
  await poser("2026-07-05", {}); // d'avant le lot 13 : terminée
  await poser("2026-08-02", { etat: "encours", debutLe: "2026-08-01T10:00:00Z" });
  await poser("2027-01-11", { etat: "terminee" });
  await poser("2027-01-12", {});
  await poser(J3, { etat: "terminee" });
  assert.deepEqual((await foisDuRappel(ref, AUJOURDHUI)).map((f) => [f.date, f.etat]), [["2026-08-02", "encours"], ["2027-01-12", "terminee"], [J3, "terminee"]]);
});

test("publication : deux trimestres publiés au même moment restent tous les deux", async () => {
  const { publierTrimestre } = await import("../src/lib/planning/publication");
  const base = { planning: "culte", annee: 2027, uid: "anna" };
  const publies = async () => (await db.doc("planningReleases/culte_2027").get()).data()?.published;
  await Promise.all(["T1", "T2"].map((tri) => publierTrimestre(db, { ...base, tri, publier: true })));
  assert.deepEqual(await publies(), ["T1", "T2"]);
  assert.deepEqual(await publierTrimestre(db, { ...base, tri: "T1", publier: false }), ["T2"]);
  assert.deepEqual(await publies(), ["T2"]);
});

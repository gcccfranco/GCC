// Les règles d'accès exécutées pour de vrai (docs/spec-corrections-depot-30-12.md, point 5) : firestore.rules chargé
// dans l'émulateur Firestore, interrogé par la même API REST que l'app. Aucun secret, aucune vraie base : le projet
// `demo-gcc` n'existe pas, et les jetons sont fabriqués ici (l'émulateur ne vérifie pas leur signature).
// Lancer : npm run test:regles (télécharge firebase-tools et l'émulateur au premier lancement ; demande Java 21).
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { requeteCloche } from "../src/lib/firebase/requeteCloche";

const HOTE = process.env.FIRESTORE_EMULATOR_HOST;
if (!HOTE) throw new Error("FIRESTORE_EMULATOR_HOST absent : lancer par `npm run test:regles`");
const PROJET = "demo-gcc";
const DOCS = `http://${HOTE}/v1/projects/${PROJET}/databases/(default)/documents`;

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jeton = (uid: string) =>
  `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: uid, user_id: uid, email: `${uid}@example.com`, aud: PROJET, iss: `https://securetoken.google.com/${PROJET}`, iat: 0, exp: 9_999_999_999 })}.`;

type Qui = string | null | "owner";
/** `owner` : le serveur (règles contournées) ; `null` : sans compte ; sinon l'uid du membre. */
async function appel(qui: Qui, methode: string, chemin: string, corps?: unknown): Promise<{ statut: number; json: unknown }> {
  const auth = qui === "owner" ? "Bearer owner" : qui ? `Bearer ${jeton(qui)}` : null;
  const res = await fetch(`${DOCS}${chemin}`, {
    method: methode,
    headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
    ...(corps ? { body: JSON.stringify(corps) } : {}),
  });
  return { statut: res.status, json: await res.json().catch(() => null) };
}

const texte = (stringValue: string) => ({ stringValue });
const liste = (...uids: string[]) => ({ arrayValue: { values: uids.map(texte) } });
const ecrire = async (qui: Qui, chemin: string, fields: Record<string, unknown>) => (await appel(qui, "PATCH", chemin, { fields })).statut;
const lire = async (qui: Qui, chemin: string) => (await appel(qui, "GET", chemin)).statut;
const supprimer = async (qui: Qui, chemin: string) => (await appel(qui, "DELETE", chemin)).statut;

/** Une requête : son statut et les id des documents rendus. */
async function requete(qui: Qui, structuredQuery: Record<string, unknown>): Promise<{ statut: number; ids: string[] }> {
  const { statut, json } = await appel(qui, "POST", ":runQuery", { structuredQuery });
  const lignes = Array.isArray(json) ? (json as { document?: { name: string } }[]) : [];
  return { statut, ids: lignes.flatMap((l) => (l.document ? [l.document.name.split("/").pop()!] : [])).sort() };
}
const ou = (collectionId: string, champ: string, op: string, uid: string) => ({
  from: [{ collectionId }],
  where: { fieldFilter: { field: { fieldPath: champ }, op, value: texte(uid) } },
});

beforeEach(async () => {
  const res = await fetch(`http://${HOTE}/emulator/v1/projects/${PROJET}/databases/(default)/documents`, { method: "DELETE" });
  assert.equal(res.status, 200, "la base de l'émulateur se vide entre deux tests");
});

// ─── partitions ───────────────────────────────────────────────────────────────

async function deuxPartitions() {
  await ecrire("owner", "/partitions/anna__chant-1", { ownerUid: texte("anna"), sharedWith: liste("bruno") });
  await ecrire("owner", "/partitions/anna__chant-2", { ownerUid: texte("anna"), sharedWith: liste() });
  await ecrire("owner", "/partitions/anna__choix", { partageTout: liste() });
  await ecrire("owner", "/partitions/bruno__chant-1", { ownerUid: texte("bruno"), sharedWith: liste() });
}

test("partitions : je lis la liste des miennes, un autre membre ne la lit pas", async () => {
  await deuxPartitions();
  const miennes = ou("partitions", "ownerUid", "EQUAL", "anna");
  assert.deepEqual(await requete("anna", miennes), { statut: 200, ids: ["anna__chant-1", "anna__chant-2"] });
  assert.equal((await requete("bruno", miennes)).statut, 403);
  assert.equal((await requete(null, miennes)).statut, 403);
});

test("partitions : celles qu'on me partage se lisent, les autres non", async () => {
  await deuxPartitions();
  assert.deepEqual(await requete("bruno", ou("partitions", "sharedWith", "ARRAY_CONTAINS", "bruno")), { statut: 200, ids: ["anna__chant-1"] });
  assert.equal(await lire("bruno", "/partitions/anna__chant-1"), 200);
  assert.equal(await lire("bruno", "/partitions/anna__chant-2"), 403);
  assert.equal(await lire("bruno", "/partitions/anna__choix"), 403);
  assert.equal(await lire("anna", "/partitions/anna__choix"), 200);
  assert.equal(await lire("anna", "/partitions/anna__absente"), 404, "une partition absente se lit (404)");
});

test("partitions : chacun n'écrit que les siennes, à son nom", async () => {
  await deuxPartitions();
  assert.equal(await ecrire("anna", "/partitions/anna__chant-3", { ownerUid: texte("anna"), sharedWith: liste() }), 200);
  assert.equal(await ecrire("anna", "/partitions/anna__chant-3", { ownerUid: texte("bruno"), sharedWith: liste() }), 403);
  assert.equal(await ecrire("bruno", "/partitions/anna__chant-1", { ownerUid: texte("anna"), sharedWith: liste("bruno") }), 403);
  assert.equal(await ecrire("anna", "/partitions/anna__choix", { partageTout: liste("bruno") }), 200);
  assert.equal(await ecrire("anna", "/partitions/anna__choix", { sharedWith: liste("bruno") }), 403);
  assert.equal(await ecrire("anna", "/partitions/anna__choix", { ownerUid: texte("anna") }), 403, "le document de choix n'est pas une partition");
});

// ─── pushSubscriptions ────────────────────────────────────────────────────────

test("abonnements : chacun gère ses appareils, à son nom", async () => {
  const appareil = (uid: string) => ({ uid: texte(uid), endpoint: texte("https://push.example/1") });
  assert.equal(await ecrire("anna", "/pushSubscriptions/anna__a1", appareil("anna")), 200);
  assert.equal(await ecrire("anna", "/pushSubscriptions/anna__a1", appareil("anna")), 200, "se réabonner");
  assert.equal(await ecrire("anna", "/pushSubscriptions/anna__a2", appareil("bruno")), 403);
  assert.equal(await ecrire("anna", "/pushSubscriptions/anna__a1", appareil("bruno")), 403);
  assert.equal(await ecrire("anna", "/pushSubscriptions/anna__a3", { endpoint: texte("https://push.example/3") }), 403, "sans uid");
  assert.equal(await ecrire("bruno", "/pushSubscriptions/anna__a1", appareil("bruno")), 403);
  assert.equal(await lire("bruno", "/pushSubscriptions/anna__a1"), 403);
  assert.equal(await supprimer("bruno", "/pushSubscriptions/anna__a1"), 403);
  assert.equal(await supprimer("anna", "/pushSubscriptions/anna__a1"), 200, "se désabonner");
});

// ─── notifications (la cloche) ────────────────────────────────────────────────

test("cloche : un membre lit les siennes et celles pour tous, personne n'écrit", async () => {
  await ecrire("owner", "/notifications/n1", { recipients: liste("anna"), everyone: { booleanValue: false } });
  assert.deepEqual(await requete("anna", ou("notifications", "recipients", "ARRAY_CONTAINS", "anna")), { statut: 200, ids: ["n1"] });
  assert.equal((await requete(null, ou("notifications", "recipients", "ARRAY_CONTAINS", "anna"))).statut, 403);
  assert.equal(await ecrire("anna", "/notifications/n2", { recipients: liste("bruno") }), 403);
});

test("cloche : la requête de l'app rend les miennes et celles pour tous, après la date donnée", async () => {
  const n = (id: string, minute: string, ...uids: string[]) => ecrire("owner", `/notifications/${id}`, {
    recipients: liste(...uids), everyone: { booleanValue: uids.length === 0 }, createdAt: { timestampValue: `2026-12-30T10:${minute}:00Z` },
  });
  await n("ancienne", "00", "anna");
  await n("mienne", "10", "anna", "bruno");
  await n("a-bruno", "20", "bruno");
  await n("pour-tous", "30");
  assert.deepEqual(await requete("anna", requeteCloche("anna", 0, 20)), { statut: 200, ids: ["ancienne", "mienne", "pour-tous"] });
  assert.deepEqual(await requete("anna", requeteCloche("anna", Date.parse("2026-12-30T10:05:00Z"), 20)), { statut: 200, ids: ["mienne", "pour-tous"] });
  assert.deepEqual(await requete("anna", requeteCloche("anna", 0, 1)), { statut: 200, ids: ["pour-tous"] });
});

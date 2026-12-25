/**
 * Export Firestore -> fichiers NDJSON (+ CSV optionnel)
 *
 * Format principal : NDJSON (1 document JSON par ligne). Il conserve les
 * structures imbriquées et les types Firestore (via un encodage balisé),
 * ce qui permet de réimporter sans perte vers Postgres.
 * Le CSV est dérivé du NDJSON (aplati) : pratique pour inspecter dans
 * Excel / Sheets, ou pour un COPY Postgres sur des tables simples.
 *
 * Connexion : réutilise adminDb() de src/lib/push/admin.ts (variable
 * FIREBASE_SERVICE_ACCOUNT lue dans .env.local) : rien d'autre à configurer.
 *
 * À lancer depuis scripts/migration, avec .env.local chargé :
 *
 *   # 1. voir les collections et leur structure (sans exporter les données)
 *   npx tsx --env-file=../../.env.local export.ts --inspect
 *
 *   # 2. collections racines + sous-collections (collection groups)
 *   npx tsx --env-file=../../.env.local export.ts --collections users,posts --groups comments
 *
 *   # 3. toutes les collections racines, sortie CSV en plus
 *   npx tsx --env-file=../../.env.local export.ts --discover --groups comments --format both --out ./export
 *
 * Sortie dans --out (défaut ./export) :
 *   users.ndjson, posts.ndjson, group__comments.ndjson, [*.csv], manifest.json
 *
 * ⚠ Chaque document lu = 1 lecture facturée par Firestore.
 * ⚠ L'export contient vos données (potentiellement personnelles) : ne le
 *   commitez pas, et supprimez-le une fois la migration validée.
 */
import { createWriteStream, createReadStream, mkdirSync, writeFileSync, type WriteStream } from "node:fs";
import { createInterface } from "node:readline";
import { once } from "node:events";
import path from "node:path";
import { parseArgs } from "node:util";
import { getApp } from "firebase-admin/app";
import {
  type Firestore,
  Timestamp,
  DocumentReference,
  GeoPoint,
  FieldPath,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { adminDb } from "../../src/lib/push/admin";

/* ------------------------------------------------------------------ */
/* Arguments                                                           */
/* ------------------------------------------------------------------ */

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    collections: { type: "string" }, // ex: users,posts
    groups: { type: "string" }, // ex: comments (collectionGroup : sous-collections de tous niveaux)
    discover: { type: "boolean", default: false }, // liste les collections racines automatiquement
    out: { type: "string", default: "./export" },
    format: { type: "string", default: "ndjson" }, // ndjson | csv | both
    "page-size": { type: "string", default: "500" },
    inspect: { type: "boolean", default: false }, // liste collections + structure, sans exporter les données
    sample: { type: "string", default: "20" }, // nb de documents échantillonnés par --inspect
  },
});

console.log("▶ export.ts démarré");
if (positionals.length) {
  console.warn(
    `⚠ Argument(s) ignoré(s) : ${positionals.join(" ")} (les options comme --discover n'ont pas de valeur : écrire --discover seul)`,
  );
}

const OUT_DIR = args.out!;
const FORMAT = args.format!;
const PAGE_SIZE = Number(args["page-size"]);

if (!["ndjson", "csv", "both"].includes(FORMAT)) {
  console.error("--format doit valoir ndjson, csv ou both");
  process.exit(1);
}

/** Connexion via adminDb() (src/lib/push/admin.ts), avec un message clair en cas d'échec. */
function connect(): Firestore {
  try {
    const db = adminDb();
    console.log(`  Firestore : projet ${getApp().options.projectId ?? "?"}`);
    return db;
  } catch (err) {
    console.error(`✖ Connexion impossible : ${(err as Error).message}`);
    console.error("  Lancez le script avec : npx tsx --env-file=../../.env.local export.ts ...");
    process.exit(1);
  }
}
const fs = connect();

/* ------------------------------------------------------------------ */
/* Encodage des types Firestore                                        */
/* ------------------------------------------------------------------ */

/** Encode récursivement les types non-JSON en objets balisés { __type, ... }. */
function encode(value: any): any {
  if (value instanceof Timestamp) return { __type: "timestamp", value: value.toDate().toISOString() };
  if (value instanceof DocumentReference) return { __type: "ref", path: value.path };
  if (value instanceof GeoPoint) return { __type: "geopoint", lat: value.latitude, lng: value.longitude };
  if (value instanceof Uint8Array) return { __type: "bytes", base64: Buffer.from(value).toString("base64") };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
  }
  return value;
}

/* ------------------------------------------------------------------ */
/* Lecture paginée + écriture NDJSON                                   */
/* ------------------------------------------------------------------ */

async function* readAll(query: Query): AsyncGenerator<QueryDocumentSnapshot[]> {
  let last: QueryDocumentSnapshot | undefined;
  while (true) {
    let q = query.orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
    if (last) q = q.startAfter(last);
    const snap = await q.get();
    if (snap.empty) return;
    yield snap.docs;
    last = snap.docs[snap.docs.length - 1];
  }
}

/** Écrit une ligne en respectant le backpressure (évite de saturer la mémoire). */
async function writeLine(ws: WriteStream, line: string) {
  if (!ws.write(line + "\n")) await once(ws, "drain");
}

async function closeStream(ws: WriteStream) {
  ws.end();
  await once(ws, "finish");
}

type FileInfo = {
  source: string;
  kind: "collection" | "group";
  documents: number;
  expected: number | null;
  ndjson: string;
  csv?: string;
};

async function exportQuery(kind: "collection" | "group", name: string): Promise<FileInfo> {
  const query = kind === "group" ? fs.collectionGroup(name) : fs.collection(name);
  const base = kind === "group" ? `group__${name}` : name.replace(/\//g, "__");
  const ndjsonPath = path.join(OUT_DIR, `${base}.ndjson`);

  // Nombre attendu côté Firestore (agrégation count(), peu coûteuse) pour contrôle
  let expected: number | null = null;
  try {
    expected = (await query.count().get()).data().count;
  } catch {
    /* count() indisponible : on continue sans contrôle */
  }

  const ws = createWriteStream(ndjsonPath, { encoding: "utf8" });
  let documents = 0;
  for await (const docs of readAll(query)) {
    for (const d of docs) {
      // _id et _path sont séparés de "data" pour éviter toute collision de noms
      await writeLine(ws, JSON.stringify({ _id: d.id, _path: d.ref.path, data: encode(d.data()) }));
    }
    documents += docs.length;
    console.log(`  ${base}: ${documents}${expected !== null ? ` / ${expected}` : ""}`);
  }
  await closeStream(ws);

  const info: FileInfo = { source: name, kind, documents, expected, ndjson: path.basename(ndjsonPath) };

  if (FORMAT === "csv" || FORMAT === "both") {
    const csvPath = path.join(OUT_DIR, `${base}.csv`);
    await ndjsonToCsv(ndjsonPath, csvPath);
    info.csv = path.basename(csvPath);
  }
  return info;
}

/* ------------------------------------------------------------------ */
/* NDJSON -> CSV (aplatissement)                                       */
/* ------------------------------------------------------------------ */

async function* readLines(file: string): AsyncGenerator<string> {
  const rl = createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) if (line) yield line;
}

/** Valeur "lisible" pour un type balisé. */
function plain(tagged: any): unknown {
  switch (tagged.__type) {
    case "timestamp": return tagged.value; // ISO 8601
    case "ref": return tagged.path;
    case "geopoint": return `${tagged.lat},${tagged.lng}`;
    case "bytes": return tagged.base64;
    default: return JSON.stringify(tagged);
  }
}

/** Maps imbriquées -> colonnes "a.b.c" ; tableaux -> chaîne JSON. */
function flatten(value: any, prefix: string, out: Record<string, unknown>) {
  if (Array.isArray(value)) {
    out[prefix] = JSON.stringify(value);
  } else if (value && typeof value === "object") {
    if (value.__type) {
      out[prefix] = plain(value);
      return;
    }
    const keys = Object.keys(value);
    if (keys.length === 0) out[prefix] = "{}";
    for (const k of keys) flatten(value[k], prefix ? `${prefix}.${k}` : k, out);
  } else {
    out[prefix] = value;
  }
}

function toRow(line: string): Record<string, unknown> {
  const doc = JSON.parse(line);
  const row: Record<string, unknown> = { _id: doc._id, _path: doc._path };
  flatten(doc.data, "", row);
  return row;
}

const esc = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** 2 passes : (1) collecte des colonnes (Firestore est sans schéma), (2) écriture. */
async function ndjsonToCsv(src: string, dest: string) {
  const headers = new Set<string>(["_id", "_path"]);
  for await (const line of readLines(src)) Object.keys(toRow(line)).forEach((k) => headers.add(k));
  const cols = [...headers];

  const ws = createWriteStream(dest, { encoding: "utf8" });
  await writeLine(ws, cols.map(esc).join(","));
  for await (const line of readLines(src)) {
    const row = toRow(line);
    await writeLine(ws, cols.map((c) => esc(row[c])).join(","));
  }
  await closeStream(ws);
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Inspection (--inspect) : structure sans les valeurs                 */
/* ------------------------------------------------------------------ */

function typeOf(v: any): string {
  if (v === null) return "null";
  if (v instanceof Timestamp) return "timestamp";
  if (v instanceof DocumentReference) return "reference";
  if (v instanceof GeoPoint) return "geopoint";
  if (v instanceof Uint8Array) return "bytes";
  if (Array.isArray(v)) return "array";
  return typeof v === "object" ? "map" : typeof v;
}

/**
 * Pour chaque collection : nombre de documents (count(), peu coûteux),
 * champs et types vus sur un échantillon, et sous-collections détectées.
 * Le résultat ne contient AUCUNE valeur de données : il peut être partagé.
 */
async function runInspect(names: string[]) {
  const sample = Number(args.sample);
  const report: unknown[] = [];

  for (const name of names) {
    const col = fs.collection(name);
    const total = (await col.count().get()).data().count;
    const snap = await col.limit(sample).get();

    const fields: Record<string, Set<string>> = {};
    const subs = new Set<string>();
    for (const d of snap.docs) {
      for (const [k, v] of Object.entries(d.data())) (fields[k] ??= new Set()).add(typeOf(v));
      for (const s of await d.ref.listCollections()) subs.add(s.id);
    }

    report.push({
      collection: name,
      documents: total,
      sampled: snap.size,
      fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, [...v].sort().join(" | ")])),
      subcollections: [...subs],
    });
  }

  const file = path.join(OUT_DIR, "inspect.json");
  writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  console.log(`\n✔ Structure écrite dans ${path.resolve(file)} (aucune valeur de données, seulement noms et types)`);
  console.log(
    "ℹ Champs et sous-collections détectés sur un échantillon : un champ rare peut manquer (augmentez --sample).",
  );
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });

  const collections = (args.collections ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const groups = (args.groups ?? "").split(",").map((s) => s.trim()).filter(Boolean);

  if (args.inspect) {
    console.log("Connexion à Firestore et inspection…");
    const names = collections.length ? collections : (await fs.listCollections()).map((c) => c.id);
    await runInspect(names);
    return;
  }

  if (args.discover) {
    console.log("Connexion à Firestore et recherche des collections racines…");
    const roots = (await fs.listCollections()).map((c) => c.id);
    console.log(`Collections racines détectées : ${roots.join(", ") || "(aucune)"}`);
    for (const r of roots) if (!collections.includes(r)) collections.push(r);
  }

  if (collections.length === 0 && groups.length === 0) {
    console.error("Rien à exporter : utilisez --collections, --groups ou --discover");
    process.exit(1);
  }

  const files: FileInfo[] = [];
  for (const name of collections) {
    console.log(`▶ collection ${name}`);
    files.push(await exportQuery("collection", name));
  }
  for (const name of groups) {
    console.log(`▶ collection group ${name}`);
    files.push(await exportQuery("group", name));
  }

  const manifest = {
    exportedAt: new Date().toISOString(),
    projectId: getApp().options.projectId ?? null,
    format: FORMAT,
    files,
  };
  writeFileSync(path.join(OUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));

  console.table(
    files.map((f) => ({ source: f.source, type: f.kind, exportés: f.documents, attendus: f.expected ?? "?" })),
  );
  const mismatch = files.filter((f) => f.expected !== null && f.expected !== f.documents);
  if (mismatch.length) {
    console.warn(
      `⚠ Écart de comptage (des documents ont pu changer pendant l'export) : ${mismatch.map((f) => f.source).join(", ")}`,
    );
  }
  console.log(`✔ Export terminé dans ${path.resolve(OUT_DIR)}`);
}

main()
  .then(() => fs.terminate())
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
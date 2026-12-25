/**
 * Analyse de la structure d'un export Firestore (fichiers .ndjson de export.ts)
 *
 * Lit les fichiers du dossier d'export (aucun accès à Firestore, aucun coût) et écrit
 * <dossier>/structure.json : pour chaque collection et sous-collection,
 *   - nombre de documents, forme des identifiants (sans les valeurs)
 *   - pour les sous-collections : chemins parents ("plannings/{id}/dimanches/{id}")
 *     et nombre de documents dont le parent n'existe pas (documents "fantômes")
 *   - chaque champ : présence (nb de documents), types rencontrés, longueur max des
 *     textes, collections ciblées par les références, contenu des tableaux
 *
 * AUCUNE VALEUR DE DONNÉE n'est écrite : le rapport peut être partagé pour concevoir
 * le schéma Postgres.
 *
 * Utilisation (depuis scripts/migration) :
 *   node analyze-export.cjs                  # dossier ./export
 *   node analyze-export.cjs --dir ./export
 */
"use strict";

const { createReadStream, readdirSync, writeFileSync, existsSync } = require("node:fs");
const { createInterface } = require("node:readline");
const path = require("node:path");
const { parseArgs } = require("node:util");

const { values: args } = parseArgs({ options: { dir: { type: "string", default: "./export" } } });
const DIR = path.resolve(args.dir);
const MAX_DEPTH = 4; // profondeur d'exploration des maps imbriquées
const MAX_EXPANDED_KEYS = 30; // au-delà, une map est considérée comme un dictionnaire (clés dynamiques)

if (!existsSync(DIR)) {
  console.error(`✖ Dossier introuvable : ${DIR}`);
  process.exit(1);
}
const files = readdirSync(DIR).filter((f) => f.endsWith(".ndjson")).sort();
if (files.length === 0) {
  console.error(`✖ Aucun fichier .ndjson dans ${DIR} : lancez d'abord export.ts`);
  process.exit(1);
}

async function* readDocs(file) {
  const rl = createInterface({ input: createReadStream(path.join(DIR, file), "utf8"), crlfDelay: Infinity });
  for await (const line of rl) if (line) yield JSON.parse(line);
}

/** "abc123XYZ..." -> forme anonyme : lettres=a, chiffres=9, runs > 3 compressés (a{20}). */
function shape(id) {
  const s = id.replace(/[A-Za-z]/g, "a").replace(/[0-9]/g, "9");
  return s.replace(/(.)\1{3,}/g, (m, c) => `${c}{${m.length}}`);
}

/** "plannings/P1/dimanches/D1" -> "plannings/{id}/dimanches/{id}" */
function pathPattern(p) {
  return p
    .split("/")
    .map((seg, i) => (i % 2 === 1 ? "{id}" : seg))
    .join("/");
}

function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "object") {
    if (v.__type) return v.__type === "ref" ? "reference" : v.__type; // timestamp, geopoint, bytes
    return "map";
  }
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  return typeof v; // string, boolean
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;
const inc = (obj, key, n = 1) => (obj[key] = (obj[key] ?? 0) + n);

/** Enregistre une valeur sous le chemin `p` ; `seen` = chemins déjà comptés pour ce document. */
function record(fields, seen, p, v, depth) {
  const f = (fields[p] ??= { present: 0, types: {} });
  if (!seen.has(p)) {
    seen.add(p);
    f.present++;
  }
  const t = typeOf(v);
  inc(f.types, t);

  if (t === "string") {
    f.maxLength = Math.max(f.maxLength ?? 0, v.length);
    if (ISO_DATE.test(v)) inc(f, "isoDateStrings");
    if (v === "") inc(f, "emptyStrings");
  } else if (t === "reference") {
    (f.refTargets ??= {});
    inc(f.refTargets, v.path.split("/")[0]);
  } else if (t === "array") {
    f.maxItems = Math.max(f.maxItems ?? 0, v.length);
    for (const item of v) {
      const it = typeOf(item);
      (f.itemTypes ??= {});
      inc(f.itemTypes, it);
      if (it === "map" && depth < MAX_DEPTH) walkMap(fields, seen, `${p}[]`, item, depth + 1);
      if (it === "string") f.itemMaxLength = Math.max(f.itemMaxLength ?? 0, item.length);
      if (it === "reference") inc((f.refTargets ??= {}), item.path.split("/")[0]);
    }
  } else if (t === "map" && depth < MAX_DEPTH) {
    walkMap(fields, seen, p, v, depth + 1);
  }
}

function walkMap(fields, seen, prefix, obj, depth) {
  const keys = Object.keys(obj);
  const dynamic = keys.length > MAX_EXPANDED_KEYS;
  if (dynamic) {
    const f = (fields[prefix] ??= { present: 0, types: {} });
    f.dynamicKeys = Math.max(f.dynamicKeys ?? 0, keys.length); // dictionnaire à clés variables
  }
  for (const k of keys) record(fields, seen, dynamic ? `${prefix}.*` : prefix ? `${prefix}.${k}` : k, obj[k], depth);
}

async function main() {
  // Passe 1 : tous les chemins de documents (pour détecter les parents manquants)
  const allPaths = new Set();
  for (const file of files) for await (const d of readDocs(file)) allPaths.add(d._path);

  // Passe 2 : analyse
  const report = {};
  for (const file of files) {
    const base = file.replace(/\.ndjson$/, "");
    const isGroup = base.startsWith("group__");
    const name = isGroup ? base.slice("group__".length) : base;
    const key = isGroup ? `${name} (sous-collection)` : name;

    const r = (report[key] = {
      kind: isGroup ? "sous-collection" : "collection",
      documents: 0,
      idShapes: {},
      ...(isGroup ? { parentPaths: {}, parentMissing: 0 } : {}),
      fields: {},
    });

    for await (const d of readDocs(file)) {
      r.documents++;
      inc(r.idShapes, shape(d._id));
      if (isGroup) {
        inc(r.parentPaths, pathPattern(d._path));
        const parent = d._path.split("/").slice(0, -2).join("/");
        if (!allPaths.has(parent)) r.parentMissing++;
      }
      const seen = new Set();
      walkMap(r.fields, seen, "", d.data ?? {}, 0);
    }

    // formes d'identifiants : garder les 5 plus fréquentes
    r.idShapes = Object.fromEntries(Object.entries(r.idShapes).sort((a, b) => b[1] - a[1]).slice(0, 5));
    r.fields = Object.fromEntries(Object.entries(r.fields).sort(([a], [b]) => a.localeCompare(b)));
  }

  const out = path.join(DIR, "structure.json");
  writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), collections: report }, null, 2));

  console.table(
    Object.entries(report).map(([name, r]) => ({
      collection: name,
      documents: r.documents,
      champs: Object.keys(r.fields).length,
      "parents manquants": r.parentMissing ?? "",
    })),
  );
  console.log(`✔ Structure écrite dans ${out} (aucune valeur de données : seulement noms, types et comptages)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
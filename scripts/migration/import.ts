import { createReadStream } from "node:fs";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { createInterface as createReadline } from "node:readline";
import { createInterface as createPrompt } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import {
  getTableColumns,
  getTableName,
  sql,
} from "drizzle-orm";
import type {
  AnyPgColumn,
  PgInsertValue,
  PgTable,
  PgUpdateSetSource,
} from "drizzle-orm/pg-core";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { first, tx, type Tx } from "@/lib/server/db";

type ExportRow = {
  _id: string;
  _path: string;
  data: Record<string, unknown>;
};

type ManifestFile = {
  source: string;
  kind: "collection" | "group";
  documents: number;
  ndjson: string;
};

type Options = {
  dryRun: boolean;
  only: Set<string>;
  skip: Set<string>;
  limit: number | null;
};

type TargetSpec = {
  table: PgTable;
  conflictColumns: AnyPgColumn[];
  transform: (row: ExportRow) => Record<string, unknown>;
  when?: (row: ExportRow) => boolean;
  parent?: {
    source: string;
    table: PgTable;
    column: AnyPgColumn;
    id: (row: ExportRow) => string;
  };
};

type SourceSpec = {
  name: string;
  file: string;
  kind: "collection" | "group";
  targets: TargetSpec[];
  stubFrom?: Array<{ file: string; root: string }>;
  stubTransform?: (row: ExportRow) => Record<string, unknown>;
};

type SourceReport = {
  source: string;
  file: string;
  manifest: number;
  dbLines: number;
  rejects: number;
  expected: number;
};

class RejectError extends Error {}

const EXPORT_DIR = new URL("./export/", import.meta.url);
const REJECTS_PATH = new URL("./export/rejects.ndjson", import.meta.url);
const MANIFEST_PATH = new URL("./export/manifest.json", import.meta.url);
const BATCH_SIZE = 500;
const ISO_FULL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

function reject(reason: string): never {
  throw new RejectError(reason);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function decodeJson(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map(decodeJson);
  if (!isRecord(value)) return value;
  const kind = value.__type;
  if (kind === "timestamp") {
    if (typeof value.value !== "string") reject("timestamp invalide");
    const date = new Date(value.value);
    if (Number.isNaN(date.getTime())) reject("timestamp invalide");
    return date;
  }
  if (kind === "ref") reject("référence Firestore non prise en charge");
  if (kind === "geopoint") {
    if (typeof value.lat !== "number" || typeof value.lng !== "number") reject("géopoint invalide");
    return { lat: value.lat, lng: value.lng };
  }
  if (kind === "bytes") {
    if (typeof value.base64 !== "string") reject("bytes invalides");
    return value.base64;
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decodeJson(item)]));
}

function text(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value;
  reject("type texte inattendu");
}

function bool(value: unknown): boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return value;
  reject("type booléen inattendu");
}

function number(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  reject("type numérique inattendu");
}

function date(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) reject("horodatage invalide");
    return value;
  }
  if (isRecord(value) && value.__type === "timestamp") {
    const decoded = decodeJson(value);
    if (decoded instanceof Date) return decoded;
    reject("horodatage invalide");
  }
  if (typeof value === "string" && ISO_FULL.test(value)) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  reject("horodatage invalide");
}

function json(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  const decoded = decodeJson(value);
  if (Array.isArray(decoded) || isRecord(decoded)) return decoded;
  reject("type JSON inattendu");
}

function sourceData(row: ExportRow): Record<string, unknown> {
  if (!isRecord(row.data)) reject("data doit être un objet");
  return row.data;
}

function pathParts(row: ExportRow): string[] {
  const parts = row._path.split("/");
  if (parts.length < 4) reject("chemin de sous-collection invalide");
  return parts;
}

function parentId(row: ExportRow): string {
  const parts = pathParts(row);
  return parts[parts.length - 3];
}

function rootName(row: ExportRow): string {
  return row._path.split("/")[0];
}

function withId(row: ExportRow): Record<string, unknown> {
  if (typeof row._id !== "string" || row._id.length === 0) reject("identifiant absent");
  return { id: row._id };
}

function rootTransform(
  row: ExportRow,
  map: Record<string, [source: string, convert: (value: unknown) => unknown]>,
): Record<string, unknown> {
  return { ...withId(row), ...mapFields(sourceData(row), map) };
}

function childTransform(
  row: ExportRow,
  parentColumn: string,
  map: Record<string, [source: string, convert: (value: unknown) => unknown]>,
): Record<string, unknown> {
  return { ...rootTransform(row, map), [parentColumn]: parentId(row) };
}

function mapFields(
  data: Record<string, unknown>,
  map: Record<string, [source: string, convert: (value: unknown) => unknown]>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(map).map(([target, [source, convert]]) => [target, convert(data[source])]),
  );
}

function parseOptions(argv: string[]): Options {
  let only = new Set<string>();
  let skip = new Set<string>();
  let limit: number | null = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--only") {
      only = new Set((argv[++i] ?? "").split(",").map((x) => x.trim()).filter(Boolean));
    } else if (arg === "--skip") {
      skip = new Set((argv[++i] ?? "").split(",").map((x) => x.trim()).filter(Boolean));
    } else if (arg === "--limit") {
      const raw = argv[++i];
      limit = raw && /^\d+$/.test(raw) ? Number(raw) : null;
      if (limit === null || limit < 1) throw new Error("Option --limit invalide");
    } else {
      throw new Error(`Option inconnue : ${arg}`);
    }
  }
  return { dryRun: process.env.DRY_RUN === "1", only, skip, limit };
}

function selected(name: string, options: Options): boolean {
  return (!options.only.size || options.only.has(name)) && !options.skip.has(name);
}

async function parseManifest(): Promise<ManifestFile[]> {
  const parsed = JSON.parse(await readFile(MANIFEST_PATH, "utf8")) as { files: ManifestFile[] };
  return parsed.files;
}

const sourceSpecs: SourceSpec[] = [
  {
    name: "users",
    file: "users.ndjson",
    kind: "collection",
    targets: [{
      table: schema.users,
      conflictColumns: [schema.users.id],
      transform: (row) => rootTransform(row, {
        email: ["email", text],
        firstName: ["firstName", text],
        lastName: ["lastName", text],
        planningName: ["planningName", text],
        serviceRoles: ["serviceRoles", json],
        annonces: ["annonces", json],
        notify: ["notify", json],
        equipes: ["equipes", bool],
        plannings: ["plannings", json],
        dansEquipes: ["dansEquipes", json],
        referentDe: ["referentDe", json],
        coordination: ["coordination", bool],
        groupe: ["groupe", text],
        remplitParRole: ["remplitParRole", json],
        publieParRole: ["publieParRole", json],
        notifieParRole: ["notifieParRole", json],
        sousEquipes: ["sousEquipes", json],
        referentSous: ["referentSous", json],
        lieuxLouange: ["lieuxLouange", json],
        lieuxRegie: ["lieuxRegie", json],
        joue: ["joue", json],
        responsabilites: ["responsabilites", json],
      }),
    }],
  },
  {
    name: "equipes",
    file: "equipes.ndjson",
    kind: "collection",
    targets: [{
      table: schema.equipes,
      conflictColumns: [schema.equipes.id],
      transform: (row) => rootTransform(row, {
        parNom: ["parNom", text],
        parUid: ["parUid", text],
        membres: ["membres", json],
        updatedAt: ["updatedAt", text],
      }),
    }],
  },
  {
    name: "groupes",
    file: "groupes.ndjson",
    kind: "collection",
    targets: [{
      table: schema.groupes,
      conflictColumns: [schema.groupes.id],
      transform: (row) => rootTransform(row, {
        president: ["president", json],
        vp: ["vp", json],
        maxVp: ["maxVp", number],
        roles: ["roles", json],
        updatedAt: ["updatedAt", date],
        parUid: ["parUid", text],
        parNom: ["parNom", text],
      }),
    }],
  },
  {
    name: "evenements",
    file: "evenements.ndjson",
    kind: "collection",
    targets: [{
      table: schema.evenements,
      conflictColumns: [schema.evenements.id],
      transform: (row) => rootTransform(row, {
        titre: ["titre", text],
        type: ["type", text],
        pour: ["pour", text],
        date: ["date", text],
        heure: ["heure", text],
        heureFin: ["heureFin", text],
        dateFin: ["dateFin", text],
        lieu: ["lieu", text],
        salle: ["salle", text],
        description: ["description", text],
        liens: ["liens", json],
        images: ["images", json],
        placesMax: ["placesMax", number],
        inscriptions: ["inscriptions", text],
        inscriptionDebut: ["inscriptionDebut", text],
        inscriptionFin: ["inscriptionFin", text],
        inscriptionOuverte: ["inscriptionOuverte", bool],
        sansCompte: ["sansCompte", bool],
        lienExterne: ["lienExterne", text],
        contact: ["contact", text],
        organisateurUid: ["organisateurUid", text],
        organisateurNom: ["organisateurNom", text],
        epingle: ["epingle", bool],
        expiresAt: ["expiresAt", text],
        compteRendu: ["compteRendu", json],
        deplacement: ["deplacement", json],
        inscrits: ["inscrits", number],
        inscritsSansCompte: ["inscritsSansCompte", number],
        reunion: ["reunion", bool],
        createdAt: ["createdAt", date],
        updatedAt: ["updatedAt", date],
      }),
    }],
  },
  {
    name: "programmes",
    file: "programmes.ndjson",
    kind: "collection",
    targets: [{
      table: schema.programmes,
      conflictColumns: [schema.programmes.id],
      transform: (row) => rootTransform(row, {
        nom: ["nom", text],
        jourJ: ["jourJ", text],
        debut: ["debut", text],
        passages: ["passages", json],
        createdBy: ["createdBy", text],
        updatedAt: ["updatedAt", date],
        fin: ["fin", text],
        plages: ["plages", json],
        duree: ["duree", number],
        quiAutorises: ["quiAutorises", json],
        ouvert: ["ouvert", bool],
        fermees: ["fermees", bool],
        fete: ["fete", text],
        annee: ["annee", number],
        modifiePar: ["modifiePar", text],
        image: ["image", text],
        aImage: ["aImage", bool],
        visible: ["visible", bool],
      }),
    }],
  },
  {
    name: "setlists",
    file: "setlists.ndjson",
    kind: "collection",
    targets: [{
      table: schema.setlists,
      conflictColumns: [schema.setlists.id],
      transform: (row) => rootTransform(row, {
        title: ["title", text],
        leader: ["leader", text],
        category: ["category", text],
        date: ["date", text],
        moment: ["moment", text],
        notes: ["notes", text],
        isDraft: ["isDraft", bool],
        ownerId: ["ownerId", text],
        createdAt: ["createdAt", date],
        isPrivate: ["isPrivate", bool],
        language: ["language", text],
        items: ["items", json],
        updatedAt: ["updatedAt", date],
        majLe: ["majLe", date],
        presentationUrl: ["presentationUrl", text],
        editeurs: ["editeurs", json],
        rolesPartage: ["rolesPartage", json],
        fete: ["fete", json],
        supprimeeLe: ["supprimeeLe", text],
        supprimeePar: ["supprimeePar", text],
      }),
    }],
  },
  {
    name: "harmonie",
    file: "harmonie.ndjson",
    kind: "collection",
    targets: [{
      table: schema.harmonie,
      conflictColumns: [schema.harmonie.id],
      transform: withId,
    }],
    stubFrom: [{ file: "group__rejets.ndjson", root: "harmonie" }],
    stubTransform: (row) => ({ id: parentId(row) }),
  },
  {
    name: "plannings",
    file: "plannings.ndjson",
    kind: "collection",
    targets: [{
      table: schema.plannings,
      conflictColumns: [schema.plannings.id],
      transform: withId,
    }],
    stubFrom: [
      { file: "group__dimanches.ndjson", root: "plannings" },
      { file: "group__history.ndjson", root: "plannings" },
    ],
    stubTransform: (row) => ({ id: parentId(row) }),
  },
  {
    name: "annotations",
    file: "annotations.ndjson",
    kind: "collection",
    targets: [{
      table: schema.annotations,
      conflictColumns: [schema.annotations.id],
      transform: (row) => rootTransform(row, {
        strokes: ["strokes", text],
        updatedAt: ["updatedAt", date],
      }),
    }],
  },
  {
    name: "backOffice",
    file: "backOffice.ndjson",
    kind: "collection",
    targets: [{
      table: schema.backOffice,
      conflictColumns: [schema.backOffice.id],
      transform: (row) => rootTransform(row, {
        majLe: ["majLe", text],
        tableauDeBord: ["tableauDeBord", json],
      }),
    }],
  },
  {
    name: "config",
    file: "config.ndjson",
    kind: "collection",
    targets: [{
      table: schema.appConfig,
      conflictColumns: [schema.appConfig.id],
      transform: (row) => rootTransform(row, {
        registrationOpen: ["registrationOpen", bool],
      }),
    }],
  },
  {
    name: "coursProgres",
    file: "coursProgres.ndjson",
    kind: "collection",
    targets: [{
      table: schema.coursProgres,
      conflictColumns: [schema.coursProgres.id],
      transform: (row) => rootTransform(row, {
        fini: ["fini", json],
      }),
    }],
  },
  {
    name: "notifLog",
    file: "notifLog.ndjson",
    kind: "collection",
    targets: [{
      table: schema.notifLog,
      conflictColumns: [schema.notifLog.id],
      transform: (row) => rootTransform(row, {
        at: ["at", number],
        uid: ["uid", text],
        date: ["date", text],
        moment: ["moment", text],
        kind: ["kind", text],
        evenementId: ["evenementId", text],
        pour: ["pour", text],
        recipientsCount: ["recipients", number],
        setlistId: ["setlistId", text],
        tag: ["tag", text],
        lastSentAt: ["lastSentAt", number],
        envoyeLe: ["envoyeLe", number],
        jetonCreation: ["jetonCreation", text],
        partagePrevenus: ["partagePrevenus", json],
        planning: ["planning", text],
        tri: ["tri", text],
        year: ["year", number],
      }),
    }],
  },
  {
    name: "notifPrefs",
    file: "notifPrefs.ndjson",
    kind: "collection",
    targets: [{
      table: schema.notifPrefs,
      conflictColumns: [schema.notifPrefs.id],
      transform: (row) => rootTransform(row, {
        lang: ["lang", text],
        reminders: ["reminders", bool],
        setlists: ["setlists", bool],
        annonces: ["annonces", bool],
        evenements: ["evenements", bool],
        taches: ["taches", bool],
        petitDej: ["petitDej", bool],
      }),
    }],
  },
  {
    name: "notifications",
    file: "notifications.ndjson",
    kind: "collection",
    targets: [{
      table: schema.notifications,
      conflictColumns: [schema.notifications.id],
      transform: (row) => rootTransform(row, {
        title: ["title", text],
        body: ["body", text],
        url: ["url", text],
        kind: ["kind", text],
        recipients: ["recipients", json],
        everyone: ["everyone", bool],
        createdAt: ["createdAt", date],
      }),
    }],
  },
  {
    name: "onboarding",
    file: "onboarding.ndjson",
    kind: "collection",
    targets: [{
      table: schema.onboarding,
      conflictColumns: [schema.onboarding.id],
      transform: (row) => rootTransform(row, {
        vu: ["vu", bool],
        version: ["version", number],
        le: ["le", text],
        seenAt: ["seenAt", text],
      }),
    }],
  },
  {
    name: "partitions",
    file: "partitions.ndjson",
    kind: "collection",
    targets: [
      {
        table: schema.partitions,
        conflictColumns: [schema.partitions.id],
        when: (row) => !row._id.endsWith("__choix"),
        transform: (row) => rootTransform(row, {
          ownerUid: ["ownerUid", text],
          ownerName: ["ownerName", text],
          base: ["base", text],
          content: ["content", text],
          structure: ["structure", json],
          sectionOrigins: ["sectionOrigins", json],
          jianpuChords: ["jianpuChords", json],
          key: ["key", text],
          traits: ["traits", json],
          sharedWith: ["sharedWith", json],
          sharedTraits: ["sharedTraits", bool],
          updatedAt: ["updatedAt", date],
        }),
      },
      {
        table: schema.partitionChoices,
        conflictColumns: [schema.partitionChoices.id],
        when: (row) => row._id.endsWith("__choix"),
        transform: (row) => {
          const d = sourceData(row);
          const uid = d.uid === undefined ? row._id.slice(0, - "__choix".length) : text(d.uid);
          if (!uid) reject("uid de choix absent");
          return {
            ...withId(row),
            uid,
            choices: json(d.choices),
            partageTout: json(d.partageTout),
            updatedAt: date(d.updatedAt),
          };
        },
      },
    ],
  },
  {
    name: "petitDej",
    file: "petitDej.ndjson",
    kind: "collection",
    targets: [{
      table: schema.petitDej,
      conflictColumns: [schema.petitDej.id],
      transform: (row) => rootTransform(row, {
        dimanche: ["dimanche", text],
        nom: ["nom", text],
        uid: ["uid", text],
        auteurUid: ["auteurUid", text],
        creeLe: ["creeLe", date],
        modifieLe: ["modifieLe", date],
      }),
    }],
  },
  {
    name: "planningReleases",
    file: "planningReleases.ndjson",
    kind: "collection",
    targets: [{
      table: schema.planningReleases,
      conflictColumns: [schema.planningReleases.id],
      transform: (row) => rootTransform(row, {
        published: ["published", json],
        annonces: ["annonces", json],
        updatedAt: ["updatedAt", date],
        updatedBy: ["updatedBy", text],
      }),
    }],
  },
  {
    name: "pushSubscriptions",
    file: "pushSubscriptions.ndjson",
    kind: "collection",
    targets: [{
      table: schema.pushSubscriptions,
      conflictColumns: [schema.pushSubscriptions.id],
      transform: (row) => rootTransform(row, {
        uid: ["uid", text],
        endpoint: ["endpoint", text],
        p256dh: ["p256dh", text],
        auth: ["auth", text],
        ua: ["ua", text],
        createdAt: ["createdAt", text],
      }),
    }],
  },
  {
    name: "reports",
    file: "reports.ndjson",
    kind: "collection",
    targets: [{
      table: schema.reports,
      conflictColumns: [schema.reports.id],
      transform: (row) => rootTransform(row, {
        kind: ["kind", text],
        title: ["title", text],
        description: ["description", text],
        songSlug: ["songSlug", text],
        songTitle: ["songTitle", text],
        pageUrl: ["pageUrl", text],
        authorId: ["authorId", text],
        authorName: ["authorName", text],
        authorEmail: ["authorEmail", text],
        createdAt: ["createdAt", date],
        status: ["status", text],
      }),
    }],
  },
  {
    name: "reservations",
    file: "reservations.ndjson",
    kind: "collection",
    targets: [{
      table: schema.reservations,
      conflictColumns: [schema.reservations.id],
      transform: (row) => rootTransform(row, {
        salle: ["salle", text],
        date: ["date", text],
        debut: ["debut", text],
        fin: ["fin", text],
        pour: ["pour", text],
        quoi: ["quoi", text],
        auteurUid: ["auteurUid", text],
        auteurNom: ["auteurNom", text],
        createdAt: ["createdAt", date],
        updatedAt: ["updatedAt", date],
        fete: ["fete", text],
        qui: ["qui", json],
        note: ["note", text],
        personnes: ["personnes", json],
        libre: ["libre", bool],
      }),
    }],
  },
  {
    name: "songProposals",
    file: "songProposals.ndjson",
    kind: "collection",
    targets: [{
      table: schema.songProposals,
      conflictColumns: [schema.songProposals.id],
      transform: (row) => rootTransform(row, {
        title: ["title", text],
        youtubeUrl: ["youtubeUrl", text],
        pdfUrl: ["pdfUrl", text],
        authorId: ["authorId", text],
        authorName: ["authorName", text],
        createdAt: ["createdAt", date],
        status: ["status", text],
        setlistId: ["setlistId", text],
        setlistTitre: ["setlistTitre", text],
      }),
    }],
  },
  {
    name: "surveyResponses",
    file: "surveyResponses.ndjson",
    kind: "collection",
    targets: [{
      table: schema.surveyResponses,
      conflictColumns: [schema.surveyResponses.id],
      transform: (row) => rootTransform(row, {
        uid: ["uid", text],
        authorEmail: ["authorEmail", text],
        authorName: ["authorName", text],
        createdAt: ["createdAt", date],
        answers: ["answers", json],
        submitted: ["submitted", bool],
        updatedAt: ["updatedAt", date],
      }),
    }],
  },
  {
    name: "usage",
    file: "usage.ndjson",
    kind: "collection",
    targets: [{
      table: schema.usage,
      conflictColumns: [schema.usage.id],
      transform: (row) => ({ ...withId(row), data: json(sourceData(row)) }),
    }],
  },
  {
    name: "creneaux",
    file: "group__creneaux.ndjson",
    kind: "group",
    targets: [{
      table: schema.programmeCreneaux,
      conflictColumns: [schema.programmeCreneaux.programmeId, schema.programmeCreneaux.id],
      parent: { source: "programmes", table: schema.programmes, column: schema.programmes.id, id: parentId },
      transform: (row) => childTransform(row, "programmeId", {
        dimanche: ["dimanche", text],
        debut: ["debut", text],
        fin: ["fin", text],
        libre: ["libre", bool],
        quoi: ["quoi", text],
        qui: ["qui", json],
        personnes: ["personnes", json],
        note: ["note", text],
        auteurUid: ["auteurUid", text],
        auteurNom: ["auteurNom", text],
        createdAt: ["createdAt", date],
        updatedAt: ["updatedAt", date],
      }),
    }],
  },
  {
    name: "dimanches",
    file: "group__dimanches.ndjson",
    kind: "group",
    targets: [{
      table: schema.planningDimanches,
      conflictColumns: [schema.planningDimanches.planningId, schema.planningDimanches.id],
      parent: { source: "plannings", table: schema.plannings, column: schema.plannings.id, id: parentId },
      transform: (row) => childTransform(row, "planningId", {
        date: ["date", text],
        modifieLe: ["modifieLe", date],
        modifiePar: ["modifiePar", text],
        batterie: ["batterie", text],
        cajonBatterie: ["cajonBatterie", text],
        choriste1: ["choriste1", text],
        choriste2: ["choriste2", text],
        choriste3: ["choriste3", text],
        guitare: ["guitare", text],
        guitariste: ["guitariste", text],
        musiciens: ["musiciens", text],
        orateur: ["orateur", text],
        percussion: ["percussion", text],
        pianiste: ["pianiste", text],
        piano: ["piano", text],
        ppt: ["ppt", text],
        presidence: ["presidence", text],
        sainteCene: ["sainteCene", text],
        sono: ["sono", text],
        sonoLive: ["sonoLive", text],
        theme: ["theme", text],
        traduction: ["traduction", text],
      }),
    }],
  },
  {
    name: "history",
    file: "group__history.ndjson",
    kind: "group",
    targets: [
      {
        table: schema.setlistHistory,
        conflictColumns: [schema.setlistHistory.setlistId, schema.setlistHistory.id],
        when: (row) => rootName(row) === "setlists",
        parent: { source: "setlists", table: schema.setlists, column: schema.setlists.id, id: parentId },
        transform: (row) => childTransform(row, "setlistId", {
          authorUid: ["authorUid", text],
          authorName: ["authorName", text],
          at: ["at", date],
          changes: ["changes", json],
        }),
      },
      {
        table: schema.planningHistory,
        conflictColumns: [schema.planningHistory.planningId, schema.planningHistory.id],
        when: (row) => rootName(row) === "plannings",
        parent: { source: "plannings", table: schema.plannings, column: schema.plannings.id, id: parentId },
        transform: (row) => childTransform(row, "planningId", {
          authorUid: ["authorUid", text],
          authorName: ["authorName", text],
          at: ["at", date],
          changes: ["changes", json],
        }),
      },
    ],
  },
  {
    name: "inscriptions",
    file: "group__inscriptions.ndjson",
    kind: "group",
    targets: [{
      table: schema.evenementInscription,
      conflictColumns: [schema.evenementInscription.evenementId, schema.evenementInscription.id],
      parent: { source: "evenements", table: schema.evenements, column: schema.evenements.id, id: parentId },
      transform: (row) => childTransform(row, "evenementId", {
        uid: ["uid", text],
        nom: ["nom", text],
        invites: ["invites", number],
        createdAt: ["createdAt", date],
      }),
    }],
  },
  {
    name: "rejets",
    file: "group__rejets.ndjson",
    kind: "group",
    targets: [{
      table: schema.harmonieRejets,
      conflictColumns: [schema.harmonieRejets.harmonieId, schema.harmonieRejets.id],
      parent: { source: "harmonie", table: schema.harmonie, column: schema.harmonie.id, id: parentId },
      transform: (row) => childTransform(row, "harmonieId", {
        suggestion: ["suggestion", text],
        uid: ["uid", text],
        auteur: ["auteur", text],
        creeLe: ["creeLe", date],
      }),
    }],
  },
  {
    name: "versions",
    file: "group__versions.ndjson",
    kind: "group",
    targets: [{
      table: schema.setlistVersions,
      conflictColumns: [schema.setlistVersions.setlistId, schema.setlistVersions.uid],
      parent: { source: "setlists", table: schema.setlists, column: schema.setlists.id, id: parentId },
      transform: (row) => {
        const value = childTransform(row, "setlistId", {
        authorUid: ["authorUid", text],
        authorName: ["authorName", text],
        items: ["items", json],
        choices: ["choices", json],
        updatedAt: ["updatedAt", date],
        });
        delete value.id;
        return { ...value, uid: row._id };
      },
    }],
  },
];

async function rejectRow(
  file: string,
  path: string,
  reason: string,
  rejects: Map<string, number>,
  rejectReasons: Map<string, number>,
): Promise<void> {
  await appendFile(
    REJECTS_PATH,
    `${JSON.stringify({ file, path, reason })}\n`,
    "utf8",
  );
  rejects.set(file, (rejects.get(file) ?? 0) + 1);
  rejectReasons.set(reason, (rejectReasons.get(reason) ?? 0) + 1);
}

async function* readRows(
  file: string,
  limit: number | null,
  rejects: Map<string, number>,
  rejectReasons: Map<string, number>,
): AsyncGenerator<ExportRow> {
  const rl = createReadline({
    input: createReadStream(new URL(file, EXPORT_DIR)),
    crlfDelay: Infinity,
  });
  let count = 0;
  for await (const line of rl) {
    if (!line.trim()) continue;
    if (limit !== null && count >= limit) break;
    count++;
    try {
      const parsed = JSON.parse(line) as unknown;
      if (!isRecord(parsed)) throw new Error();
      if (typeof parsed._id !== "string" || typeof parsed._path !== "string" || !isRecord(parsed.data)) {
        throw new Error();
      }
      yield parsed as unknown as ExportRow;
    } catch {
      await rejectRow(file, "<inconnu>", "JSON invalide", rejects, rejectReasons);
    }
  }
}

async function insertBatch(
  transaction: Tx,
  target: TargetSpec,
  rows: Record<string, unknown>[],
): Promise<void> {
  if (rows.length === 0) return;
  const columns = getTableColumns(target.table);
  const set = Object.fromEntries(
    Object.entries(columns).map(([key, column]) => [
      key,
      sql.raw(`excluded.${JSON.stringify(column.name)}`),
    ]),
  ) as PgUpdateSetSource<PgTable>;
  await transaction
    .insert(target.table)
    .values(rows as PgInsertValue<PgTable>[])
    .onConflictDoUpdate({
      target: target.conflictColumns,
      set,
    });
}

async function parentExists(
  parent: NonNullable<TargetSpec["parent"]>,
  id: string,
  parentSets: Map<string, Set<string>>,
): Promise<boolean> {
  const known = parentSets.get(parent.source);
  if (known) return known.has(id);
  const tableName = getTableName(parent.table);
  const result = await db.execute<{ id: string }>(
    sql`select ${parent.column} as id
        from gcc_import.${sql.identifier(tableName)}
        where ${parent.column} = ${id}
        limit 1`,
  );
  const row = first(result.rows);
  return row !== null;
}

async function collectStubs(
  spec: SourceSpec,
  options: Options,
  parentSets: Map<string, Set<string>>,
  rejects: Map<string, number>,
  rejectReasons: Map<string, number>,
): Promise<number> {
  if (!spec.stubFrom || !spec.stubTransform) return 0;
  const target = spec.targets[0];
  const ids = new Set<string>();
  let batch: Record<string, unknown>[] = [];
  const flush = async () => {
    if (batch.length === 0) return;
    if (!options.dryRun) {
      await tx(async (transaction) => insertBatch(transaction, target, batch));
    }
    batch = [];
  };
  for (const stub of spec.stubFrom) {
    for await (const row of readRows(stub.file, options.limit, rejects, rejectReasons)) {
      if (rootName(row) !== stub.root) continue;
      const id = parentId(row);
      if (ids.has(id)) continue;
      ids.add(id);
      batch.push(spec.stubTransform(row));
      if (batch.length >= BATCH_SIZE) await flush();
    }
  }
  await flush();
  parentSets.set(spec.name, ids);
  return ids.size;
}

async function countTable(table: PgTable): Promise<number> {
  const tableName = getTableName(table);
  const result = await db.execute<{ count: number }>(
    sql`select count(*)::int as count
        from gcc_import.${sql.identifier(tableName)}`,
  );
  const row = first(result.rows);
  return row?.count ?? 0;
}

async function processSource(
  spec: SourceSpec,
  options: Options,
  manifestBySource: Map<string, ManifestFile>,
  parentSets: Map<string, Set<string>>,
  rejects: Map<string, number>,
  rejectReasons: Map<string, number>,
): Promise<SourceReport> {
  const manifest = manifestBySource.get(spec.name)?.documents ?? 0;
  const targetBatches = new Map<TargetSpec, Record<string, unknown>[]>();
  const sourceIds = new Set<string>();
  let stubCount = 0;

  const flushTarget = async (target: TargetSpec) => {
    const batch = targetBatches.get(target) ?? [];
    if (batch.length === 0) return;
    if (!options.dryRun) {
      await tx(async (transaction) => insertBatch(transaction, target, batch));
    }
    targetBatches.set(target, []);
  };

  const processRow = async (row: ExportRow): Promise<boolean> => {
    let valid = true;
    for (const target of spec.targets) {
      if (target.when && !target.when(row)) continue;
      try {
        const value = target.transform(row);
        if (target.parent) {
          const id = target.parent.id(row);
          if (!await parentExists(target.parent, id, parentSets)) {
            await rejectRow(spec.file, row._path, "parent absent", rejects, rejectReasons);
            valid = false;
            continue;
          }
        }
        if (!options.dryRun) {
          const batch = targetBatches.get(target) ?? [];
          batch.push(value);
          targetBatches.set(target, batch);
          if (batch.length >= BATCH_SIZE) await flushTarget(target);
        }
      } catch (error) {
        if (error instanceof RejectError) {
          await rejectRow(spec.file, row._path, error.message, rejects, rejectReasons);
          valid = false;
          continue;
        }
        throw error;
      }
    }
    return valid;
  };

  for await (const row of readRows(spec.file, options.limit, rejects, rejectReasons)) {
    if (await processRow(row)) sourceIds.add(row._id);
  }
  for (const target of spec.targets) await flushTarget(target);

  if (spec.stubFrom) {
    stubCount = await collectStubs(spec, options, parentSets, rejects, rejectReasons);
  } else if (spec.kind === "collection") {
    parentSets.set(spec.name, sourceIds);
  }

  const tables = [...new Set(spec.targets.map((target) => target.table))];
  const dbLines = options.dryRun
    ? 0
    : (await Promise.all(tables.map(countTable))).reduce((sum, count) => sum + count, 0);
  const expected = spec.stubFrom
    ? stubCount
    : options.limit === null
      ? manifest
      : Math.min(manifest, options.limit);

  return {
    source: spec.name,
    file: spec.file,
    manifest,
    dbLines,
    rejects: rejects.get(spec.file) ?? 0,
    expected,
  };
}

function verifyReports(reports: SourceReport[]): boolean {
  let ok = true;
  for (const report of reports) {
    if (report.dbLines + report.rejects !== report.expected) ok = false;
  }
  return ok;
}

function targetDescription(): string {
  const url = new URL(process.env.DATABASE_URL ?? "");
  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
  return `${url.hostname}${url.port ? `:${url.port}` : ""}/${database}`;
}

async function confirmWrite(): Promise<void> {
  const prompt = createPrompt({ input: stdin, output: stdout });
  const answer = await prompt.question("Écrire dans la base cible ? (y/N) ");
  prompt.close();
  if (answer.trim().toLowerCase() !== "y") throw new Error("Import annulé");
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const manifest = await parseManifest();
  const manifestBySource = new Map(manifest.map((file) => [file.source, file]));
  const selectedSpecs = sourceSpecs.filter((spec) => selected(spec.name, options));
  const rejects = new Map<string, number>();
  const rejectReasons = new Map<string, number>();
  await writeFile(REJECTS_PATH, "", "utf8");

  if (!options.dryRun) {
    console.log(`Cible : ${targetDescription()}`);
    await confirmWrite();
  } else {
    console.log("DRY_RUN : aucune écriture");
  }

  const parentSets = new Map<string, Set<string>>();
  const reports: SourceReport[] = [];
  for (const spec of selectedSpecs) {
    console.log(`Lecture ${spec.file}`);
    reports.push(
      await processSource(spec, options, manifestBySource, parentSets, rejects, rejectReasons),
    );
  }

  const anomaly = [...rejectReasons.keys()].some((reason) => reason !== "parent absent");
  const ok = (options.dryRun || verifyReports(reports)) && !anomaly;
  console.table(reports.map((report) => ({
    fichier: report.file,
    manifest: report.manifest,
    "lignes en base": report.dbLines,
    rejets: report.rejects,
    attendu: report.expected,
  })));
  console.table([...rejectReasons].map(([reason, count]) => ({ raison: reason, count })));
  if (!ok) {
    process.exitCode = 1;
    console.error("Écart non expliqué dans la vérification finale");
  }
}

main()
  .catch((error: unknown) => {
    const code = isRecord(error) && typeof error.code === "string" ? ` (${error.code})` : "";
    console.error(`Import échoué${code}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$client.end();
  });

import { BACK_OFFICE } from "@/lib/backOffice";
import { repairCopyIds } from "@/lib/setlist/sectionOrigins";
import { and, eq, isNull, or, sql, type SQL } from "drizzle-orm";
import { setlists, type NouvelleSetlist, type SetlistRow } from "@/db/schema";
import { db, first } from "../db";
import { bad, conflict, isRecord, notFound, strArray, text } from "../http";
import type { Me } from "../access";

/** Sans l'interrupteur du back-office, une setlist de fête n'existe pas (CF24). */
export const SANS_FETES: SQL | undefined = BACK_OFFICE ? undefined : isNull(setlists.fete);
export const NON_PRIVEE = or(isNull(setlists.isPrivate), eq(setlists.isPrivate, false));
export const NON_BROUILLON = or(isNull(setlists.isDraft), eq(setlists.isDraft, false));
export const NON_CORBEILLE = isNull(setlists.supprimeeLe);
export const PUBLIQUES = and(NON_PRIVEE, NON_BROUILLON, SANS_FETES);

/** Une setlist privée n'est lue que par son propriétaire, son équipe, un admin. */
export const visible = (me: Me): SQL | undefined =>
  me.admin
    ? undefined
    : or(NON_PRIVEE, eq(setlists.ownerId, me.uid), sql`${setlists.editeurs}::jsonb @> ${JSON.stringify([me.uid])}::jsonb`);

type LooseItem = { type?: string; contentOverride?: string; sectionOrigins?: Record<string, string> };

/** Forme `FSSetlist` attendue par le client (copies d'Adapter réparées à la lecture, comme avant). */
export function toSetlist(r: SetlistRow) {
  const items = (r.items ?? []).map((raw) => {
    const item = raw as unknown as LooseItem;
    return item?.contentOverride && item.sectionOrigins
      ? { ...item, contentOverride: repairCopyIds(item.contentOverride, item.sectionOrigins) }
      : item;
  });
  return {
    id: r.id, title: r.title ?? "", leader: r.leader ?? "", category: r.category ?? "", date: r.date ?? "",
    language: r.language ?? "fr", notes: r.notes ?? "", items, isDraft: r.isDraft ?? false,
    isPrivate: r.isPrivate ?? false, ownerId: r.ownerId,
    editeurs: r.editeurs ?? [], createdAt: r.createdAt,
    ...(r.moment ? { moment: r.moment } : {}),
    ...(r.updatedAt ? { updatedAt: r.updatedAt } : {}),
    ...(r.presentationUrl ? { presentationUrl: r.presentationUrl } : {}),
    ...(r.rolesPartage ? { rolesPartage: r.rolesPartage } : {}),
    ...(r.fete ? { fete: r.fete } : {}),
    ...(r.supprimeeLe ? { supprimeeLe: r.supprimeeLe } : {}),
    ...(r.supprimeePar ? { supprimeePar: r.supprimeePar } : {}),
  };
}

/** Sélection filtrée ; `order` et `limit` optionnels. */
export function listSetlists(conds: (SQL | undefined)[], order: SQL[] = [], limit?: number) {
  let query = db.select().from(setlists).where(and(...conds)).$dynamic();
  if (order.length) query = query.orderBy(...order);
  if (limit) query = query.limit(limit);
  return query;
}

/** La setlist si elle existe (corbeille comprise), sans contrôle de droit. */
export const getSetlistRow = async (id: string): Promise<SetlistRow | null> =>
  first(await db.select().from(setlists).where(eq(setlists.id, id)));

/** La setlist lisible par `me`, ni à la corbeille ni de fête interdite ; sinon 404 (on ne dit pas qu'elle existe). */
export async function readableSetlist(id: string, me: Me): Promise<SetlistRow> {
  const r = first(await listSetlists([eq(setlists.id, id), visible(me), SANS_FETES, NON_CORBEILLE]));
  if (!r) throw notFound("Setlist introuvable");
  return r;
}

// ─── Écriture ───────────────────────────────────────────────────────────────

/** Champs que le navigateur peut écrire. `presentationUrl` et `fete` ne s'écrivent que par le serveur ;
 *  `ownerId`, la corbeille et les dates sont posés par les routes elles-mêmes. */
export const CLIENT_FIELDS = new Set([
  "title", "leader", "category", "date", "language", "notes", "moment", "items", "isDraft", "isPrivate", "editeurs",
  "rolesPartage",
]);
/** Champs dont la modification est réservée au propriétaire ou à un admin (partage, publication). */
export const OWNER_FIELDS = new Set(["editeurs", "rolesPartage", "isPrivate"]);
/** Pour les routes serveur (présentation PPT, setlists de fête) : écrit aussi `presentationUrl` et `fete`. */
export const SERVER_FIELDS = new Set([...CLIENT_FIELDS, "presentationUrl", "fete"]);

const bool = (v: unknown, k: string) => {
  if (typeof v !== "boolean") throw bad(`${k} : booléen attendu`);
  return v;
};

/** Valide les champs reçus et les range dans la forme de la table. */
export function parseSetlist(data: Record<string, unknown>, allowed: Set<string>): Partial<NouvelleSetlist> {
  const out: Partial<NouvelleSetlist> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    if (!allowed.has(k)) throw bad(`Champ non modifiable : ${k}`);
    switch (k) {
      case "title": case "leader": case "category": case "date": out[k] = text(v, k, 2_000); break;
      case "notes": out.notes = text(v, k, 50_000); break;
      case "language":
        if (v !== "fr" && v !== "zh" && v !== "mixed") throw bad("language : fr, zh ou mixed");
        out.language = v; break;
      case "moment":
        if (v !== null && v !== "matin" && v !== "soir") throw bad("moment : matin ou soir");
        out.moment = v; break;
      case "isDraft": case "isPrivate": out[k] = bool(v, k); break;
      case "editeurs": out.editeurs = strArray(v, k, 200); break;
      case "rolesPartage":
        if (!isRecord(v) || Object.keys(v).length > 200
          || Object.values(v).some((role) => role !== "musicien" && role !== "chanteur")) {
          throw bad("rolesPartage : rôles musicien ou chanteur attendus");
        }
        out.rolesPartage = v as Record<string, "musicien" | "chanteur">;
        break;
      case "items":
        if (!Array.isArray(v)) throw bad("items : liste attendue");
        out.items = v as NouvelleSetlist["items"]; break;
      case "fete":
        if (v !== null && !isRecord(v)) throw bad("fete : objet attendu");
        out.fete = v as NouvelleSetlist["fete"]; break;
      case "presentationUrl": out.presentationUrl = v === null ? null : text(v, k, 2_000); break;
      default: throw bad(`Champ inconnu : ${k}`);
    }
  }
  return out;
}

export async function insertSetlist(data: Record<string, unknown>, allowed: Set<string>, id: string, ownerId: string | null) {
  await db.insert(setlists).values({ id, ownerId, createdAt: new Date(), ...parseSetlist(data, allowed) });
}

export async function updateSetlistRow(id: string, data: Record<string, unknown>, allowed: Set<string>) {
  await db.update(setlists).set({ ...parseSetlist(data, allowed), updatedAt: new Date() }).where(eq(setlists.id, id));
}

export type FeteSetlistInput = {
  id: string;
  title: string;
  leader: string;
  category: string;
  date: string;
  editeurs: string[];
  fete: NonNullable<SetlistRow["fete"]>;
};

/** Création ou mise à jour par la route de saisie de fête, sans toucher updatedAt. */
export async function enregistrerSetlistFete(data: FeteSetlistInput): Promise<void> {
  await db.transaction(async (tx) => {
    let row = first(await tx.select().from(setlists).where(eq(setlists.id, data.id)).for("update"));
    if (!row) {
      await tx.insert(setlists).values({
        id: data.id,
        title: data.title,
        leader: data.leader,
        category: data.category,
        date: data.date,
        language: "fr",
        notes: "",
        items: [],
        isDraft: false,
        isPrivate: false,
        ownerId: null,
        createdAt: new Date(),
        editeurs: data.editeurs,
        fete: data.fete,
      }).onConflictDoNothing();
      row = first(await tx.select().from(setlists).where(eq(setlists.id, data.id)).for("update"));
    }
    if (!row || row.ownerId != null || row.fete?.programme !== data.fete.programme) {
      throw conflict("Cette setlist existe déjà : demande à un admin");
    }
    await tx.update(setlists).set({
      editeurs: data.editeurs,
      title: data.title,
      date: data.date,
      fete: data.fete,
    }).where(eq(setlists.id, data.id));
  });
}

import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { absences, type AbsenceRow } from "@/db/schema";
import type { Absence } from "@/types/absence";
import { db } from "../db";
import { notFound } from "../http";

function toAbsence(row: AbsenceRow): Absence {
  return {
    id: row.id,
    uid: row.uid,
    du: row.du,
    au: row.au,
    ...(row.motif ? { motif: row.motif } : {}),
  };
}

export async function listAbsences(uid: string): Promise<Absence[]> {
  const rows = await db.select().from(absences)
    .where(eq(absences.uid, uid))
    .orderBy(asc(absences.du), asc(absences.id));
  return rows.map(toAbsence);
}

export async function listAllAbsences(): Promise<Absence[]> {
  const rows = await db.select().from(absences)
    .orderBy(asc(absences.du), asc(absences.uid), asc(absences.id));
  return rows.map(toAbsence);
}

export async function createAbsence(input: Omit<Absence, "id">): Promise<string> {
  const id = randomUUID();
  await db.insert(absences).values({
    id,
    uid: input.uid,
    du: input.du,
    au: input.au,
    motif: input.motif ?? null,
  });
  return id;
}

export async function deleteAbsence(uid: string, id: string): Promise<void> {
  const rows = await db.delete(absences)
    .where(and(eq(absences.uid, uid), eq(absences.id, id)))
    .returning({ id: absences.id });
  if (!rows.length) throw notFound("Absence introuvable");
}

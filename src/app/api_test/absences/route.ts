export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { api, body, bad, created, dateJour, forbidden, ident, optText } from "@/lib/server/http";
import { faitDesPlannings, requireMe } from "@/lib/server/access";
import { createAbsence, listAbsences, listAllAbsences } from "@/lib/server/repo/absences";

function validateDate(value: unknown, field: string): string {
  const date = dateJour(value, field);
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw bad(`${field} : date invalide`);
  }
  return date;
}

export const GET = api(async (req) => {
  const me = await requireMe(req);
  const uid = req.nextUrl.searchParams.get("uid");
  if (uid !== null) {
    const targetUid = ident(uid, "uid");
    if (targetUid !== me.uid && !faitDesPlannings(me)) throw forbidden();
    return listAbsences(targetUid);
  }
  if (!faitDesPlannings(me)) throw forbidden();
  return listAllAbsences();
});

export const POST = api(async (req) => {
  const me = await requireMe(req);
  const data = await body(req);
  if (Object.keys(data).some((key) => !["uid", "du", "au", "motif"].includes(key))) {
    throw bad("Champ inconnu dans l'absence");
  }
  const uid = ident(data.uid, "uid");
  if (uid !== me.uid && !faitDesPlannings(me)) throw forbidden();
  const du = validateDate(data.du, "du");
  const au = validateDate(data.au, "au");
  if (du > au) throw bad("La date de fin doit être égale ou postérieure à la date de début");
  const motif = optText(data.motif, "motif", 200)?.trim() || undefined;
  return created({ id: await createAbsence({ uid, du, au, ...(motif ? { motif } : {}) }) });
});

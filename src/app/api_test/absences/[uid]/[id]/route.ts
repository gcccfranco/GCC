export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { api, forbidden, ident } from "@/lib/server/http";
import { faitDesPlannings, requireMe } from "@/lib/server/access";
import { deleteAbsence } from "@/lib/server/repo/absences";

type Params = { uid: string; id: string };

export const DELETE = api<Params>(async (req, { uid, id }) => {
  const me = await requireMe(req);
  const targetUid = ident(uid, "uid");
  const absenceId = ident(id, "id");
  if (targetUid !== me.uid && !faitDesPlannings(me)) throw forbidden();
  await deleteAbsence(targetUid, absenceId);
  return { ok: true };
});

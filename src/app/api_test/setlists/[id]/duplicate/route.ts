export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { api, body, created, forbidden, optText } from "@/lib/server/http";
import { requireMe } from "@/lib/server/access";
import { newId } from "@/lib/server/ids";
import { CLIENT_FIELDS, insertSetlist, readableSetlist } from "@/lib/server/repo/setlists";

/** duplicateSetlist(source, uid, title) → { id } — copie privée appartenant à qui duplique ;
 *  il peut ensuite la republier via l'édition (isPrivate → false). */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const me = await requireMe(req);
  const src = await readableSetlist(id, me);
  if (src.fete) throw forbidden("Une setlist de fête ne peut pas être dupliquée");
  const title = optText((await body(req)).title, "title", 300) ?? `${src.title} (copie)`;
  const copy = newId();
  await insertSetlist(
    {
      title, leader: src.leader, category: src.category, date: src.date, language: src.language, notes: src.notes,
      items: src.items, isDraft: false, isPrivate: true, ...(src.moment ? { moment: src.moment } : {}),
    },
    CLIENT_FIELDS, copy, me.uid,
  );
  return created({ id: copy });
});

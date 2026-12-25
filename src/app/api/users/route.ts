export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { api } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { listUserRows, toProfile } from "@/lib/server/repo/users";

/** listProfiles() — tous les profils, triés par nom (page admin). */
export const GET = api(async (req) => {
  const me = await requireMe(req);
  requireAdmin(me);
  return (await listUserRows())
    .map(toProfile)
    .sort((a, b) => a.lastName.localeCompare(b.lastName, "fr") || a.firstName.localeCompare(b.firstName, "fr"));
});

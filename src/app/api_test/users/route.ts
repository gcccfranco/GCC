export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { api } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { listUsers, toProfile } from "@/lib/server/repo/users";

/** listProfiles() — tous les profils, triés par nom (page admin). */
export const GET = api(async (req) => {
  requireAdmin(await requireMe(req));
  return (await listUsers())
    .map(toProfile)
    .sort((a, b) => a.lastName.localeCompare(b.lastName, "fr") || a.firstName.localeCompare(b.firstName, "fr"));
});

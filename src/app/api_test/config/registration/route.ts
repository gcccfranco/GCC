export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { eq } from "drizzle-orm";
import { appConfig } from "@/db/schema";
import { api, bad, body } from "@/lib/server/http";
import { requireAdmin, requireMe } from "@/lib/server/access";
import { db, first } from "@/lib/server/db";

/** getRegistrationOpen() — lecture publique (la page d'inscription se consulte sans compte). */
export const GET = api(async () => {
  const r = first(await db.select().from(appConfig).where(eq(appConfig.id, "app")));
  return { registrationOpen: r?.registrationOpen ?? true }; // absent ou non renseigné → ouvertes
});

/** setRegistrationOpen(open) — admins. */
export const PUT = api(async (req) => {
  requireAdmin(await requireMe(req));
  const { registrationOpen } = await body<{ registrationOpen?: unknown }>(req);
  if (typeof registrationOpen !== "boolean") throw bad("registrationOpen : booléen attendu");
  await db.insert(appConfig).values({ id: "app", registrationOpen })
    .onConflictDoUpdate({ target: appConfig.id, set: { registrationOpen } });
  return { registrationOpen };
});

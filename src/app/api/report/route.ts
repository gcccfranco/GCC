import { NextResponse, type NextRequest } from "next/server";
import { reports } from "@/db/schema";
import { db } from "@/lib/server/db";
import { getUser } from "@/lib/server/repo/users";
import { newId } from "@/lib/server/ids";
import { ValidationError } from "@/lib/report";
import { verifyIdToken } from "@/lib/push/admin";
import { adminUids } from "@/lib/push/recipients";
import { sendPushToUids } from "@/lib/push/send";
import { BACK_OFFICE } from "@/lib/backOffice";
import { cheminDeLaPage, lireCorpsReport } from "@/lib/push/bornes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Rate limit en mémoire : 5 signalements / 10 min par IP. Par instance
// serverless (remis à zéro à froid) — suffisant pour stopper le spam naïf
// sans dépendance externe.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  if (hits.size > 1000) hits.clear();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (rateLimited(ip)) {
      return NextResponse.json({ error: "Trop de signalements, réessaie plus tard." }, { status: 429 });
    }

    // 1. Authentification : signalement réservé aux membres connectés.
    const authz = req.headers.get("authorization") ?? "";
    const token = authz.startsWith("Bearer ") ? authz.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });

    let uid: string;
    let email: string;
    try {
      const decoded = await verifyIdToken(token);
      uid = decoded.uid;
      email = (decoded.email ?? "").toLowerCase();
    } catch {
      return NextResponse.json({ error: "Token invalide" }, { status: 401 });
    }

    // 2. Validation du contenu (titre / description, limites partagées avec le form).
    const { report, kind, songSlug, songTitle } = lireCorpsReport(await req.json().catch(() => ({})));
    const pageUrl = cheminDeLaPage(req.headers.get("referer"), req.nextUrl.origin);

    // 3. Nom affiché de l'auteur (profil), email en repli.
    const u = await getUser(uid);
    const authorName = [u?.firstName, u?.lastName].filter(Boolean).join(" ").trim() || email || "Inconnu";

    // 4. Enregistrement du signalement (inbox /admin).
    const reportId = newId();
    await db.insert(reports).values({
      id: reportId,
      kind,
      title: report.title,
      description: report.description ?? "",
      songSlug,
      songTitle,
      pageUrl,
      status: "pending",
      authorId: uid,
      authorName,
      authorEmail: email,
      createdAt: new Date(),
    });

    // 5. Notification push aux admins (best-effort : le signalement est déjà
    //    enregistré, un échec d'envoi ne doit pas faire échouer la requête).
    try {
      const admins = await adminUids();
      await sendPushToUids(admins, {
        title: kind === "song" ? `Signalement chant — ${songTitle || report.title}` : "Signalement site",
        body: report.title,
        // Lot U6, B2 : les signalements sont dans Messages › Réception (en ligne : /admin).
        url: BACK_OFFICE ? "/back-office/messages" : "/admin",
        tag: `report-${reportId}`,
      });
    } catch (e) {
      console.warn("[report] échec de la notification aux admins:", e);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

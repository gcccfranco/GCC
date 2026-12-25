import { createRemoteJWKSet, jwtVerify } from "jose";
import type { NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/adminEmails";
import { HttpError } from "./http";

// Firebase Auth reste le fournisseur d'identité (config.ts n'utilisait que lui) : le navigateur envoie
// toujours `Authorization: Bearer <idToken>`, et le serveur le vérifie avec les clés publiques de Google
// (pas de compte de service nécessaire).

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "";
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export type Session = { uid: string; email: string; admin: boolean };

/** Session du jeton Firebase, ou `null` (absent, expiré, mal signé). */
export async function getSession(req: NextRequest): Promise<Session | null> {
  if (!PROJECT_ID) throw new HttpError(500, "FIREBASE_PROJECT_ID manquant");
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const { payload } = await jwtVerify(header.slice(7), JWKS, {
      issuer: `https://securetoken.google.com/${PROJECT_ID}`,
      audience: PROJECT_ID,
    });
    if (!payload.sub) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      admin: isAdminEmail(typeof payload.email === "string" ? payload.email : undefined),
    };
  } catch {
    return null;
  }
}

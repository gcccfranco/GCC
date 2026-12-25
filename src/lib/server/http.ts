import { NextResponse, type NextRequest } from "next/server";

export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly extra: Record<string, unknown> = {}) {
    super(message);
  }
}

export const bad = (m: string, extra?: Record<string, unknown>) => new HttpError(400, m, extra);
export const unauthorized = () => new HttpError(401, "Non connecté");
export const forbidden = (m = "Accès refusé") => new HttpError(403, m);
export const notFound = (m = "Introuvable") => new HttpError(404, m);
export const conflict = (m: string, extra?: Record<string, unknown>) => new HttpError(409, m, extra);

/** Équivalent de `ModifieEntreTemps` côté client : le document a changé depuis la version lue.
 *  `prenom` = qui l'a modifié entre-temps (vide si inconnu). Rien n'a été écrit. */
export const modifieEntreTemps = (prenom: string) =>
  new HttpError(409, "Modifié entre-temps", { code: "MODIFIE_ENTRE_TEMPS", prenom });

/** Enveloppe un handler : parse les params (Next 15+ : Promise), sérialise le résultat,
 *  traduit `HttpError` en réponse JSON `{ error, ...extra }`, journalise le reste en 500. */
export function api<P = Record<string, string>>(fn: (req: NextRequest, params: P) => Promise<unknown>) {
  return async (req: NextRequest, ctx: { params: Promise<P> }): Promise<Response> => {
    try {
      const out = await fn(req, await ctx.params);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
      console.error(`[api] ${req.method} ${req.nextUrl.pathname}`, e);
      return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
  };
}

export const created = (data: unknown) => NextResponse.json(data, { status: 201 });

// ─── Validation ──────────────────────────────────────────────────────────────

export async function body<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    const b: unknown = await req.json();
    if (b && typeof b === "object" && !Array.isArray(b)) return b as T;
  } catch {
    /* corps absent ou illisible */
  }
  throw bad("Corps JSON invalide");
}

export function text(v: unknown, field: string, max = 2000): string {
  if (typeof v !== "string") throw bad(`${field} : texte attendu`);
  if (v.length > max) throw bad(`${field} : trop long (${max} caractères max)`);
  return v;
}

export const optText = (v: unknown, field: string, max = 2000): string | undefined =>
  v == null ? undefined : text(v, field, max);

export function strArray(v: unknown, field: string, max = 500): string[] {
  if (!Array.isArray(v) || v.length > max || v.some((x) => typeof x !== "string" || x.length > 300)) {
    throw bad(`${field} : liste de textes attendue`);
  }
  return v as string[];
}

export function ident(v: unknown, field: string): string {
  const s = text(v, field, 200);
  if (!/^[\w.~:-]{1,200}$/.test(s)) throw bad(`${field} : identifiant invalide`);
  return s;
}

export function dateJour(v: unknown, field: string): string {
  const s = text(v, field, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw bad(`${field} : date AAAA-MM-JJ attendue`);
  return s;
}

export function intQuery(url: URL, name: string, def: number, max = 500): number {
  const n = Number(url.searchParams.get(name));
  return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), max) : def;
}

export function oneOf<const Values extends readonly string[]>(value: unknown, values: Values, field: string): Values[number] {
  const selected = typeof value === "string"
    ? values.find((candidate): candidate is Values[number] => candidate === value)
    : undefined;
  if (selected === undefined) throw bad(`${field} invalide`);
  return selected;
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

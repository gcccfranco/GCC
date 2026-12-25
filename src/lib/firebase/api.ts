import { authHeader } from "./setlists";

export async function fetchPostgresApi(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  for (const [name, value] of Object.entries(await authHeader())) headers.set(name, value);
  return fetch(path, { ...init, headers });
}

export async function checkPostgresApi(res: Response): Promise<void> {
  if (!res.ok) {
    const payload = await res.json().catch(() => null) as { error?: unknown } | null;
    throw new Error(
      typeof payload?.error === "string" ? payload.error : `Erreur API PostgreSQL (HTTP ${res.status})`,
    );
  }
}

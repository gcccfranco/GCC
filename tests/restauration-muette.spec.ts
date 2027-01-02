import { expect, test } from "@playwright/test";
import { bornerLaRestauration, reseauMuet } from "../src/lib/firebase/restauration";

// La relecture du compte au lancement : 2 s sur un réseau muet, 0,3 s si la page d'avant vient de s'y heurter
// (docs/spec-corrections-verification-finale.md, § 5). Sans page : `window` et l'heure sont simulés.
const COMPTE = "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=x";

test("réseau muet : 2 s, puis 0,3 s pendant 10 s sans se prolonger ; une réponse remet tout à zéro", async () => {
  const garde = new Map<string, string>();
  const g = globalThis as unknown as Record<string, unknown>;
  const avant = { window: g.window, sessionStorage: g.sessionStorage, now: Date.now };
  let heure = 1_000_000;
  let repond = false;
  Date.now = () => heure;
  g.sessionStorage = { getItem: (c: string) => garde.get(c) ?? null, setItem: (c: string, v: string) => garde.set(c, v), removeItem: (c: string) => garde.delete(c) };
  g.window = {
    fetch: (_: string, o: RequestInit) => repond ? Promise.resolve(new Response("{}")) : new Promise((_ok, non) => o.signal!.addEventListener("abort", () => non(new Error("abandon")))),
  };
  const lire = async () => {
    const t = performance.now();
    await (g.window as Window).fetch(COMPTE).catch(() => {});
    return performance.now() - t;
  };
  try {
    const rendre = bornerLaRestauration();
    expect(reseauMuet()).toBe(false);
    expect(await lire(), "la première fois").toBeGreaterThan(1_900);
    expect(garde.get("reseau-muet"), "gardé pour la page suivante").toBe(String(heure));
    expect(reseauMuet()).toBe(true);
    heure += 6_000;
    expect(await lire(), "la page d'après").toBeLessThan(1_000);
    heure += 5_000;
    expect(reseauMuet(), "10 s depuis la vraie coupure, pas depuis le délai court").toBe(false);
    expect(await lire()).toBeGreaterThan(1_900);
    repond = true;
    await lire();
    expect(reseauMuet(), "une réponse").toBe(false);
    expect(garde.size).toBe(0);
    rendre();
  } finally {
    Date.now = avant.now;
    g.window = avant.window;
    g.sessionStorage = avant.sessionStorage;
  }
});

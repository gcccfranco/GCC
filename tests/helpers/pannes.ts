import type { Page, Request } from "@playwright/test";

// Une base simulée qui refuse ou qui tarde (audit, lot 2) : une lecture refusée (429) n'est pas une liste vide.
// À poser après `signInAs` / `fakeFirestore` : la dernière route posée passe d'abord, le reste suit son cours.

/** La collection lue par une requête structurée, sinon null. */
export const collectionLue = (r: Request): string | null =>
  r.url().includes(":runQuery") ? (r.postDataJSON() as { structuredQuery: { from: { collectionId: string }[] } }).structuredQuery.from[0].collectionId : null;

/** Le chemin d'un document (« programmes/noel-2026 »). */
export const cheminDe = (r: Request): string => decodeURIComponent(new URL(r.url()).pathname.split("/documents/")[1] ?? "");

/** Refuse (429) les requêtes à Firestore que `vise` désigne, tant que `active`. */
export async function panne(page: Page, vise: (r: Request) => boolean, active = true): Promise<{ active: boolean; refus: number }> {
  const etat = { active, refus: 0 };
  await page.route(/firestore\.googleapis\.com/, (route) => {
    if (!etat.active || !vise(route.request())) return route.fallback();
    etat.refus++;
    return route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: { code: 429, message: "Quota exceeded", status: "RESOURCE_EXHAUSTED" } }) });
  });
  return etat;
}

/** Retient les requêtes visées jusqu'à `lacher()`. */
export async function retenir(page: Page, vise: (r: Request) => boolean): Promise<{ lacher: () => void; retenues: () => number }> {
  let lacher = () => {};
  let n = 0;
  const attente = new Promise<void>((r) => { lacher = r; });
  await page.route(/firestore\.googleapis\.com|\/api\//, async (route) => {
    if (vise(route.request())) { n++; await attente; }
    return route.fallback();
  });
  return { lacher, retenues: () => n };
}

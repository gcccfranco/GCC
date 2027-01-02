import type { Page, Route } from "@playwright/test";

/** Un réseau muet (wifi sans internet) : les requêtes vers l'extérieur partent et ne reçoivent jamais de réponse, ni
 *  refus ni erreur, celles de Firebase Auth comprises. À poser après `signInAs` : la dernière route posée gagne.
 *  `rendre()` : les requêtes suivantes passent ; celles d'avant restent muettes. `apresMs` : réseau lent, chaque réponse
 *  arrive après ce délai. */
export async function reseauMuet(page: Page, { apresMs }: { apresMs?: number } = {}) {
  const etat = { muet: true, auth: 0, ecritures: [] as string[] };
  await page.route(DEHORS, async (route: Route) => {
    const requete = route.request();
    if (!etat.muet) return route.fallback();
    if (/identitytoolkit|securetoken/.test(requete.url())) etat.auth++;
    // Les compteurs d'usage (`:commit`) ne sont pas des écritures de la personne.
    if (requete.method() !== "GET" && !/:runQuery|:commit|identitytoolkit|securetoken/.test(requete.url())) etat.ecritures.push(`${requete.method()} ${requete.url()}`);
    if (apresMs === undefined) return; // jamais de réponse
    await new Promise((r) => setTimeout(r, apresMs));
    await route.fallback().catch(() => {});
  });
  return { etat, rendre: () => { etat.muet = false; } };
}
const DEHORS = /googleapis\.com|docs\.google\.com|apis\.google\.com|firebaseapp\.com/;

/** Le jeton gardé sur l'appareil est périmé : au lancement, Firebase doit d'abord le renouveler. */
export const perimerLeJeton = (page: Page) => page.evaluate(() => new Promise<void>((fini, rate) => {
  const r = indexedDB.open("firebaseLocalStorageDb");
  r.onerror = () => rate(r.error);
  r.onsuccess = () => {
    const tx = r.result.transaction("firebaseLocalStorage", "readwrite");
    tx.objectStore("firebaseLocalStorage").openCursor().onsuccess = (e) => {
      const c = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
      if (!c) return;
      const v = c.value as { value?: { stsTokenManager?: { expirationTime: number } } };
      if (v.value?.stsTokenManager) { v.value.stsTokenManager.expirationTime = Date.now() - 3_600_000; c.update(v); }
      c.continue();
    };
    tx.oncomplete = () => { r.result.close(); fini(); };
  };
}));

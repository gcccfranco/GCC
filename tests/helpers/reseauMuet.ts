import type { Page, Route } from "@playwright/test";

/** Un réseau muet (wifi sans internet) : les requêtes vers l'extérieur partent et ne reçoivent jamais de réponse, ni
 *  refus ni erreur, celles de Firebase Auth comprises. À poser après `signInAs` : la dernière route posée gagne.
 *  `rendre()` : les requêtes suivantes passent ; celles d'avant restent muettes. `apresMs` : réseau lent, chaque réponse
 *  arrive après ce délai, celle du profil après `profilMs`. */
export async function reseauMuet(page: Page, { apresMs, profilMs = apresMs }: { apresMs?: number; profilMs?: number } = {}) {
  const etat = { muet: true, auth: 0, jeton: 0, ecritures: [] as string[] };
  await page.route(DEHORS, async (route: Route) => {
    const requete = route.request();
    if (!etat.muet) return route.fallback();
    if (/identitytoolkit|securetoken/.test(requete.url())) etat.auth++;
    if (/securetoken/.test(requete.url())) etat.jeton++;
    // Les compteurs d'usage (`:commit`) ne sont pas des écritures de la personne.
    if (requete.method() !== "GET" && !/:runQuery|:commit|identitytoolkit|securetoken/.test(requete.url())) etat.ecritures.push(`${requete.method()} ${requete.url()}`);
    if (apresMs === undefined) return; // jamais de réponse
    await new Promise((r) => setTimeout(r, /\/documents\/users\/[^/]+$/.test(new URL(requete.url()).pathname) ? profilMs : apresMs));
    await route.fallback().catch(() => {});
  });
  return { etat, rendre: () => { etat.muet = false; } };
}
const DEHORS = /googleapis\.com|docs\.google\.com|apis\.google\.com|firebaseapp\.com/;

/** Le jeton gardé sur l'appareil est périmé : au lancement, Firebase doit d'abord le renouveler. Rend le nombre de comptes. */
export const perimerLeJeton = (page: Page) => page.evaluate(() => new Promise<number>((fini, rate) => {
  let n = 0;
  const r = indexedDB.open("firebaseLocalStorageDb");
  r.onerror = () => rate(r.error);
  r.onsuccess = () => {
    const tx = r.result.transaction("firebaseLocalStorage", "readwrite");
    tx.objectStore("firebaseLocalStorage").openCursor().onsuccess = (e) => {
      const c = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
      if (!c) return;
      const v = c.value as { value?: { stsTokenManager?: { expirationTime: number } } };
      if (v.value?.stsTokenManager) { v.value.stsTokenManager.expirationTime = Date.now() - 3_600_000; c.update(v); n++; }
      c.continue();
    };
    tx.oncomplete = () => { r.result.close(); fini(n); };
  };
}));

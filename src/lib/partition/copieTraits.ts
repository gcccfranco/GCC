// Copie sur l'appareil des traits du Crayon (docs/spec-corrections-audit-lot-6.md, « Traits du Crayon sans réseau »).
//
// Une entrée { uid, valeur, lueLe } par lecture réussie, sous la clé `{uid}/{cle}` : `mienne/{slug}` (ma partition,
// `null` = je n'en ai pas), `partagees`, `choix`, `page/{setlist}/{pageKey}` (annotations d'avant le 13/11/2026).
// Elle ne sert que si la base ne répond pas, et cède toujours à la file d'attente (`fileEnAttente.ts`). Base à part de
// `copieHorsLigne.ts`, dont le balayage efface ce qu'il ne sait pas lire. IndexedDB seulement : un chant très annoté
// pèse environ 150 Ko, une dizaine rempliraient `localStorage`, où est la file. Effacée avec les autres copies
// (`effacerToutesLesCopies`), au bout de 14 jours sinon.

const BASE = "gcc-copies-traits";
const STORE = "traits";
const GARDE_MS = 14 * 24 * 60 * 60 * 1000;

type Entree = { uid: string; valeur: unknown; lueLe: number };

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const demande = indexedDB.open(BASE, 1);
    demande.onupgradeneeded = () => demande.result.createObjectStore(STORE);
    demande.onsuccess = () => resolve(demande.result);
    demande.onerror = () => reject(demande.error);
  });
}

/** Attend la fin de la transaction : c'est là, pas à la requête, qu'un appareil plein refuse l'écriture. */
async function idb<T>(mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await ouvrir();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = base.transaction(STORE, mode);
      const requete = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(requete.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    base.close();
  }
}

let nonGardes = false;
const abonnes = new Set<() => void>();
/** Des traits n'ont pas pu être gardés sur l'appareil depuis l'ouverture de la page. */
export const traitsNonGardes = () => nonGardes;
export function suivreTraitsNonGardes(f: () => void): () => void {
  abonnes.add(f);
  return () => { abonnes.delete(f); };
}

/** Garde ce qui vient d'être lu ou écrit. Faux si l'appareil a refusé ; `aDire` : la page le dit alors. Ne lève jamais. */
export async function garderTraits(uid: string, cle: string, valeur: unknown, aDire: boolean): Promise<boolean> {
  try {
    await idb("readwrite", (s) => s.put({ uid, valeur, lueLe: Date.now() } satisfies Entree, `${uid}/${cle}`));
    return true;
  } catch {
    if (aDire && !nonGardes) {
      nonGardes = true;
      abonnes.forEach((f) => f());
    }
    return false;
  }
}

/** La copie de ce compte, ou `null` : absente, trop vieille ou illisible. Ne lève jamais. */
export async function reprendreTraits<T>(uid: string, cle: string): Promise<{ valeur: T } | null> {
  try {
    const e = await idb<Entree | undefined>("readonly", (s) => s.get(`${uid}/${cle}`));
    return e && e.uid === uid && Date.now() - e.lueLe <= GARDE_MS ? { valeur: e.valeur as T } : null;
  } catch {
    return null;
  }
}

export async function effacerCopiesTraits(): Promise<void> {
  try { await idb("readwrite", (s) => s.clear()); } catch { /* rien */ }
}

/** Au démarrage : retire les copies de plus de 14 jours. */
export async function balayerCopiesTraits(): Promise<void> {
  try {
    const base = await ouvrir();
    await new Promise<void>((fin) => {
      const tx = base.transaction(STORE, "readwrite");
      tx.objectStore(STORE).openCursor().onsuccess = (ev) => {
        const curseur = (ev.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (!curseur) return;
        if (!(Date.now() - (curseur.value as Entree)?.lueLe <= GARDE_MS)) curseur.delete();
        curseur.continue();
      };
      tx.oncomplete = () => fin();
      tx.onerror = () => fin();
      tx.onabort = () => fin();
    });
    base.close();
  } catch { /* rien */ }
}

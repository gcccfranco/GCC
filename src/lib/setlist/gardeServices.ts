// Services gardés hors ligne d'office (lot Pupitre PU-3, docs/spec-entree-musiciens.md, décision 3).
//
// À l'ouverture de l'onglet Setlists, les setlists des services du compte des 14 prochains jours (question 5) sont
// copiées sur l'appareil (`ecrireCopie`) et leurs pages, chants et scans demandés au service worker, une fois par
// jour et par setlist (marque en localStorage), ou de nouveau si une adresse manque (cache purgé par une mise à jour).
// Le site marche sans stockage : toute erreur est avalée.

import type { FSSetlist } from "@/types/setList";
import { urlsJianpuAGarder, type JianpuManifest } from "@/lib/jianpu/images";
import { joursAvant } from "@/lib/planning/accueil";
import { garderTraitsDesChants } from "@/lib/firebase/partitions";
import { ecrireCopie, PREFIXE_GARDE } from "@/lib/setlist/copieHorsLigne";

/** Pages et données à garder pour une setlist : sa page, la liste, chaque chant (page et contenu) et les scans 简谱. */
export function urlsAGarder(setlist: FSSetlist, manifest: JianpuManifest): string[] {
  const slugs = new Set<string>();
  for (const it of setlist.items) {
    if (it.songSlug) slugs.add(it.songSlug);
    for (const fs of it.fusionSongs ?? []) slugs.add(fs.songSlug);
  }
  return [
    `/setlists/${encodeURIComponent(setlist.id)}/`,
    "/setlists/",
    ...[...slugs].flatMap((s) => [`/songs/${encodeURIComponent(s)}/`, `/api/song/${s}`]),
    ...(slugs.size ? urlsJianpuAGarder(manifest, slugs) : []),
  ];
}

/** Demande au service worker de garder ces adresses (sans service worker : rien à garder). */
export function demanderPrecache(urls: string[]): void {
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: "precache", urls });
  } catch { /* pas de service worker */ }
}

/** Comme `demanderPrecache`, et de nouveau quand un service worker prend la main (mise à jour, premier contrôle) : il n'a
 *  pas reçu le message. Rend de quoi arrêter. */
export function garderSurAppareil(urls: string[]): () => void {
  const envoyer = () => demanderPrecache(urls);
  envoyer();
  let sw: ServiceWorkerContainer | undefined;
  try { sw = navigator.serviceWorker; } catch { /* pas de service worker */ }
  sw?.addEventListener("controllerchange", envoyer);
  return () => sw?.removeEventListener("controllerchange", envoyer);
}

/** Sans nouvelle du service worker pendant ce temps (il en donne après chaque adresse), la garde compte comme ratée. */
const SILENCE_MS = 45_000;

/** Comme `demanderPrecache`, mais attend la fin : vrai si chaque adresse est sur l'appareil. Sans service worker :
 *  faux. Ne lève jamais. */
export function precacheAttendu(urls: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    const finir = (ok: boolean) => { clearTimeout(minuteur); resolve(ok); };
    const attendre = () => { clearTimeout(minuteur); minuteur = setTimeout(() => finir(false), SILENCE_MS); };
    try {
      const sw = navigator.serviceWorker?.controller;
      if (!sw) return finir(false);
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = ({ data }: MessageEvent<{ faits: number; echecs: number; total: number }>) => {
        if (data.faits + data.echecs < data.total) return attendre();
        port1.close();
        finir(data.echecs === 0);
      };
      attendre();
      sw.postMessage({ type: "precache", urls }, [port2]);
    } catch {
      finir(false);
    }
  });
}

/** Vrai si un service worker contrôle la page et que chaque adresse est dans un cache. Ne lève jamais. */
export async function precacheFait(urls: string[]): Promise<boolean> {
  try {
    if (!navigator.serviceWorker?.controller || typeof caches === "undefined") return false;
    for (const url of urls) if (!(await caches.match(url))) return false;
    return true;
  } catch {
    return false;
  }
}

/** Les chants d'une setlist, ceux d'un enchaînement compris. */
export const chantsDe = (s: FSSetlist): string[] =>
  s.items.flatMap((i) => (i.type === "fusion" ? (i.fusionSongs ?? []).map((f) => f.songSlug) : [i.songSlug])).filter(Boolean);

type Marque = Record<string, string>;

/** Garde les services des 14 prochains jours (setlists déjà filtrées par l'appelant) : copie + précache, une fois
 *  par jour et par setlist. Hors ligne, ne fait rien. */
export async function garderServices(o: {
  uid: string;
  setlists: FSSetlist[];
  manifest: JianpuManifest;
  /** AAAA-MM-JJ, heure locale. */
  aujourdhui: string;
}): Promise<void> {
  try {
    if (navigator.onLine === false) return;
    const cle = PREFIXE_GARDE + o.uid;
    let marque: Marque = {};
    try { marque = JSON.parse(localStorage.getItem(cle) ?? "{}") as Marque; } catch { /* marque illisible */ }
    // Les marques d'un autre jour sont retirées.
    const nouvelle: Marque = {};
    for (const [id, jour] of Object.entries(marque)) if (jour === o.aujourdhui) nouvelle[id] = jour;
    const chants: string[] = [];
    for (const s of o.setlists) {
      const ecart = joursAvant(s.date, o.aujourdhui);
      if (ecart < 0 || ecart > 14) continue;
      const urls = urlsAGarder(s, o.manifest);
      if (nouvelle[s.id] === o.aujourdhui && (await precacheFait(urls))) continue;
      await ecrireCopie(s, o.uid);
      chants.push(...chantsDe(s));
      demanderPrecache(urls);
      // Marquée seulement si la demande a pu partir entière : un service worker qui contrôle la page et le manifeste
      // 简谱 lu (sinon les scans manqueraient). Sinon, la prochaine ouverture de l'onglet retente.
      if (navigator.serviceWorker?.controller && Object.keys(o.manifest).length > 0) nouvelle[s.id] = o.aujourdhui;
    }
    try { localStorage.setItem(cle, JSON.stringify(nouvelle)); } catch { /* pas de stockage */ }
    if (chants.length) await garderTraitsDesChants(o.uid, chants);
  } catch { /* la garde est un confort */ }
}

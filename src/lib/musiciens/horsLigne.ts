import type { FSSetlist } from "@/types/setList";
import type { JianpuManifest } from "@/lib/jianpu/images";
import { garderTraitsDesChants } from "@/lib/firebase/partitions";
import { ecrireCopie } from "@/lib/setlist/copieHorsLigne";
import { chantsDe, precacheAttendu, urlsAGarder } from "@/lib/setlist/gardeServices";

/** Outils › Hors-ligne (T8) : copie sur l'appareil les setlists à venir (données et pages, chants, scans), comme la
 *  garde des services de l'onglet Setlists, plus la page de l'app Musiciens de chacune. Rend, une fois tout téléchargé,
 *  le nombre de setlists copiées et si rien ne manque ; sans service worker ou sans la liste des scans, il manque. */
export async function copierAVenir(uid: string, setlists: FSSetlist[], manifest: JianpuManifest): Promise<{ nombre: number; complet: boolean }> {
  for (const s of setlists) await ecrireCopie(s, uid);
  const traits = await garderTraitsDesChants(uid, setlists.flatMap(chantsDe));
  let complet = traits && Object.keys(manifest).length > 0;
  for (const s of setlists) {
    const urls = [...urlsAGarder(s, manifest), `/musiciens/setlists/${encodeURIComponent(s.id)}/`, "/musiciens/"];
    if (!(await precacheAttendu(urls))) complet = false;
  }
  return { nombre: setlists.length, complet };
}

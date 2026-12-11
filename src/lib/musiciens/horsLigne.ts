import type { FSSetlist } from "@/types/setList";
import type { JianpuManifest } from "@/lib/jianpu/images";
import { ecrireCopie } from "@/lib/setlist/copieHorsLigne";
import { demanderPrecache, urlsAGarder } from "@/lib/setlist/gardeServices";

/** Outils › Hors-ligne (T8) : copie sur l'appareil les setlists à venir (données et pages, chants, scans), comme la
 *  garde des services de l'onglet Setlists, plus la page de l'app Musiciens de chacune. Rend le nombre de setlists
 *  copiées ; sans service worker, seules les données sont gardées. */
export async function copierAVenir(uid: string, setlists: FSSetlist[], manifest: JianpuManifest): Promise<number> {
  for (const s of setlists) {
    await ecrireCopie(s, uid);
    demanderPrecache([...urlsAGarder(s, manifest), `/musiciens/setlists/${encodeURIComponent(s.id)}/`, "/musiciens/"]);
  }
  return setlists.length;
}

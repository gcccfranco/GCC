// L'éditeur quitté pendant un enregistrement : la page de la setlist attend sa fin avant de lire la base, sinon elle
// (et le mode louange, qui part d'elle) garderait l'état d'avant.

const enCours = new Map<string, Promise<unknown>>();

export function suivreEnregistrement(id: string, envoi: Promise<unknown>): void {
  enCours.set(id, envoi);
  const oublier = () => { if (enCours.get(id) === envoi) enCours.delete(id); };
  envoi.then(oublier, oublier);
}

/** Tenue quand l'enregistrement en cours de cette setlist est fini, réussi ou non ; tout de suite s'il n'y en a pas. */
export async function finDEnregistrement(id: string): Promise<void> {
  await enCours.get(id)?.catch(() => {});
}

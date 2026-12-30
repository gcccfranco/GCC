// Publication d'un trimestre de planning, côté serveur (la base Admin se passe en paramètre, pour les tests).

import { TRI_ORDER } from "@/lib/planning/releases";

/** Ajoute (ou retire) `tri` aux trimestres publiés de ce planning. Lecture et écriture dans une transaction : deux
 *  publications au même moment gardent chacune leur trimestre. Rend la liste publiée après l'écriture. */
export async function publierTrimestre(
  db: FirebaseFirestore.Firestore,
  { planning, annee, tri, uid, publier }: { planning: string; annee: number; tri: string; uid: string; publier: boolean },
): Promise<string[]> {
  const ref = db.collection("planningReleases").doc(`${planning}_${annee}`);
  return db.runTransaction(async (tx) => {
    const lus = ((await tx.get(ref)).data()?.published as string[] | undefined) ?? [];
    const avant = lus.filter((t) => (TRI_ORDER as readonly string[]).includes(t));
    const apres = publier ? [...new Set([...avant, tri])].sort() : avant.filter((t) => t !== tri);
    if (apres.length !== avant.length) {
      tx.set(ref, { published: apres, updatedAt: new Date(), updatedBy: uid }, { merge: true });
    }
    return apres;
  });
}

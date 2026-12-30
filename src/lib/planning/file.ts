// Une file par planning : ses écritures partent l'une après l'autre, dans l'ordre des gestes. Au niveau du module : une
// grille quittée puis rouverte pendant l'envoi reprend la même file.
const files = new Map<string, Promise<unknown>>()

export function enFile<T>(cle: string, tache: () => Promise<T>): Promise<T> {
  const resultat = (files.get(cle) ?? Promise.resolve()).then(tache)
  files.set(cle, resultat.catch(() => {}))
  return resultat
}

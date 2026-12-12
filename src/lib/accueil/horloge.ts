// Lot AY (docs/spec-navigation-2.md, § 5.1) : l'heure de l'Accueil passe par une seule fonction, que les tests
// simulent (`page.clock`). Heure de l'appareil.

export function maintenant(): Date {
  return new Date()
}

const p = (n: number) => String(n).padStart(2, "0")

/** Date ISO (AAAA-MM-JJ) en heure locale. */
export function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** « 10:30 » en heure locale. */
export function heureLocale(d: Date): string {
  return `${p(d.getHours())}:${p(d.getMinutes())}`
}

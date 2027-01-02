/** Attendre les polices avant de mesurer du texte, sans jamais attendre sans fin.
 *
 *  Dans Safari, `document.fonts.ready` ne se termine pas tant que la page charge encore, même si toutes les polices sont
 *  là : sur un réseau muet, une requête sans réponse la retenait, et le mode louange restait sur « Mise en page… »
 *  (docs/spec-corrections-verification-finale.md, § 5). Chromium n'attend que les polices. */

/** Au-delà, on regarde soi-même si une police est encore en route. */
const GRACE_MS = 250;
/** Une police qui n'arrive pas : on mesure sans elle, et la mise en page se refait si elle arrive. */
const MAX_MS = 3_000;
const PAS_MS = 100;

const pause = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

/** Polices suivies : vrai tant que le fichier n'est ni arrivé ni refusé. */
const suivies = new WeakMap<FontFace, boolean>();
/** Polices qu'on n'attend plus. */
const laissees = new WeakSet<FontFace>();
/** `ready` a déjà traîné dans cette page : inutile de lui redonner GRACE_MS à chaque chant. */
let lente = false;
/** À prévenir quand une police laissée arrive ; vrai : tout de suite, même si la mise en page est retenue. */
const abonnes = new Map<() => void, boolean>();
let image = 0;
let retenues = 0;
let arriveePendant = false;

function prevenir() {
  cancelAnimationFrame(image);
  // À l'image suivante : plusieurs graisses arrivent souvent ensemble.
  image = requestAnimationFrame(() => {
    if (retenues) arriveePendant = true;
    for (const [f, toutDeSuite] of [...abonnes]) if (toutDeSuite || !retenues) f();
  });
}

/** Les polices en route. `loaded` et non `status` : pour une police en `swap`, Safari annonce « error » pendant qu'elle
 *  charge encore (vu dans le simulateur). */
async function enRoute(): Promise<FontFace[]> {
  void document.body.offsetHeight; // une police ne se demande qu'à la mise en page
  const demandees = [...document.fonts].filter((p) => p.status === "loading" || p.status === "error");
  for (const p of demandees) {
    if (suivies.has(p)) continue;
    suivies.set(p, true);
    p.loaded.then(() => {
      suivies.set(p, false);
      if (laissees.has(p)) prevenir();
    }, () => suivies.set(p, false));
  }
  await pause(0); // une police refusée le dit ici
  return demandees.filter((p) => suivies.get(p) && !laissees.has(p));
}

/** Les polices sont là, ou on ne les attend plus. */
export async function policesPretes(): Promise<void> {
  const polices = document.fonts;
  if (!polices) return;
  let pretes = false;
  const fin = performance.now() + MAX_MS;
  const ready = polices.ready.then(() => { pretes = true; });
  await Promise.race([ready, pause(lente ? 0 : GRACE_MS)]);
  if (!pretes) lente = true;
  while (!pretes) {
    const attendues = await enRoute();
    if (!attendues.length) return;
    if (performance.now() >= fin) {
      attendues.forEach((p) => laissees.add(p));
      return;
    }
    await Promise.race([ready, pause(PAS_MS)]);
  }
}

/** Seulement quand une police qu'on n'attendait plus arrive. `toutDeSuite` : même pendant `retenirLaMiseEnPage`. */
export function policeEnRetard(f: () => void, toutDeSuite = false): () => void {
  const g = () => f();
  abonnes.set(g, toutDeSuite);
  return () => { abonnes.delete(g); };
}

const attente = new Set<() => void>();
let enAttente = false;

/** Quand les polices sont prêtes, puis à chaque police en retard. Un seul abonnement pour toutes les lignes (R6) : celles
 *  montées pendant l'attente reçoivent le même signal. `document.fonts.ready`, appelé au montage de chaque ligne, forçait
 *  un recalcul des styles par ligne. */
export function apresPolices(f: () => void, toutDeSuite = false): () => void {
  const g = () => f();
  attente.add(g);
  if (!enAttente) {
    enAttente = true;
    void policesPretes().then(() => {
      enAttente = false;
      const tous = [...attente];
      attente.clear();
      tous.forEach((h) => h());
    });
  }
  const off = policeEnRetard(f, toutDeSuite);
  return () => { attente.delete(g); off(); };
}

/** Crayon ouvert : une police en retard ne refait pas les pages sous le trait ; elles se refont à la fermeture. */
export function retenirLaMiseEnPage(): () => void {
  retenues++;
  return () => {
    if (--retenues || !arriveePendant) return;
    arriveePendant = false;
    prevenir();
  };
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { copieApres, enregistrerChoix, lireChoix, lireMesPartitions, lirePartition, lirePartitionsPartageesAvecMoi, type PartitionDeChant } from "@/lib/firebase/partitions";
import { enregistrerOuMettreEnFile, etatEnregistrement, partitionEnFile, rejouerFile } from "@/lib/partition/fileEnAttente";
import type { ChoixPartitions } from "@/types/partition";

/** Ma partition de ce chant. Une version encore dans la file prime sur celle de la base (elle est plus récente) : regardée
 *  avant la lecture, car un rejeu peut la retirer de la file pendant que l'ancienne arrive, et après. Base qui ne
 *  répond pas : la copie de l'appareil (`deCopie`), s'il y en a une. Jamais d'erreur. */
async function lireLaMienne(uid: string, slug: string): Promise<{ ok: boolean; p: PartitionDeChant | null; deCopie?: boolean }> {
  const avant = partitionEnFile(uid, slug);
  const lue = await lirePartition(uid, slug).then((p) => ({ ok: true, p }), async (e: unknown) => {
    const copie = await copieApres(e, uid, "mienne", slug);
    return copie ? { ok: true, p: copie.valeur, deCopie: true } : { ok: false, p: null };
  });
  const enFile = partitionEnFile(uid, slug) ?? avant;
  return enFile ? { ok: true, p: enFile } : lue;
}

type Autres = { partagees: PartitionDeChant[]; choix: ChoixPartitions | null; aRelire: boolean };
/** Les partitions partagées avec moi et mon choix. `aRelire` : la base n'a pas répondu, au moins l'un vient de la copie
 *  (ou manque). */
async function lireLesAutres(uid: string): Promise<Autres> {
  let aRelire = false;
  const [partagees, choix] = await Promise.all([
    lirePartitionsPartageesAvecMoi(uid).catch(async (e: unknown) => { aRelire = true; return (await copieApres(e, uid, "partagees"))?.valeur ?? []; }),
    lireChoix(uid).catch(async (e: unknown) => { aRelire = true; return (await copieApres(e, uid, "choix"))?.valeur ?? null; }),
  ]);
  return { partagees, choix, aRelire };
}

/** Mes partitions des chants `slugs`, celles qu'on m'a partagées, et mon choix « Je lis » (docs/spec-ma-partition.md).
 *  Hors ligne, ce que l'appareil a gardé ; sans copie, le chant d'origine : rien ne se perd, rien ne s'affiche de plus. */
export function useMesPartitions(uid: string | undefined, slugs: string[]) {
  const cle = slugs.join("\n");
  const [mes, setMes] = useState<Record<string, PartitionDeChant>>({});
  const [partagees, setPartagees] = useState<PartitionDeChant[]>([]);
  const [choix, setChoix] = useState<ChoixPartitions>({ choices: {}, partageTout: [] });
  const [enAttente, setEnAttente] = useState(false);
  // BC-8, point 2 : versions montrées tout de suite (« Essayer dans Ma version »), par-dessus `mes`, le temps de leur écriture.
  const [montrees, setMontrees] = useState<Record<string, PartitionDeChant>>({});
  // Chants dont la lecture de ma partition a abouti (absente = lue, 404). Une lecture en échec n'y est pas : « pas lue » ≠ « pas de partition ».
  const [charges, setCharges] = useState<Record<string, boolean>>({});
  // Chants dont la lecture a échoué (≠ en cours) ou vient de la copie : relus seuls, après 5, 15 puis 45 s et à chaque retour du réseau.
  const [echecs, setEchecs] = useState<string[]>([]);
  const essais = useRef(0);
  // Ce qui est montré depuis la copie de l'appareil : seul remplacé par la base quand elle répond enfin (une retouche
  // faite entre-temps reste).
  const copies = useRef<Record<string, PartitionDeChant>>({});
  const [autresARelire, setAutresARelire] = useState<Autres | null>(null);
  // Miroir de `mes` tenu à jour à chaque écriture, sans attendre le rendu (cases cochées vite, « toutes mes partitions »).
  const mesRef = useRef<Record<string, PartitionDeChant>>({});
  const fileChoix = useRef<Promise<unknown>>(Promise.resolve());

  // Retour du réseau : auth.ts rejoue la file ; ici « En attente » se relit à la fin d'un rejeu (la file passe en série, celui-ci suit).
  // Retour dans l'app aussi, s'il reste un trait à envoyer : l'appareil ne signale pas toujours le retour du réseau.
  useEffect(() => {
    if (!uid) return;
    const relire = () => { void rejouerFile(uid).then(() => setEnAttente(etatEnregistrement(uid).enAttente > 0)); };
    const revient = () => { if (document.visibilityState === "visible" && etatEnregistrement(uid).enAttente) relire(); };
    window.addEventListener("online", relire);
    document.addEventListener("visibilitychange", revient);
    return () => { window.removeEventListener("online", relire); document.removeEventListener("visibilitychange", revient); };
  }, [uid]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- autre compte : tout se vide, puis le chargement démarre ici
    setCharges({});
    setEchecs([]);
    setAutresARelire(null);
    copies.current = {};
    setMontrees({});
    essais.current = 0;
    if (!uid) {
      mesRef.current = {};
      setMes({});
      setPartagees([]);
      setChoix({ choices: {}, partageTout: [] });
      return;
    }
    let vivant = true;
    // Autre compte sur le même appareil : rien du précédent ne reste affiché pendant les lectures.
    mesRef.current = {};
    setMes({});
    setPartagees([]);
    setChoix({ choices: {}, partageTout: [] });
    Promise.all([
      Promise.all(slugs.map((s) => lireLaMienne(uid, s))),
      lireLesAutres(uid),
    ]).then(([lues, autres]) => {
      if (!vivant) return;
      mesRef.current = Object.fromEntries(lues.map((l) => l.p).filter((p): p is PartitionDeChant => !!p).map((p) => [p.slug, p]));
      copies.current = Object.fromEntries(lues.filter((l) => l.deCopie && l.p).map((l) => [l.p!.slug, l.p!]));
      setCharges(Object.fromEntries(slugs.map((s, i) => [s, lues[i].ok])));
      setEchecs(slugs.filter((_, i) => !lues[i].ok || lues[i].deCopie));
      setMes(mesRef.current);
      setPartagees(autres.partagees.filter((p) => slugs.includes(p.slug)));
      if (autres.choix) setChoix(autres.choix);
      if (autres.aRelire) setAutresARelire(autres);
      setEnAttente(etatEnregistrement(uid).enAttente > 0);
      // Le réseau a pu revenir sans évènement `online` : la file se rejoue aussi à l'ouverture d'un chant.
      if (etatEnregistrement(uid).enAttente) void rejouerFile(uid).then(() => { if (vivant) setEnAttente(etatEnregistrement(uid).enAttente > 0); });
    });
    return () => { vivant = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, cle]);

  // Relecture des échecs, bornée (trois minuteries, puis seulement au retour du réseau) : jamais de boucle serrée.
  useEffect(() => {
    if (!uid || (!echecs.length && !autresARelire)) return;
    let vivant = true;
    const relire = () => {
      if (autresARelire) void lireLesAutres(uid).then((autres) => {
        if (!vivant || autres.aRelire) return;
        setPartagees(autres.partagees.filter((p) => slugs.includes(p.slug)));
        // Un choix fait entre-temps sur cette page n'est pas remplacé.
        if (autres.choix) setChoix((c) => (!autresARelire.choix || c === autresARelire.choix ? autres.choix! : c));
        setAutresARelire(null);
      });
      void Promise.all(echecs.map((s) => lireLaMienne(uid, s).then((l) => ({ s, ...l }))))
        .then((lues) => {
          if (!vivant) return;
          const reussies = lues.filter((l) => l.ok && !l.deCopie);
          if (reussies.length) {
            // Une partition écrite entre-temps (plus récente) n'est pas remplacée par la lecture ; la copie, si.
            for (const l of reussies) {
              const ici = mesRef.current[l.s];
              if (ici && ici !== copies.current[l.s]) continue;
              const reste = { ...mesRef.current };
              if (l.p) reste[l.s] = l.p;
              else delete reste[l.s];
              mesRef.current = reste;
            }
            setMes(mesRef.current);
            setCharges((c) => ({ ...c, ...Object.fromEntries(reussies.map((l) => [l.s, true])) }));
          }
          setEchecs(lues.filter((l) => !l.ok || l.deCopie).map((l) => l.s));
        });
    };
    const delai = [5_000, 15_000, 45_000][essais.current];
    const minuterie = delai === undefined ? undefined : setTimeout(() => { essais.current += 1; relire(); }, delai);
    window.addEventListener("online", relire);
    return () => { vivant = false; clearTimeout(minuterie); window.removeEventListener("online", relire); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `slugs` suit `echecs`, remis à zéro avec eux
  }, [uid, echecs, autresARelire]);

  /** « Je lis » : retenu pour ce chant, sur mon compte. */
  const choisir = useCallback((slug: string, valeur: string) => {
    if (!uid) return;
    setChoix((c) => ({ ...c, choices: { ...c.choices, [slug]: valeur } }));
    // Relu juste avant d'écrire : le document entier est réécrit, et une lecture ratée au chargement (ou un autre
    // appareil) ne doit pas effacer les choix des autres chants ni `partageTout`. Lecture ratée : on n'écrit pas.
    // L'un après l'autre : deux choix rapprochés (deux chants, ou « Garder une copie » juste après un choix) s'écrivaient
    // sinon dans le désordre, le premier parti effaçant le dernier.
    fileChoix.current = fileChoix.current
      .then(() => lireChoix(uid))
      .then((lu) => {
        const base = lu ?? { choices: {}, partageTout: [] };
        return enregistrerChoix(uid, { ...base, choices: { ...base.choices, [slug]: valeur } });
      })
      .catch(() => { /* le choix reste affiché sur cette page ; il se reposera au prochain tap */ });
  }, [uid]);

  /** Réécrit ma partition de ce chant (file locale si le réseau manque). Une partition neuve reçoit `partageTout`.
   *  `toutDeSuite` : la page la montre sans attendre le retour de l'écriture, et revient à celle d'avant si elle est refusée. */
  const enregistrer = useCallback(async (p: PartitionDeChant, toutDeSuite = false) => {
    const neuve = !mesRef.current[p.slug];
    const ecrite = neuve ? { ...p, sharedWith: [...new Set([...p.sharedWith, ...choix.partageTout])] } : p;
    // Tenu à jour tout de suite : deux cases cochées vite repartent chacune de la partition déjà écrite.
    const avant = mesRef.current[p.slug];
    const posee = { ...ecrite, updatedAt: new Date() };
    mesRef.current = { ...mesRef.current, [p.slug]: posee };
    if (toutDeSuite) setMontrees((m) => ({ ...m, [p.slug]: posee }));
    // Au retour de l'écriture : acceptée, `mes` la porte ; refusée, la page revient à ce qu'elle montrait.
    const nePlusMontrer = () => {
      if (toutDeSuite) setMontrees((m) => (m[p.slug] === posee ? Object.fromEntries(Object.entries(m).filter(([s]) => s !== p.slug)) : m));
    };
    let rendu;
    try {
      rendu = await enregistrerOuMettreEnFile(ecrite, avant ?? null);
    } catch (e) {
      nePlusMontrer();
      // Écriture refusée (ni réseau ni 5xx : rien en file) : la version refusée ne reste pas en mémoire, sinon l'écriture
      // suivante (un trait, un partage) repartirait d'elle et l'emporterait (BC-8, point 6). Sauf si une écriture plus
      // récente l'a déjà remplacée.
      if (mesRef.current[p.slug] === posee) {
        const reste = { ...mesRef.current };
        if (avant) reste[p.slug] = avant;
        else delete reste[p.slug];
        mesRef.current = reste;
      }
      throw e;
    }
    // Ce qui est écrit porte aussi ce qu'un autre appareil avait fait. Une retouche partie depuis garde la main : elle le
    // rendra à son tour.
    if (mesRef.current[p.slug] === posee) mesRef.current = { ...mesRef.current, [p.slug]: rendu.p };
    setMes((m) => ({ ...m, [p.slug]: rendu.p }));
    nePlusMontrer();
    setEnAttente(etatEnregistrement(p.ownerUid).enAttente > 0);
    return rendu.etat;
  }, [choix.partageTout]);

  /** Partage (ou retire) ma partition de ce chant avec `autre`. */
  const partagerAvec = useCallback(async (slug: string, autre: string, oui: boolean) => {
    const p = mesRef.current[slug];
    if (!p) return;
    await enregistrer({ ...p, sharedWith: oui ? [...new Set([...p.sharedWith, autre])] : p.sharedWith.filter((u) => u !== autre) });
  }, [enregistrer]);

  const partagerTraits = useCallback(async (slug: string, oui: boolean) => {
    const p = mesRef.current[slug];
    if (p) await enregistrer({ ...p, sharedTraits: oui });
  }, [enregistrer]);

  /** « Toutes mes partitions » : `partageTout` (relu avant d'écrire, comme `choisir`) et `sharedWith` de chacune. */
  const partagerTout = useCallback(async (autre: string, oui: boolean) => {
    if (!uid) return;
    // Les partitions d'abord, `partageTout` ensuite : un échec en route laisse la case décochée, à retenter.
    for (const lue of await lireMesPartitions(uid)) {
      // La version de cette page prime : une retouche encore dans la file ne doit pas être écrasée par le serveur.
      const p = mesRef.current[lue.slug] ?? partitionEnFile(uid, lue.slug) ?? lue;
      // Écrit en direct : `enregistrer` ajouterait `partageTout` d'avant à une partition absente de `mes`.
      const ecrite = { ...p, sharedWith: oui ? [...new Set([...p.sharedWith, autre])] : p.sharedWith.filter((u) => u !== autre) };
      const connue = mesRef.current[p.slug];
      const rendu = await enregistrerOuMettreEnFile(ecrite, p);
      if (connue && mesRef.current[p.slug] === connue) mesRef.current = { ...mesRef.current, [p.slug]: rendu.p };
      setMes((m) => (m[p.slug] ? { ...m, [p.slug]: rendu.p } : m));
    }
    const lu = (await lireChoix(uid)) ?? { choices: {}, partageTout: [] };
    const partageTout = oui ? [...new Set([...lu.partageTout, autre])] : lu.partageTout.filter((u) => u !== autre);
    await enregistrerChoix(uid, { ...lu, partageTout });
    setChoix((c) => ({ ...c, partageTout }));
    setEnAttente(etatEnregistrement(uid).enAttente > 0);
  }, [uid]);

  /** « Garder une copie » : la partition partagée devient la mienne (les traits seulement s'ils étaient partagés). */
  const garderUneCopie = useCallback(async (partagee: PartitionDeChant, nom: string) => {
    if (!uid) return;
    await enregistrer({
      slug: partagee.slug,
      ownerUid: uid,
      ownerName: nom,
      base: partagee.base,
      content: partagee.content,
      structure: partagee.structure,
      sectionOrigins: partagee.sectionOrigins,
      jianpuChords: partagee.jianpuChords,
      key: partagee.key,
      traits: partagee.sharedTraits ? partagee.traits : [],
      sharedWith: choix.partageTout,
      sharedTraits: false,
    });
    choisir(partagee.slug, "mienne");
  }, [uid, enregistrer, choix.partageTout, choisir]);

  /** Ma partition de ce chant telle qu'elle est maintenant (écritures en cours comprises), sans attendre le rendu. */
  const lireLocale = useCallback((slug: string) => mesRef.current[slug], []);

  const vues = useMemo(() => (Object.keys(montrees).length ? { ...mes, ...montrees } : mes), [mes, montrees]);

  return { mes: vues, charges, echecs, lireLocale, partagees, choix: choix.choices, partageTout: choix.partageTout, choisir, enregistrer, enAttente, partagerAvec, partagerTraits, partagerTout, garderUneCopie };
}

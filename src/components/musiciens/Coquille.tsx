"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter, useSelectedLayoutSegments } from "next/navigation";
import { useTranslation } from "react-i18next";
import { SetlistDetailClient } from "@/app/setlists/[id]/SetlistDetailClient";
import { chargerIndexChants } from "@/hooks/useSongsIndex";
import { adresseDernier, ecrirePageDernier, ecrirePanneau, lireDernier, lirePageDernier, lirePanneau, rangJoue, type PanneauGauche } from "@/lib/musiciens/memoire";
import { garderSurAppareil } from "@/lib/setlist/gardeServices";
import { ContexteCoquille, ContexteCouche, SignalPret, type AAjouter, type AllerChant } from "./contexteCoquille";
import { LecteurChantSeul } from "./LecteurChantSeul";
import { PanneauChants } from "./PanneauChants";
import { itemJoue, PanneauSetlists } from "./PanneauSetlists";
import { FournisseurPhase, SORTIE_PANNEAU, usePhase } from "./Presence";

/** « Chargement… » qui n'apparaît que si l'attente dure (`attente-lente`). */
export function AttenteDiscrete() {
  const { t } = useTranslation();
  return <div className="flex min-h-full items-center justify-center"><p className="attente-lente text-sm text-muted-foreground">{t("common.loading")}</p></div>;
}

type Cible = { cle: string } & ({ type: "accueil" } | { type: "chant"; slug: string } | { type: "setlist"; id: string });

function lireCible(segments: string[], relecture: number): Cible | null {
  const [quoi, brut] = segments;
  if (quoi === undefined) return { type: "accueil", cle: "accueil" };
  if (brut === undefined || (quoi !== "chants" && quoi !== "setlists")) return null;
  const v = decodeURIComponent(brut);
  return quoi === "chants" ? { type: "chant", slug: v, cle: `chant:${v}` } : { type: "setlist", id: v, cle: `setlist:${v}:${relecture}` };
}

// `typeof window` : la page Connexion passe sans garde, donc par le rendu du serveur (« window is not defined » relevé le 18/12).
const lireEpingle = () => typeof window !== "undefined" && window.innerWidth >= 1000 && window.innerWidth > window.innerHeight;

/** Ce qui reste en place d'une adresse à l'autre dans `/musiciens` (docs/spec-app-musiciens.md, § 8, groupe 1) : le
 *  panneau Chants ou Setlists, et le chant affiché. Le chant demandé se prépare dans une seconde couche, cachée, et
 *  remplace l'ancien d'un coup quand sa première page est prête. Les pages `chants/[slug]`, `setlists/[id]` et l'accueil
 *  ne rendent donc rien : c'est ici qu'on lit l'adresse. Les pages Outils s'affichent normalement (`children`).
 *  Monté sous la garde d'accès, qui ne laisse passer que la page Connexion au rendu du serveur. */
export function Coquille({ children }: { children: ReactNode }) {
  const router = useRouter();
  // Les segments, pas l'adresse : sur `musiciens.<domaine>`, l'accueil est servi à `/` (proxy).
  const segments = useSelectedLayoutSegments();
  const [relecture, setRelecture] = useState(0);
  const cible = lireCible(segments, relecture);
  const [affiche, setAffiche] = useState<Cible | null>(null);
  if (!cible && affiche) setAffiche(null);
  const pret = !!cible && affiche?.cle === cible.cle;
  const couches = !cible ? [] : affiche && !pret ? [affiche, cible] : [cible];

  const [epingle, setEpingle] = useState(lireEpingle);
  useEffect(() => {
    const h = () => setEpingle(lireEpingle());
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);

  const [panneau, setPanneauEtat] = useState<PanneauGauche | null>(() => (lireEpingle() ? lirePanneau() : null));
  const [aAjouter, setAAjouter] = useState<AAjouter | null>(null);
  const [slugLu, setSlugLu] = useState<string | undefined>(undefined);
  const allerChant = useRef<AllerChant | null>(null);
  const poserAllerChant = useCallback((f: AllerChant) => { allerChant.current = f; }, []);
  const setPanneau = useCallback((p: PanneauGauche | null) => {
    setPanneauEtat(p);
    ecrirePanneau(p);
    if (p !== "setlists") setAAjouter(null);
  }, []);

  const [montrer, setMontrer] = useState(0);
  const montrerDansChants = useCallback(() => { setMontrer((n) => n + 1); setPanneau("chants"); }, [setPanneau]);

  // L'accueil (D13) est le panneau Setlists seul ; il reste à l'écran tant que la setlist touchée se prépare.
  const surAccueil = affiche?.type === "accueil";
  // Au lancement, ou au retour d'une page Outils, le panneau arrive avec le premier écran prêt, sans glisser.
  const [installe, setInstalle] = useState(false);
  const { rendu, phase } = usePhase<PanneauGauche>(!affiche ? null : surAccueil ? "setlists" : panneau, SORTIE_PANNEAU, !installe || !affiche);
  if (installe !== !!affiche) setInstalle(!!affiche);
  // Parti de l'accueil, il quitte l'écran avec la largeur qu'il avait.
  const [plein, setPlein] = useState(surAccueil);
  if (plein ? !surAccueil && (panneau !== null || rendu === null) : surAccueil) setPlein(surAccueil);

  // L'accueil de l'app reste sur l'appareil : sans réseau, c'est par lui qu'on la rouvre (n° 414).
  useEffect(() => garderSurAppareil(["/musiciens/"]), []);
  // Liste des chants lue d'avance : le panneau Chants s'ouvre plein.
  useEffect(() => { chargerIndexChants().catch(() => {}); }, []);

  // La garde, qui défile, n'est plus remontée d'une page Outils à l'autre : on repart du haut, comme avant.
  const adresseOutils = cible ? "" : segments.join("/");
  useLayoutEffect(() => {
    if (adresseOutils) document.querySelector("[data-garde-musiciens]")?.scrollTo(0, 0);
  }, [adresseOutils]);

  // La page derrière le lecteur ne défile pas (R3) : tenu ici, deux lecteurs pouvant être montés ensemble.
  const avecLecteur = !!cible;
  useEffect(() => {
    if (!avecLecteur) return;
    const avant = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = avant; };
  }, [avecLecteur]);

  const valeur = useMemo(() => ({ panneau, phase, rendu, epingle, setPanneau, setAAjouter, setSlugLu, poserAllerChant, montrerDansChants }), [panneau, phase, rendu, epingle, setPanneau, poserAllerChant, montrerDansChants]);
  const fermer = () => setPanneau(null);
  /** La setlist jouée a changé en base : on la relit, l'ancienne restant affichée, et le lecteur rouvre sur ce chant à
   *  cette page (lue sous `?chant=` et dans la page retenue par le nouveau lecteur). */
  const relire = (id: string, rang: number, position: number, page: number) => {
    ecrirePageDernier({ cle: `${id}|${position}`, page });
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?chant=${rang}`);
    setRelecture((n) => n + 1);
  };

  return (
    <ContexteCoquille.Provider value={valeur}>
      {children}
      {cible && !affiche && <AttenteDiscrete />}
      {couches.map((c) => <UneCouche key={c.cle} cible={c} active={c.cle === affiche?.cle} onPret={setAffiche} />)}
      <FournisseurPhase value={phase}>
        {rendu === "chants" && (
          <PanneauChants
            epingle={epingle}
            slugCourant={cible?.type === "chant" ? cible.slug : slugLu}
            montrer={montrer}
            onFermer={fermer}
            onJouer={() => { if (!epingle) fermer(); }}
          />
        )}
        {rendu === "setlists" && (
          <PanneauSetlists
            epingle={epingle || plein}
            plein={plein}
            setlistCourante={affiche?.type === "setlist" ? affiche.id : undefined}
            slugJoue={affiche?.type === "setlist" ? slugLu : undefined}
            aAjouter={aAjouter ?? undefined}
            onFermer={fermer}
            onAllerChant={(id, rang, item) => {
              // Épinglé, le panneau reste en place à l'ouverture de la setlist, depuis l'accueil aussi.
              if (surAccueil && epingle) setPanneau("setlists");
              else if (!surAccueil && !epingle) fermer();
              if (!surAccueil && pret && allerChant.current?.(id, rang, item?.songSlug)) return;
              // La setlist du lecteur n'est plus celle du panneau (un autre l'a changée) : même adresse, donc relecture.
              if (item && cible?.type === "setlist" && id === cible.id) return relire(id, rang, item.position, 0);
              router.push(`/musiciens/setlists/${encodeURIComponent(id)}?chant=${rang}`);
            }}
            onModifiee={(id, items) => {
              if (cible?.type !== "setlist" || id !== cible.id) return;
              // Le lecteur reste sur le chant lu, à sa page.
              const lu = itemJoue(items, rangJoue(id), slugLu);
              const page = lirePageDernier();
              if (lu) relire(id, lu.rang, lu.item.position, page?.cle.startsWith(`${id}|`) ? page.page : 0);
              else setRelecture((n) => n + 1);
            }}
          />
        )}
      </FournisseurPhase>
    </ContexteCoquille.Provider>
  );
}

function UneCouche({ cible, active, onPret }: { cible: Cible; active: boolean; onPret: (c: Cible) => void }) {
  // La cible est un nouvel objet à chaque rendu : la clé seule compte.
  const ref = useRef(cible);
  const pret = useCallback(() => onPret(ref.current), [onPret]);
  const couche = useMemo(() => ({ active, onPret: pret }), [active, pret]);
  return (
    <ContexteCouche.Provider value={couche}>
      {/* Cachée mais mise en page : le lecteur s'y mesure et s'y pagine. Par l'opacité, pas `visibility` : des signes de la
          partition se redisent visibles et perçaient, et l'en-tête, qui anime sa visibilité, arrivait une image trop tard. */}
      <div data-couche={cible.type} data-prete={active ? "" : undefined} inert={!active} style={active ? undefined : { opacity: 0 }}>
        {cible.type === "accueil" ? <Accueil />
          : cible.type === "chant" ? <LecteurChantSeul slug={cible.slug} />
          : <Suspense fallback={null}><SetlistDetailClient app="musiciens" idSetlist={cible.id} /></Suspense>}
      </div>
    </ContexteCouche.Provider>
  );
}

/** Accueil de l'app (D13) : on rouvre le dernier chant ; sinon (toute première ouverture, ou retour volontaire
 *  `?liste=1`), le panneau Setlists sur le dossier « À venir ». */
function Accueil() {
  const { t } = useTranslation();
  const router = useRouter();
  const [reste, setReste] = useState(false);
  useEffect(() => {
    const liste = new URLSearchParams(window.location.search).get("liste") === "1";
    const d = liste ? null : lireDernier();
    if (d) { router.replace(adresseDernier(d)); return; }
    // L'accueil reste : son adresse le dit (`?liste=1`). Sans cela, le retour du navigateur depuis une setlist ouverte
    // ici relançait le dernier chant au lieu de rendre le panneau (docs/spec-corrections-app-installee.md, B2, C3).
    if (!liste) window.history.replaceState(window.history.state, "", `${window.location.pathname}?liste=1`);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu après le montage : pendant le rendu, l'adresse du navigateur est encore l'ancienne
    setReste(true);
  }, [router]);
  if (!reste) return null;
  return (
    <>
      <SignalPret />
      {/* Grand écran : la place à droite du panneau dit quoi faire. */}
      <p className="fixed inset-y-0 left-[323px] right-0 hidden items-center justify-center px-8 text-center text-sm text-muted-foreground md:flex">{t("appMusiciens.accueil")}</p>
    </>
  );
}

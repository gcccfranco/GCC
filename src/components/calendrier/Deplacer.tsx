"use client";

// Confirmer un déplacement (lot U8, C6, docs/spec-calendrier.md § Écrans « Confirmation ») :
// la même pour un dépôt dans la grille et pour « Déplacer… » (qui demande d'abord la date).
// « Déplacer « Chants de Noël » du jeudi 15 au mercredi 14 octobre ? », la case « Prévenir
// les inscrits (4) » ou « … les membres de la réunion », les tâches liées qui ne bougent
// pas, pour un créneau les créneaux libres du jour visé ; « Annuler » · « Déplacer ». Un
// refus se dit en une phrase. Rien ne s'écrit sans « Déplacer ».
// Salles (chantier AR, T4b, SA8 et SA12) : à « Déplacer », un évènement ou une réunion qui porte une salle relit les
// occupations du jour visé (mêmes heures, même salle) ; prise, le dépôt est refusé en une phrase qui nomme l'occupant,
// sans « Décaler » ni autre salle (le déplacement ne change que la date) : décision déléguée (session T4b, 16/11).
// Audit, lot 2 (n° 26, 27, 115 à 117) : le calendrier a pu être lu il y a longtemps. L'évènement se relit à l'ouverture
// (la case et son nombre) puis avant d'écrire ; un créneau, les occupations de la Grande salle du jour visé ; une tâche et
// sa fois, dans `deplacerTache`. Ce qui a changé de jour ou disparu n'est pas déplacé : on le dit, le calendrier se relit.

import { useEffect, useState } from "react";
import { verifierSalle } from "@/components/salles/ChampSalle";
import { canSeeEvenement } from "@/lib/access";
import { useAuth } from "@/lib/firebase/auth";
import { useProfile } from "@/lib/firebase/users";
import { nomOccupant, occupationsDe, occupationsDu, type Occupation } from "@/lib/salles/occupations";
import { estSalleId, langueSalle, nomSalle, type SalleId } from "@/lib/salles/salles";
import { useTranslation } from "react-i18next";
import type { DonneesCalendrier, EntreeCalendrier } from "@/lib/calendrier/entrees";
import { idDe, planDeplacement, questionDeplacement, type PlanDeplacement } from "@/lib/calendrier/deplacer";
import { titreJour } from "@/lib/calendrier/grille";
import { dernierJourDuSheet } from "@/lib/evenements/bascule";
import { deplacerEvenement, EvenementChange, getEvenement } from "@/lib/firebase/evenements";
import { updateCreneau } from "@/lib/firebase/programmes";
import { listReservations } from "@/lib/firebase/reservations";
import { deplacerTache, TacheChangee } from "@/lib/firebase/taches";
import { relireJour } from "@/lib/salles/charger";
import { autreQuiCroise, chevauchement } from "@/lib/salles/conflit";
import { signalerConflit } from "@/lib/salles/signalerConflit";
import { heureLocale, type Place } from "@/lib/scene/saison";
import { cn } from "@/lib/utils";
import type { Evenement } from "@/types/evenement";
import type { NotifLang } from "@/types/user";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Une demande : l'entrée, et le jour visé (un dépôt) ou `null` (« Déplacer… » : un champ date). */
export type DemandeDeplacement = { entree: EntreeCalendrier; vers: string | null };

const BOUTON =
  "inline-flex h-10 items-center justify-center rounded-full px-5 text-sm font-semibold transition-opacity duration-150 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50";

const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** L'entrée a changé de jour ou n'existe plus : rien n'est écrit. */
class EntreeChangee extends Error {}
/** Les salles n'ont pas pu être relues : rien n'est écrit, « Déplacer » peut se redonner. */
class SallesIllisibles extends Error {}

export function DialogueDeplacer({
  demande,
  donnees,
  aujourdhui,
  lang,
  uid,
  onFermer,
  onDeplace,
}: {
  demande: DemandeDeplacement;
  donnees: Pick<DonneesCalendrier, "evenements" | "taches" | "scene">;
  aujourdhui: string;
  lang: NotifLang;
  uid: string;
  onFermer: () => void;
  onDeplace: () => void;
}) {
  const { t } = useTranslation();
  const { entree } = demande;
  const avecChamp = demande.vers === null;
  const [date, setDate] = useState("");
  const vers = demande.vers ?? date;
  const connu = entree.source === "evenements" || entree.source === "reunions" ? donnees.evenements.find((e) => e.id === idDe(entree)) : undefined;
  // L'évènement tel qu'il est maintenant, relu à l'ouverture.
  const [frais, setFrais] = useState<Evenement | null>(null);
  const [change, setChange] = useState(false);
  // Un créneau : ce qui occupe la Grande salle le jour visé, pour ne proposer que des places vraiment libres.
  const [occupees, setOccupees] = useState<{ jour: string; liste: Occupation[] } | null>(null);
  const planDe = (e: Evenement | null) =>
    planDeplacement(entree, vers, e ? { ...donnees, evenements: [e] } : donnees, { today: aujourdhui, maintenant: heureLocale() },
      occupees?.jour === vers ? occupees.liste : []);
  const plan = vers ? planDe(frais) : null;
  const [prevenir, setPrevenir] = useState(true);
  // Le créneau choisi : celui de la personne, sinon la même heure si elle est libre.
  const [placeChoisie, setPlace] = useState<Place | null>(null);
  const place = plan?.type === "creneau" ? (placeChoisie && placeChoisie.jour === vers ? placeChoisie : plan.parDefaut) : null;
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(false);
  const { user } = useAuth();
  const { profile } = useProfile();
  // Le refus de la salle (SA8), pour le jour (et le créneau) où il a été vu : un autre choix l'efface.
  const [sallePrise, setSallePrise] = useState<{ vers: string; phrase: string; encore?: boolean } | null>(null);
  const cleSalle = `${vers}|${place?.debut ?? ""}`;
  const refusSalle = sallePrise && sallePrise.vers === cleSalle ? sallePrise.phrase : null;

  const refus = plan?.type === "refus" ? t(`calendrier.deplacer.refus.${plan.refus}`, { jour: dernierJourDuSheet() }) : null;
  const question = vers && vers !== entree.date ? questionDeplacement(entree.titre, entree.date, vers, lang) : null;
  const titre = avecChamp ? t("calendrier.deplacer.titre", { titre: entree.titre }) : (refus ?? question ?? "");
  const pret = !!plan && plan.type !== "refus" && (plan.type !== "creneau" || !!place) && (!refusSalle || sallePrise?.encore) && !change;

  const connuId = connu?.id;
  const connuDate = connu?.date;
  useEffect(() => {
    if (!connuId) return;
    let vivant = true;
    // Une relecture ratée ici ne bloque rien : « Déplacer » relit encore.
    getEvenement(connuId).then((e) => {
      if (!vivant) return;
      if (e && e.date === connuDate) setFrais(e);
      else setChange(true);
    }).catch(() => {});
    return () => { vivant = false; };
  }, [connuId, connuDate]);

  const voir = (x: Evenement) => canSeeEvenement(user, profile, x);
  const deScene = entree.source === "scene";
  useEffect(() => {
    if (!deScene || !vers || vers < aujourdhui) return;
    let vivant = true;
    relireJour(vers, aujourdhui, () => true).then((lu) => {
      // Les créneaux de fête sont déjà ceux du plan (le créneau déplacé s'en exclut lui-même).
      if (vivant) setOccupees({ jour: vers, liste: occupationsDe(occupationsDu(vers, lu), "grande").filter((o) => o.source !== "scene") });
    }).catch(() => {});
    return () => { vivant = false; };
  }, [deScene, vers, aujourdhui]);

  const phraseSallePrise = (salle: SalleId, o: Occupation) =>
    t("salles.refus", { salle: nomSalle(salle, langueSalle(lang)), qui: nomOccupant(o, lang === "zh-CN" ? "zh" : "fr"), debut: o.debut, fin: o.fin === "24:00" ? "23:59" : o.fin });
  /** La vérification de la salle : la phrase du refus, ou `null`. Une lecture ratée lève, rien ne s'écrit sans elle. */
  const salleRefusee = async (verifier: () => Promise<{ salle: SalleId; bloque: Occupation } | null>) => {
    try {
      const r = await verifier();
      return r ? phraseSallePrise(r.salle, r.bloque) : null;
    } catch (e) {
      throw e instanceof EntreeChangee ? e : new SallesIllisibles();
    }
  };

  /** `null` : déplacé ; sinon le refus à montrer. */
  async function deplacerLEvenement(id: string): Promise<string | null> {
    const e = await getEvenement(id);
    if (!e || e.date !== connuDate) throw new EntreeChangee();
    setFrais(e);
    const p = planDe(e);
    // Refusé avec l'évènement relu (son public, ses dates) : la phrase s'affiche d'elle-même.
    if (p?.type !== "evenement") return "";
    if (estSalleId(e.salle) && e.heure && e.heureFin) {
      const refusee = await salleRefusee(() => verifierSalle({ ...e, date: p.champs.date }, e.id, aujourdhui, voir));
      if (refusee) return refusee;
    }
    await deplacerEvenement(id, e, (lu) => {
      const maintenant = planDe(lu);
      if (maintenant?.type !== "evenement") throw new EntreeChangee();
      // Case cochée : `deplacement` pour le rappel du matin (C7) ; sinon vidé, pour
      // qu'un déplacement précédent ne soit pas annoncé à la place de celui-ci.
      const deplacement = maintenant.prevenir && prevenir
        ? { de: lu.date, vers: maintenant.champs.date, le: new Date().toISOString(), parUid: uid }
        : null;
      return { ...maintenant.champs, deplacement };
    });
    return null;
  }

  async function deplacerLeCreneau(p: Extract<PlanDeplacement, { type: "creneau" }>, choisie: Place): Promise<string | null> {
    const { id, dimanche, debut, fin } = p.creneau;
    const refusee = await salleRefusee(async () => {
      const [avant, apres] = await Promise.all([listReservations(dimanche, dimanche), relireJour(choisie.jour, aujourdhui, voir)]);
      if (!avant.some((r) => r.id === id && r.debut === debut && r.fin === fin)) throw new EntreeChangee();
      const bloque = chevauchement(occupationsDu(choisie.jour, apres), "grande", choisie, id);
      return bloque && { salle: "grande", bloque };
    });
    if (refusee) return refusee;
    // Les places proposées sont dans les plages de la saison : ce n'est plus « un autre moment » (`libre` retiré).
    await updateCreneau(p.programmeId, id, { dimanche: choisie.jour, debut: choisie.debut, fin: choisie.fin, libre: undefined });
    // SA9 : une réservation enregistrée au même moment se signale. Le déplacement est fait, un échec ici n'en est pas un.
    try {
      const lues = await listReservations(choisie.jour, choisie.jour);
      const moi = lues.find((r) => r.id === id);
      const autre = moi && autreQuiCroise(moi, lues);
      if (autre) void signalerConflit([moi.id, autre.id]);
    } catch {}
    return null;
  }

  async function confirmer() {
    if (!plan || !pret) return;
    setEnCours(true);
    setErreur(false);
    try {
      let refusee: string | null = null;
      if (plan.type === "tache") await deplacerTache(plan.tache.equipe, plan.tache.id, plan.de, plan.vers);
      else if (plan.type === "evenement") refusee = await deplacerLEvenement(plan.evenement.id);
      else if (place) refusee = await deplacerLeCreneau(plan, place);
      if (refusee === null) return onDeplace();
      setSallePrise({ vers: cleSalle, phrase: refusee });
    } catch (e) {
      if (e instanceof EntreeChangee || e instanceof EvenementChange || e instanceof TacheChangee) setChange(true);
      else if (e instanceof SallesIllisibles) setSallePrise({ vers: cleSalle, phrase: t("salles.formulaire.echec"), encore: true });
      else setErreur(true);
    }
    setEnCours(false);
  }

  // Après une erreur ou un changement, l'écran montre peut-être un ancien jour : le calendrier se relit à la fermeture.
  const fermer = erreur || change ? onDeplace : onFermer;

  return (
    <AlertDialog open onOpenChange={(o) => !o && !enCours && fermer()}>
      <AlertDialogContent className="max-w-md gap-5 rounded-3xl max-sm:w-[calc(100%-32px)] max-sm:rounded-3xl">
        <AlertDialogHeader className="text-left sm:text-left">
          <AlertDialogTitle className="text-lg leading-snug">{titre}</AlertDialogTitle>
          {/* Le titre porte déjà la phrase ; la description, ce qui l'accompagne. */}
          <AlertDialogDescription asChild className="flex flex-col gap-3 text-base text-foreground">
            <div>
              {avecChamp && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-muted-foreground">{t("calendrier.deplacer.nouvelleDate")}</span>
                  <input
                    type="date"
                    min={aujourdhui}
                    max="9999-12-31"
                    value={date}
                    onChange={(e) => { setDate(e.target.value); setErreur(false); }}
                    className="h-11 rounded-xl border border-border bg-background px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                  />
                </label>
              )}
              {avecChamp && (refus ?? question) && (
                <p role={refus ? "alert" : undefined} className={cn(refus && "font-semibold text-destructive")}>{refus ?? question}</p>
              )}
              {plan?.type === "evenement" && plan.prevenir && (
                <div>
                  <label className="flex items-center gap-2.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={prevenir}
                      onChange={(e) => setPrevenir(e.target.checked)}
                      className="h-[18px] w-[18px] shrink-0 accent-foreground"
                    />
                    {plan.prevenir === "membres"
                      ? t("calendrier.deplacer.prevenirMembres")
                      : t("calendrier.deplacer.prevenirInscrits", { count: plan.prevenir.inscrits })}
                  </label>
                  <p className="ml-[28px] mt-0.5 text-sm text-muted-foreground">{t("calendrier.deplacer.rappel")}</p>
                </div>
              )}
              {plan?.type === "evenement" && plan.tachesLiees.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {t("calendrier.deplacer.tachesLiees", { liste: plan.tachesLiees.join(", ") })}
                </p>
              )}
              {plan?.type === "creneau" && (
                <div>
                  <p id="deplacer-places" className="mb-1.5 text-sm font-semibold text-muted-foreground">
                    {t("calendrier.deplacer.creneauxLibres", { jour: lang === "fr" ? minuscule(titreJour(vers, lang)) : titreJour(vers, lang) })}
                  </p>
                  <div role="radiogroup" aria-labelledby="deplacer-places" className="flex flex-wrap gap-2">
                    {plan.places.map((p) => {
                      const choisi = !!place && place.debut === p.debut;
                      return (
                        <label
                          key={p.debut}
                          className={cn(
                            "relative inline-flex h-9 cursor-pointer items-center rounded-full px-3.5 text-sm font-semibold tabular-nums transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foreground",
                            choisi ? "bg-foreground text-background" : "bg-secondary text-foreground",
                          )}
                        >
                          <input
                            type="radio"
                            name="place"
                            checked={choisi}
                            onChange={() => setPlace(p)}
                            className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
                          />
                          {`${p.debut} – ${p.fin}`}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
              {refusSalle && <p role="alert" data-refus-salle className="font-semibold text-destructive">{refusSalle}</p>}
              {erreur && <p role="alert" className="font-semibold text-destructive">{t("calendrier.deplacer.erreur")}</p>}
              {change && <p role="alert" className="font-semibold text-destructive">{t("calendrier.deplacer.change")}</p>}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:space-x-0">
          {change || (refus && !avecChamp) ? (
            <button type="button" onClick={fermer} className={cn(BOUTON, "bg-foreground text-background")}>
              {t("calendrier.deplacer.ok")}
            </button>
          ) : (
            <>
              <button type="button" onClick={fermer} disabled={enCours} className={cn(BOUTON, "bg-secondary text-foreground")}>
                {t("calendrier.deplacer.annuler")}
              </button>
              {(!avecChamp || (plan && plan.type !== "refus")) && (
                <button
                  type="button"
                  onClick={() => void confirmer()}
                  disabled={!pret || enCours}
                  className={cn(BOUTON, "bg-foreground text-background")}
                >
                  {t("calendrier.deplacer.confirmer")}
                </button>
              )}
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

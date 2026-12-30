"use client";

// Fiche d'une tâche, à lire (lot U4 bis, B4, docs/spec-pages-en-grand.md, Q8 ; planches
// `mes-taches-ordinateur`, `mes-taches-fiche-telephone`) : équipe, titre, l'état à trois
// positions (À faire · En cours · Terminée), puis échéance, responsable, répétition,
// évènement, « Quand c'est fait, prévenir », lien et note. « Modifier » ouvre le formulaire
// d'aujourd'hui (`TacheForm`). En grand, à droite de la liste, sans « Retour » ; en un volet,
// la page `/taches/[equipe]/[id]`, avec « ‹ Tâches ».
// Back-Office › Tâches (agencement v18, B1, B2 ; planche `v18-bo-taches`) : la même fiche, titrée
// en h2 sous l'en-tête « Tâches » en grand (en un volet, son propre `EnTetePage` avec « ‹ Tâches »),
// « Modifier » et « ⋯ › Supprimer », « Note » et « Historique » côte à côte ; en grand, « Modifier »
// ouvre le formulaire dans le volet au lieu de la feuille. Corrections du design (bo-reunions-taches) : en grand
// l'objet est le seul grand titre (h1 de 28 px, retour « ‹ Tâches de DA »), l'état est un segmenté précédé de
// « État » avec le signe de chaque état, l'historique est un pied de page de lignes grises (-5, -10, -11).
// Lot 1 du chantier « équipes et groupes » (EQ8, décision 41) : « Modifier » et « ⋯ › Supprimer » aux
// référents et aux admins ; l'état ne se choisit que par qui peut cocher la tâche (`peutCocher`).

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Bell, CalendarDays, Check, Link2, ListChecks, Minus, Pencil, Repeat, Ticket, Trash2, UserRound } from "lucide-react";
import { EnTetePage, Retour } from "@/components/layout/EnTetePage";
import { MenuActions } from "@/components/layout/MenuActions";
import { TacheForm } from "@/components/taches/TacheForm";
import { useMembres } from "@/components/taches/creerTache";
import { depuisQuand } from "@/components/taches/TacheLigne";
import { useChangerEtat } from "@/components/taches/useChangerEtat";
import { EchecLecture } from "@/components/layout/EchecLecture";
import { useMesTaches } from "@/components/taches/contexteTaches";
import { useDeuxVolets } from "@/hooks/useDeuxVolets";
import { estReferentDe, peutCocher } from "@/lib/access";
import { cleNomEquipe } from "@/lib/equipes/table";
import { getProfile, useProfile } from "@/lib/firebase/users";
import { deleteTache, deplacerFois, updateTache, type TacheValues } from "@/lib/firebase/taches";
import { lignesDeTache, type Ligne } from "@/lib/taches/echeances";
import { prevenirResponsable } from "@/lib/taches/prevenir";
import { cn } from "@/lib/utils";
import type { Fois, Tache } from "@/types/tache";
import { Impasse } from "@/components/layout/Impasse";
import { TOUCHER_RANGEE } from "@/lib/toucher44";

const locale = (lang: string) => (lang === "zh-CN" ? "zh-CN" : "fr-FR");
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ETATS = ["afaire", "encours", "terminee"] as const;
/** Date courte de l'historique : « 21 sept. » / « 9月21日 ». */
const jourCourt = (iso: string, lang: string) => new Date(iso).toLocaleDateString(locale(lang), { day: "numeric", month: "short" });
type Etat = (typeof ETATS)[number];

/** La fois que montre la fiche : celle de `date`, sinon la première encore à faire, sinon la
 *  première visible ; une tâche sans fois visible se montre à son échéance, à faire. */
function laLigne(tache: Tache, lignes: Ligne[], date: string | null): Ligne {
  return (date ? lignes.find((l) => l.date === date) : undefined)
    ?? lignes.find((l) => l.fois?.etat !== "terminee")
    ?? lignes[0]
    ?? { tache, date: date ?? tache.echeance, fois: null };
}

export function FicheTache({ equipe, id, date, depuis }: { equipe: string; id: string; date: string | null; depuis?: string | null }) {
  const { t } = useTranslation();
  const deuxVolets = useDeuxVolets();
  const { equipes, items, chargement, erreur, reload, aujourdhui } = useMesTaches();
  const item = items.find((x) => x.tache.equipe === equipe && x.tache.id === id);
  const enBackOffice = (usePathname() ?? "").startsWith("/back-office");

  let contenu: React.ReactNode;
  if (!equipes.includes(equipe)) contenu = <p className="text-sm text-muted-foreground">{t("taches.pasMembre")}</p>;
  else if (!item && erreur) contenu = <EchecLecture reessayer={() => void reload()} />;
  else if (!item) contenu = chargement ? null : <Impasse icone={ListChecks} titre={t("taches.introuvable")} sortie={{ href: `${enBackOffice ? "/back-office" : ""}/taches/${equipe}`, label: t("taches.title") }} />;
  else contenu = <Fiche key={`${equipe}/${id}/${date ?? ""}`} ligne={laLigne(item.tache, lignesDeTache(item.tache, item.fois, aujourdhui), date)} toutesLesFois={item.fois} depuis={depuis} />;

  return (
    // R10 : la fiche ne pose plus de marge en grand ; en un volet, son en-tête la porte (App et
    // Back-Office, tranche Z).
    <div className={cn("space-y-4 pb-10", !deuxVolets && "[&>p]:mx-[var(--marge-page)] [&>p]:mt-6")}>
      {contenu}
    </div>
  );
}

function Fiche({ ligne, toutesLesFois, depuis }: { ligne: Ligne; toutesLesFois: Fois[]; depuis?: string | null }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const titreId = useId();
  const deuxVolets = useDeuxVolets();
  const { user, profile } = useProfile();
  const { reload, parNom, racine, backOffice, aujourdhui } = useMesTaches();
  const { tache, date, fois } = ligne;
  // La tâche telle qu'elle était à l'ouverture du formulaire : seuls les champs changés depuis s'écrivent.
  const [modifiee, setModifiee] = useState<Tache | null>(null);
  const modifier = modifiee !== null;
  // EQ8 : gérer (modifier, supprimer) aux référents et aux admins ; cocher selon `peutCocher`.
  const gerer = estReferentDe(user, profile, tache.equipe);
  const cochable = peutCocher(user, profile, tache);
  // Lus à la première ouverture du formulaire ; le formulaire garde ceux de l'équipe.
  const membres = useMembres(modifier);
  const { changer, retour, setRetour } = useChangerEtat(reload, parNom);
  // Historique (B1) : le nom de l'auteur se lit dans son profil (une lecture, profils lisibles par tout connecté).
  const [auteur, setAuteur] = useState<string | null>();
  const etat: Etat = fois?.etat ?? "afaire";
  const dansLeVolet = backOffice && deuxVolets;

  useEffect(() => {
    if (!backOffice || !tache.auteurUid) return;
    let vivant = true;
    getProfile(tache.auteurUid)
      .then((p) => { if (vivant) setAuteur(p ? `${p.firstName} ${p.lastName}`.trim() || p.email : null); })
      .catch(() => { if (vivant) setAuteur(null); });
    return () => { vivant = false; };
  }, [backOffice, tache.auteurUid]);

  async function choisir(nouvel: Etat) {
    if (!cochable || nouvel === etat) return;
    await changer(ligne, nouvel === "afaire" ? null : nouvel);
  }

  async function enregistrer(values: TacheValues) {
    if (!user || !modifiee) return;
    const changes = Object.fromEntries((Object.keys(values) as (keyof TacheValues)[])
      .filter((k) => JSON.stringify(values[k] ?? null) !== JSON.stringify(modifiee[k] ?? null))
      .map((k) => [k, values[k]])) as Partial<TacheValues>;
    if (Object.keys(changes).length > 0) await updateTache(tache.equipe, tache.id, changes);
    // Une tâche unique déplacée : sa fois, nommée par sa date, la suit (comme au calendrier).
    const commencee = toutesLesFois.find((f) => f.date === modifiee.echeance);
    if (changes.echeance && !modifiee.repetition && !values.repetition && commencee) {
      await deplacerFois(tache.equipe, tache.id, commencee, changes.echeance);
    }
    // Nommé par quelqu'un d'autre : le nouveau responsable est prévenu, sans attendre la relecture.
    if (values.responsableUid && values.responsableUid !== user.uid && values.responsableUid !== modifiee.responsableUid) {
      prevenirResponsable(tache.equipe, tache.id);
    }
    setModifiee(null);
    await reload(tache.equipe);
  }

  // On ne quitte la fiche qu'une fois la tâche supprimée et la liste relue. L'erreur remonte au
  // formulaire de l'App (`onDelete`) ; « ⋯ › Supprimer » la dit dans la fiche (le menu est fermé).
  async function supprimer() {
    await deleteTache(tache.equipe, tache.id, toutesLesFois);
    setModifiee(null);
    await reload(tache.equipe);
    router.push(backOffice ? `${racine}/${tache.equipe}` : "/taches");
  }
  async function supprimerDepuisLeMenu() {
    setRetour("");
    try {
      await supprimer();
    } catch {
      setRetour(t("taches.erreur"));
    }
  }

  const jour = majuscule(new Date(`${date}T12:00:00`).toLocaleDateString(locale(i18n.language), { weekday: "long", day: "numeric", month: "long" }));
  const prevenir = tache.prevenir
    ? "equipe" in tache.prevenir
      ? t(cleNomEquipe(tache.prevenir.equipe))
      : t("taches.prevenirRegie", { service: tache.prevenir.regie })
    : null;
  const sousTitre = etat === "encours" && fois
    ? `${depuisQuand(t, fois)} · ${t("taches.commenceePar", { nom: fois.parNom })}`
    : etat === "terminee" && fois ? t("taches.faitePar", { nom: fois.parNom }) : null;
  const enRetard = backOffice && etat !== "terminee" && date < aujourdhui;
  const lignes: [React.ReactNode, string, React.ReactNode][] = [
    [<CalendarDays key="i" />, t("taches.champs.echeance"), enRetard ? (
      <span key="v" className="inline-flex flex-wrap items-center gap-2">
        {jour}
        <span className="rounded bg-destructive/10 px-1.5 py-px text-xs font-semibold text-destructive">{t("taches.fiche.enRetard")}</span>
      </span>
    ) : jour],
    [<UserRound key="i" />, t("taches.champs.responsable"), tache.responsableUid ? tache.responsableNom : t("taches.pourTous")],
    [<Repeat key="i" />, t("taches.champs.repetition"), t(`taches.rythme.${tache.repetition?.rythme ?? "aucun"}`)],
  ];
  if (tache.evenement) {
    lignes.push([<Ticket key="i" />, t("taches.champs.evenement"),
      <Link key="v" href={`/evenements/${tache.evenement.id}`} className="font-medium underline underline-offset-2">{tache.evenement.titre}</Link>]);
  }
  if (prevenir) lignes.push([<Bell key="i" />, t("taches.champs.prevenir"), prevenir]);
  if (tache.lien) {
    // Seul un lien web s'ouvre ; un autre schéma (`javascript:`, `data:`…) se lit en texte.
    lignes.push([<Link2 key="i" />, t("taches.champs.lien"), /^https?:\/\//i.test(tache.lien)
      ? <a key="v" href={tache.lien} target="_blank" rel="noopener noreferrer" className="break-all font-medium underline underline-offset-2">{tache.lien.replace(/^https?:\/\//, "")}</a>
      : <span key="v" className="break-all">{tache.lien}</span>]);
  }

  // Historique (B1), le plus récent d'abord : où en est la fois, puis la création.
  const historique: string[] = [];
  if (fois?.etat === "terminee") historique.push(`${t("taches.faitePar", { nom: fois.parNom })} · ${jourCourt(fois.le, i18n.language)}`);
  if (auteur !== undefined) historique.push(t("taches.fiche.creeeLe", { nom: auteur ?? t("taches.fiche.unMembre"), date: jourCourt(tache.createdAt, i18n.language) }));
  const SousTitre = deuxVolets ? "h3" : "h2";

  const boutonModifier = gerer && (
    <button
      type="button"
      onClick={() => setModifiee(tache)}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-transform duration-150 active:scale-[.97]",
        backOffice ? "h-9 bg-background shadow-[inset_0_0_0_1px_hsl(var(--border))] hover:bg-secondary" : "sur-gris",
      )}
    >
      <Pencil className="h-4 w-4" aria-hidden />
      {t("taches.fiche.modifier")}
    </button>
  );
  const menu = backOffice && gerer && (
    <MenuActions actions={[{
      label: t("taches.supprimer"), icone: Trash2, destructif: true, onSelect: supprimerDepuisLeMenu,
      confirmer: { titre: t("taches.confirmerSuppression"), action: t("common.buttons.delete") },
    }]} />
  );
  const nomEquipe = t(cleNomEquipe(tache.equipe, true));

  // En grand au Back-Office, « Modifier » remplace la fiche par le formulaire (B2).
  if (dansLeVolet && modifier) {
    return <TacheForm enLigne open equipe={tache.equipe} initial={modifiee} membres={membres} onSubmit={enregistrer} onClose={() => setModifiee(null)} />;
  }

  return (
    <article aria-labelledby={titreId} className={cn("space-y-4", !deuxVolets && "[&>*:not(header)]:mx-[var(--marge-page)]")}>
      {!deuxVolets ? (
        // Un volet : la fiche est une page, avec le seul retour (R8) et son titre en h1.
        <EnTetePage
          retour={
            // Ouverte depuis la page de son équipe (`?depuis=equipe`, valeur fermée) : retour à l'équipe.
            !backOffice && depuis === "equipe"
              ? { href: `/equipes/${tache.equipe}`, label: nomEquipe }
              : {
                  href: backOffice ? `${racine}/${tache.equipe}` : racine,
                  label: backOffice ? t("taches.retourEquipe", { equipe: nomEquipe }) : t("taches.title"),
                }
          }
          titre={<span id={titreId}>{tache.titre}</span>}
          sousTitre={backOffice || depuis === "equipe" ? undefined : nomEquipe}
          outils={<>{boutonModifier}{menu}</>}
        />
      ) : (
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {/* En grand : l'App garde son h2 de 24 px sous l'en-tête « Tâches » (R3) ; au Back-Office la fiche est le
                seul grand titre, un h1 de 28 px, et l'équipe est dans le retour (-5). */}
            {backOffice
              ? <h1 id={titreId} className="text-2xl font-bold leading-tight tracking-[-0.02em] text-balance">{tache.titre}</h1>
              : <>
                  {/* Ouverte depuis la page de son équipe : le retour habituel au-dessus du titre, en deux volets aussi. */}
                  {depuis === "equipe" && <Retour href={`/equipes/${tache.equipe}`}>{nomEquipe}</Retour>}
                  <h2 id={titreId} className="text-2xl font-bold leading-tight tracking-tight text-balance">{tache.titre}</h2>
                  {depuis !== "equipe" && <p className="mt-1 text-sm text-muted-foreground">{nomEquipe}</p>}
                </>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {boutonModifier}
            {menu}
          </div>
        </header>
      )}

      {retour && <p role="status" className="text-sm text-muted-foreground">{retour}</p>}

      <section className={cn("carte-groupe rounded-2xl px-4 py-3.5", backOffice ? "space-y-2" : deuxVolets && "flex flex-wrap items-center gap-x-4 gap-y-3")}>
        {/* Au Back-Office : « État », puis le segmenté seul (l'état n'est écrit qu'une fois), son sous-titre dessous (-10). */}
        {backOffice && <p className="text-sm font-semibold text-muted-foreground">{t("taches.etat.titre")}</p>}
        <div role="radiogroup" aria-label={t("taches.etat.titre")} className="flex gap-0.5 rounded-full bg-secondary p-1 text-sm">
          {ETATS.map((e) => (
            <button
              key={e}
              type="button"
              role="radio"
              aria-checked={etat === e}
              onClick={() => choisir(e)}
              disabled={!cochable}
              className={cn(
                "min-h-9 flex-1 whitespace-nowrap rounded-full px-4 font-semibold transition-colors duration-150 disabled:cursor-default",
                TOUCHER_RANGEE,
                backOffice && "inline-flex items-center justify-center gap-1.5",
                !cochable && etat !== e && "opacity-50",
                etat === e ? "bg-pose text-foreground shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,255,255,.08)]" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {backOffice && (
                <span aria-hidden className={cn(
                  "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2",
                  // Le signe prend la couleur du libellé ; seul le segment choisi « Terminée » est plein (critique).
                  "border-current",
                  e === "terminee" && etat === e && "border-foreground bg-foreground text-background",
                )}>
                  {e === "terminee" && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                  {e === "encours" && <Minus className="h-2.5 w-2.5" strokeWidth={3} />}
                </span>
              )}
              {t(`taches.etat.${e}`)}
            </button>
          ))}
        </div>
        {sousTitre && <p className={cn("min-w-0 text-sm text-muted-foreground", !backOffice && !deuxVolets && "mt-2 basis-full")}>{sousTitre}</p>}
      </section>

      <dl className="carte-groupe rounded-2xl px-4 py-1">
        {lignes.map(([icone, label, valeur]) => (
          <div key={label} className={cn("flex gap-3 border-t border-border/70 py-2.5 first:border-t-0", deuxVolets ? "items-center" : "items-start")}>
            <span className="mt-0.5 shrink-0 text-muted-foreground [&_svg]:h-4 [&_svg]:w-4" aria-hidden>{icone}</span>
            <div className={cn("min-w-0 flex-1", deuxVolets && "flex items-center gap-3")}>
              <dt className={cn("text-muted-foreground", deuxVolets ? "w-48 shrink-0 text-sm" : "text-sm")}>{label}</dt>
              <dd className="min-w-0 text-base">{valeur}</dd>
            </div>
          </div>
        ))}
      </dl>

      {backOffice ? (
        // La note seule en carte, pleine largeur ; l'historique en lignes grises au pied, sans carte (-11).
        <>
          {tache.note && (
            <section className="carte-groupe rounded-2xl px-4 py-3">
              <SousTitre className="text-base font-bold">{t("taches.champs.note")}</SousTitre>
              <p className="mt-1 whitespace-pre-wrap text-base">{tache.note}</p>
            </section>
          )}
          {historique.length > 0 && (
            <ul aria-label={t("taches.fiche.historique")} className="space-y-0.5 px-4">
              {historique.map((h) => <li key={h} className="text-sm text-muted-foreground">{h}</li>)}
            </ul>
          )}
        </>
      ) : tache.note && (
        <section className="carte-groupe rounded-2xl px-4 py-3">
          <SousTitre className="text-sm font-semibold text-muted-foreground">{t("taches.champs.note")}</SousTitre>
          <p className="mt-0.5 whitespace-pre-wrap text-base">{tache.note}</p>
        </section>
      )}

      {/* La feuille : l'App, et le Back-Office en un volet (Supprimer est alors dans « ⋯ »). */}
      {gerer && <TacheForm
        open={modifier}
        equipe={tache.equipe}
        initial={modifiee ?? tache}
        membres={membres}
        onSubmit={enregistrer}
        onDelete={backOffice ? undefined : supprimer}
        onClose={() => setModifiee(null)}
      />}
    </article>
  );
}

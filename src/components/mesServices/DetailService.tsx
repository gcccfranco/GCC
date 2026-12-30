"use client";

// Un service de Mes services (lot U4 bis, B4, Q7 ; planches `mes-services-ordinateur`,
// `mes-services-detail-telephone`) : la date, le service à sa couleur et les rôles, la
// répétition (Campus), la setlist liée (« Ouvrir », « Mode louange ») et l'équipe du service
// d'après le planning. En grand, la setlist et l'équipe côte à côte, sans « Retour » ; en un
// volet, « ‹ Mes services », puis l'équipe avant la setlist. Sans setlist, une carte simple tient sa place (V4).
// Agencement v18 (A11, R3, R8, R10) : en deux volets, le titre est un h2 de 22 px (`xl`) (le h1 est celui
// de l'en-tête de la section) et la fiche ne pose plus de marge ; en un volet, le service en page
// garde son h1 et le seul retour du site, `Retour`.

import { useId, useMemo } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Clock, ListMusic, MapPin } from "lucide-react";
import { LienJouer } from "@/components/musiciens/JouerDansApp";
import { Retour } from "@/components/layout/EnTetePage";
import { EchecLecture } from "@/components/layout/EchecLecture";
import { Tile } from "@/components/ui/tile";
import { KeyPill } from "@/components/ui/key-pill";
import { CarteEquipe } from "@/components/setlists/CarteEquipe";
import { useDeuxVolets } from "@/hooks/useDeuxVolets";
import { joursAvant } from "@/lib/planning/accueil";
import { nomDuService, serviceCategory } from "@/lib/planning/names";
import { repetitionsDe, type ServiceGroupe } from "@/lib/planning/mesServices";
import { equipeDuService } from "@/lib/setlist/equipeDuService";
import { serviceColor } from "@/lib/serviceColors";
import { serviceButtonFill } from "@/lib/serviceButton";
import type { FSSetlist } from "@/types/setList";
import type { SongIndexEntry } from "@/types/song";
import { cn } from "@/lib/utils";
import { TOUCHER_44 } from "@/lib/toucher44";
import { lienPartition } from "@/components/setlists/editeur/Volets";
import { useMesServices } from "./contexteMesServices";
import { PastilleRole } from "./PastilleRole";

const locale = (lang: string) => (lang === "zh-CN" ? "zh-CN" : "fr-FR");
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dateLongue = (iso: string, lang: string) =>
  majuscule(new Intl.DateTimeFormat(locale(lang), { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${iso}T12:00:00`)));

function Roles({ s }: { s: ServiceGroupe }) {
  return (
    <span className="flex flex-wrap gap-1">
      {s.roles.map((r) => <PastilleRole key={r} role={r} service={s.service} />)}
    </span>
  );
}

/** Lieu et heure d'une répétition. */
function HeureLieu({ s }: { s: ServiceGroupe }) {
  if (!s.time && !s.location) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
      {s.time && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden />{s.time}</span>}
      {s.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{s.location}</span>}
    </span>
  );
}

export function DetailService({ s }: { s: ServiceGroupe }) {
  const { t, i18n } = useTranslation();
  const deuxVolets = useDeuxVolets();
  const { services, aujourdhui, planning, songs, monNom, setlistDe, setlistsLues, relireSetlists } = useMesServices();
  const couleur = serviceColor(s.service);
  const jour = new Date(`${s.date}T12:00:00`);
  const mois = new Intl.DateTimeFormat(locale(i18n.language), { month: "short" }).format(jour);
  const n = joursAvant(s.date, aujourdhui);
  const quand = n < 0 ? null : n === 0 ? t("planning.accueil.aujourdhui") : n === 1 ? t("planning.accueil.demain") : t("planning.accueil.dansJours", { count: n });
  const repetitions = repetitionsDe(services, s);
  const setlist = setlistDe(s);
  const equipe = useMemo(() => {
    const categorie = serviceCategory(s.service);
    return categorie ? equipeDuService(planning, { category: categorie, date: s.setlistDate ?? s.date, moment: s.moment }) : [];
  }, [planning, s]);

  const Titre = deuxVolets ? "h2" : "h1";
  const carteEquipe = equipe.length > 0 && <CarteEquipe equipe={equipe} monNom={monNom} niveau={2} />;
  // La place de la setlist : sa carte, ou, quand le service a une équipe mais pas de setlist, une carte simple (V4, 07/11/2026).
  const carteSetlist = setlist
    ? <CarteSetlist setlist={setlist} songs={songs} couleur={couleur} boutonsEnTete={!deuxVolets} />
    : (equipe.length > 0 || relireSetlists) && (
      <section className="carte-groupe rounded-2xl px-5 pb-3 pt-4">
        {relireSetlists
          ? <EchecLecture reessayer={relireSetlists} />
          : <p className="text-sm text-muted-foreground">{t(setlistsLues ? "mesServices.pasDeSetlist" : "mesServices.loading")}</p>}
      </section>
    );
  // Côte à côte (dès 680 px de volet, `.service-colonnes`), la setlist est toujours dans la colonne large (la première)
  // et l'équipe dans l'étroite, quel que soit l'ordre du DOM (qui garde, en dessous, l'ordre de la pile).
  const enColonne = (large: boolean, carte: React.ReactNode) =>
    carte && <div className={cn("min-w-0", large ? "[@container(min-width:680px)]:order-1" : "[@container(min-width:680px)]:order-2")}>{carte}</div>;

  // En deux volets, `DeuxVolets` pose déjà la marge basse (pb-6) : pas de seconde (lot CD, T4b).
  return (
    <div className={cn("service-detail space-y-4", !deuxVolets && "px-[var(--marge-page)] pb-10 pt-3")}>
      {!deuxVolets && <Retour href="/mes-services">{t("mesServices.title")}</Retour>}

      <header className="flex items-start gap-4">
        <Tile color={couleur} big={jour.getDate()} small={mois} size="lg" className="h-14 w-14 rounded-xl [&>span:first-child]:text-2xl [&>span:first-child]:leading-none" />
        <div className="min-w-0 flex-1">
          <p className="svc-ink text-sm font-semibold" style={{ "--svc": couleur } as React.CSSProperties}>{nomDuService(s.service, t)}</p>
          <Titre className={cn("font-bold leading-tight tracking-tight", deuxVolets ? "text-xl" : "text-xl md:text-2xl")}>{dateLongue(s.date, i18n.language)}</Titre>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            {quand && <span className="text-sm text-muted-foreground">{quand}</span>}
            <Roles s={s} />
          </div>
          <HeureLieu s={s} />
        </div>
      </header>

      {repetitions.map((r) => (
        <article key={`${r.date}|${r.service}`} className="carte-groupe flex items-center gap-3.5 rounded-2xl px-4 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
            <Clock className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">{nomDuService(r.service, t)}</p>
            <p className="text-base font-bold">{dateLongue(r.date, i18n.language)}{r.time && ` · ${r.time}`}</p>
            {r.location && <p className="inline-flex items-center gap-1 text-sm"><MapPin className="h-3.5 w-3.5" aria-hidden />{r.location}</p>}
          </div>
          <Roles s={r} />
        </article>
      ))}

      {(carteEquipe || carteSetlist) && (
        <div className="service-colonnes grid items-start gap-4">
          {deuxVolets
            ? <>{enColonne(true, carteSetlist)}{enColonne(false, carteEquipe)}</>
            : <>{enColonne(false, carteEquipe)}{enColonne(true, carteSetlist)}</>}
        </div>
      )}
    </div>
  );
}

/** La setlist liée : titre, présidence, chants numérotés avec leur tonalité, « Ouvrir » et
 *  « Mode louange » (bouton plein à la couleur du service). Au téléphone, les boutons d'abord. */
function CarteSetlist({ setlist, songs, couleur, boutonsEnTete }: {
  setlist: FSSetlist;
  songs: Record<string, SongIndexEntry>;
  couleur: string;
  boutonsEnTete: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  const boutons = (
    <div className="flex flex-wrap gap-2 [&>a]:flex-[1_1_136px] [&>a]:justify-center">
      <Link href={`/setlists/${setlist.id}`} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground transition-transform duration-150 active:scale-[.97]">
        <ListMusic className="h-4 w-4" aria-hidden />
        {t("planning.accueil.ouvrir")}
      </Link>
      <LienJouer
        setlistId={setlist.id}
        ancien={`/setlists/${setlist.id}?louange=1`}
        className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white transition-transform duration-150 active:scale-[.97]"
        style={{ background: serviceButtonFill(couleur) }}
      />
    </div>
  );
  return (
    <section aria-labelledby={id} className="carte-groupe space-y-3 rounded-2xl px-5 pb-4 pt-4">
      <div>
        <h2 id={id} className="text-sm font-semibold text-muted-foreground">{t("planning.accueil.setlistDuService")}</h2>
        <p className="text-lg font-bold leading-snug">{setlist.title}</p>
        {setlist.leader && <p className="text-sm text-muted-foreground">{t("planning.accueil.presidence", { nom: setlist.leader })}</p>}
      </div>
      {boutonsEnTete && boutons}
      <ol>
        {setlist.items.filter((it) => it.type !== "transition").map((it, i) => {
          const song = songs[it.songSlug];
          const fusion = it.type === "fusion" && !!it.fusionSongs;
          const titre = fusion ? it.fusionSongs!.map((f) => songs[f.songSlug]?.title ?? f.songSlug).join(" / ") : (song?.title ?? it.songSlug);
          const tonalite = it.keyOverride ?? song?.originalKey;
          return (
            <li key={it.position} className="flex min-h-12 items-center gap-3 border-t border-border/70 py-1.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1">
                {fusion
                  ? <span className="block truncate text-base font-semibold">{titre}</span>
                  : <Link href={lienPartition(it.songSlug, tonalite ?? null)} className={cn("block rounded-sm text-base font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", TOUCHER_44)}><span className="block truncate">{titre}</span></Link>}
                {!fusion && song?.artist && <span className="block truncate text-sm text-muted-foreground">{song.artist}</span>}
              </span>
              {!fusion && tonalite && <KeyPill tonalite={tonalite} langue={song?.language === "zh" ? "zh" : "fr"} />}
            </li>
          );
        })}
      </ol>
      {!boutonsEnTete && boutons}
    </section>
  );
}

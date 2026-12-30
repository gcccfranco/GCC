"use client";

// Mes services (lot U4 bis, B4, docs/spec-pages-en-grand.md, Q7 ; planches `mes-services-*`) :
// la section lit tout une fois (plannings, petits déj, setlists, index des chants) et la liste
// vit ici, dans le layout de `/mes-services` (Q2). En grand, la liste à gauche, le service à
// droite (la page `/mes-services/[date]`), ou le premier de la liste sur son adresse (Q3) ; sans
// aucun service, la liste seule dans la colonne de 720 px (`--colonne-liste`) (règle de largeur du 25/10/2026, B4b).
// Un volet : la liste, puis le service en page.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Lock, UserPen } from "lucide-react";
import { Impasse } from "@/components/layout/Impasse";
import { DeuxVolets } from "@/components/layout/DeuxVolets";
import { EnTetePage } from "@/components/layout/EnTetePage";
import { useDeuxVolets } from "@/hooks/useDeuxVolets";
import { chargerIndexChants } from "@/hooks/useSongsIndex";
import { useAujourdhui } from "@/hooks/useAujourdhui";
import { useRelue } from "@/components/navigation2/accueil/useRelue";
import { useProfile } from "@/lib/firebase/users";
import { getSetlists } from "@/lib/firebase/setlists";
import type { FSSetlist } from "@/types/setList";
import { datesServies, loadPlanningData, type PlanningData } from "@/lib/planning/names";
import { setlistDuService } from "@/lib/planning/accueil";
import { grouperServices, serviceDeLAdresse, cleDuService } from "@/lib/planning/mesServices";
import { canSeeSetlist } from "@/lib/access";
import { BACK_OFFICE } from "@/lib/backOffice";
import { lirePetitDej } from "@/lib/petitdej/lignes";
import { servicesDuCompte, servicesPetitDejDuCompte } from "@/lib/petitdej/services";
import type { LignePetitDej } from "@/types/petitDej";
import type { SongIndexEntry } from "@/types/song";
import { ListeMesServices, type Onglet } from "./ListeMesServices";
import { DetailService } from "./DetailService";
import { FournirMesServices, type Valeur } from "./contexteMesServices";
import { EcranProfilIllisible } from "@/app/setlists/_components/EcransAccesListe";
import { NAVIGATION_2 } from "@/lib/navigation2";
import { MesDatesNav2 } from "@/components/navigation2/MesDates";

const AUCUNE: FSSetlist[] = [];

/** La date de l'adresse (`/mes-services/2026-10-18`), ou rien sur la liste. */
function dateDeLAdresse(chemin: string): string | undefined {
  return chemin.match(/^\/mes-services\/([^/]+)/)?.[1];
}

export function SectionMesServices({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { user, profile, loading: authLoading, echec, relire } = useProfile();
  const chemin = usePathname() ?? "/mes-services";
  const requete = useSearchParams();
  const deuxVolets = useDeuxVolets();
  const [data, setData] = useState<PlanningData | null>(null);
  // Un planning ou des inscriptions illisibles ne sont pas « aucun service » : c'est dit, avec « Réessayer ».
  const [illisible, setIllisible] = useState({ planning: false, petitDej: false });
  const [essai, setEssai] = useState(0);
  const relirePlanning = () => setEssai((n) => n + 1);
  const planningIllisible = illisible.planning || illisible.petitDej;
  const setlistsLues = useRelue(user ? user.uid : null, () => getSetlists(true), 10 * 60_000);
  const setlists = setlistsLues.valeur ?? AUCUNE;
  const [songs, setSongs] = useState<Record<string, SongIndexEntry>>({});
  const [onglet, setOnglet] = useState<Onglet>("upcoming");
  // Petits déj rattachés par le compte (U3, Q9) ; null tant qu'ils ne sont pas lus.
  // Coupé, aucune lecture des inscriptions (Q14).
  const [lignesPetitDej, setLignesPetitDej] = useState<LignePetitDej[] | null>(BACK_OFFICE ? null : []);
  const aujourdhui = useAujourdhui();

  useEffect(() => {
    let vivant = true;
    const noter = (quoi: "planning" | "petitDej", rate: boolean) => { if (vivant) setIllisible((i) => ({ ...i, [quoi]: rate })); };
    loadPlanningData().then((d) => { if (vivant) setData(d); noter("planning", !!d.incomplet); }, () => noter("planning", true));
    // Même lecture que loadPlanningData (cache partagé) ; en échec, aucune ligne.
    if (BACK_OFFICE) {
      lirePetitDej().then(
        (l) => { if (vivant) setLignesPetitDej(l); noter("petitDej", false); },
        () => { if (vivant) setLignesPetitDej((l) => l ?? []); noter("petitDej", true); },
      );
    }
    return () => { vivant = false; };
  }, [essai]);

  useEffect(() => {
    if (!planningIllisible) return;
    const enLigne = () => setEssai((n) => n + 1);
    window.addEventListener("online", enLigne);
    return () => window.removeEventListener("online", enLigne);
  }, [planningIllisible]);

  useEffect(() => {
    chargerIndexChants()
      .then((index) => setSongs(Object.fromEntries(index.map((s) => [s.slug, s]))))
      .catch(() => {});
  }, []);

  const services = useMemo(() => {
    if (!data || !user || !profile) return [];
    return grouperServices(servicesDuCompte(data, lignesPetitDej ?? [], user.uid, profile.planningName ?? ""));
  }, [data, user, profile, lignesPetitDej]);

  const affiches = useMemo(
    () => onglet === "upcoming"
      ? services.filter((e) => e.date >= aujourdhui)
      : services.filter((e) => e.date < aujourdhui).reverse(),
    [services, onglet, aujourdhui],
  );

  const valeur = useMemo<Valeur | null>(() => {
    if (!data || !user) return null;
    // Lot AO (F1) : la setlist d'une date où l'on sert se lit même sans équipe.
    const dates = datesServies(data, profile?.planningName ?? "");
    const lisibles = setlists.filter((s) => canSeeSetlist(user, profile, s, dates));
    return {
      services,
      aujourdhui,
      planning: data,
      songs,
      monNom: profile?.planningName ?? "",
      setlistDe: (s) => setlistDuService(lisibles, s),
      setlistsLues: setlistsLues.valeur !== null,
      relireSetlists: setlistsLues.echec ? setlistsLues.relire : undefined,
    };
  }, [data, user, profile, setlists, services, aujourdhui, songs, setlistsLues.valeur, setlistsLues.echec, setlistsLues.relire]);

  // Un compte sans nom de planning qui a des lignes voit la page avec ses petits déj (U3, question 4).
  const aDesPetitsDej = !!user && !!lignesPetitDej && servicesPetitDejDuCompte(lignesPetitDej, user.uid, "").length > 0;

  if (authLoading || (profile && !profile.planningName && !lignesPetitDej)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("mesServices.loading")}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3 px-4 text-center">
        <Lock className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{t("mesServices.loginPrompt")}</p>
        <Link href={`/login?from=${chemin}`} className="text-sm text-foreground underline underline-offset-2 hover:text-muted-foreground">
          {t("mesServices.login")}
        </Link>
      </div>
    );
  }

  if (echec && !profile) return <EcranProfilIllisible onReessayer={relire} />;

  if (!profile || (!profile.planningName && !aDesPetitsDej)) {
    return (
      <div className="min-h-screen bg-background">
        <Impasse
          icone={UserPen}
          titre={profile ? t("mesServices.chooseName") : t("mesServices.completeProfile")}
          sortie={{ href: "/profil", label: t("mesServices.myProfile") }}
        />
      </div>
    );
  }

  // Lot AY (E3) : Mes dates, une liste en une colonne et la feuille d'une date ; plus de `DetailService`.
  if (NAVIGATION_2) {
    return (
      <MesDatesNav2
        services={services}
        aujourdhui={aujourdhui}
        planning={data}
        monNom={profile.planningName ?? ""}
        setlistDe={valeur?.setlistDe}
        charge={!!data || planningIllisible}
        relirePlanning={planningIllisible ? relirePlanning : undefined}
        relireSetlists={valeur?.relireSetlists}
      />
    );
  }

  // Le service choisi : celui de l'adresse, ou en grand le premier de la liste (Q3).
  const date = dateDeLAdresse(chemin);
  const nom = profile.planningName || `${profile.firstName} ${profile.lastName}`.trim();
  const aVenir = services.filter((e) => e.date >= aujourdhui).length;
  const choisi = date ? serviceDeLAdresse(services, date, requete.get("service"), requete.get("moment"), requete.get("seance")) : affiches[0];
  const liste = (
    <ListeMesServices
      services={services}
      affiches={affiches}
      charge={!!data || planningIllisible}
      relire={planningIllisible ? relirePlanning : undefined}
      onglet={onglet}
      setOnglet={setOnglet}
      aujourdhui={aujourdhui}
      actif={choisi ? cleDuService(choisi) : undefined}
      setlistDe={valeur?.setlistDe}
      seule={deuxVolets && !affiches[0] && !date}
    />
  );

  // Agencement v18 (A11, R1 à R3) : l'en-tête au-dessus des deux volets, partout où la liste
  // paraît ; en un volet, un service en page n'a que son retour « ‹ Mes services » (R8).
  const avecEnTete = deuxVolets || !date;

  return (
    <div className="relative">
      {avecEnTete && (
        <EnTetePage
          titre={t("mesServices.title")}
          // Une ligne : la phrase se coupe par « … », jamais « n à venir » qui la suit (A11).
          sousTitre={
            <span className="flex min-w-0">
              <span className="truncate">{t("mesServices.subtitle", { name: nom })}</span>
              {aVenir > 0 && <span className="shrink-0 whitespace-pre">{` · ${t("mesServices.upcomingCount", { count: aVenir })}`}</span>}
            </span>
          }
        />
      )}
      <FournirMesServices value={valeur}>
        <DeuxVolets
          racine="/mes-services"
          largeurListe={400}
          colonneSeule={!affiches[0]}
          groupeSeule={false}
          liste={liste}
          premier={valeur && affiches[0] ? <DetailService s={affiches[0]} /> : null}
        >
          {valeur ? children : null}
        </DeuxVolets>
      </FournirMesServices>
    </div>
  );
}

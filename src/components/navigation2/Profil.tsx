"use client";

// Profil de la Navigation 2.0 (lot AY, N2 ; spec-navigation-2.md § 3.2), à l'adresse de « Moi » (`/moi`), ouvert par
// le cercle de l'en-tête. Rien ne disparaît : la carte du compte (« Modifier » → `/profil`), Mon église (Mes dates, Mes
// absences, Mes tâches, Mes équipes, Mes présidences, Mes droits), Mes applis (GCC Louange aux musiciens, Back-Office
// aux responsables), Réglages (Notifications, Langue, Apparence), Aide (Guide, Revoir la visite, Ton avis, Signaler un
// problème), Notifier et Admin (interrupteur `BACK_OFFICE` coupé, comme `/moi`), Se déconnecter.
import { useMemo, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import {
  BookOpen, CalendarCheck, CalendarOff, ChevronDown, Globe, LifeBuoy, ListChecks, LogOut, Megaphone, MessageSquareHeart,
  Moon, Music, Network, RotateCcw, ShieldCheck, TriangleAlert,
} from "lucide-react";
import { useDisposition } from "@/hooks/useDisposition";
import { CarteCompte } from "@/components/moi/CarteCompte";
import { CarteCeQueTuPeuxFaire } from "@/components/moi/CartesAcces";
import { ReglagesNotifications } from "@/components/moi/ReglagesNotifications";
import { useServicesAVenir } from "@/components/moi/Apercus";
import { MesPresidences } from "@/components/stats/MesPresidences";
import { EnTetePage } from "@/components/layout/EnTetePage";
import { Group, GroupRow } from "@/components/ui/group";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { ouvrirVisite } from "@/components/onboarding/Accueil";
import { ReportDialog } from "@/components/report/ReportDialog";
import { useARemplir } from "@/components/navigation2/useARemplir";
import { useSetLanguage } from "@/lib/I18nProvider";
import { useAuth, logOut } from "@/lib/firebase/auth";
import { useProfile } from "@/lib/firebase/users";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { audiencesNotifiables, entreesBackOffice, equipesDesTaches, estResponsable, isAdminUser } from "@/lib/access";
import { adresseApp, marquerDepuisGcc } from "@/lib/musiciens/retrait";
import { compter } from "@/lib/usage";
import { BACK_OFFICE } from "@/lib/backOffice";

const CARTE = "carte-groupe rounded-2xl px-4 py-1.5";
const SECTION = "carte-groupe rounded-2xl px-4 pb-1.5 pt-3";

/** L'adresse du Back-Office depuis l'app (§ 2.3) : le même site tant que l'app à part n'a pas d'hôte. Quand elle en
 *  aura un, seule cette fonction change (sur le modèle d'`adresseApp`). */
export function adresseBackOffice(chemin: string): string {
  return chemin;
}

/** iPhone et iPad, GCC installée : seul iOS expose `navigator.standalone` (comme `JouerDansApp`). */
function appleInstallee() {
  return typeof navigator !== "undefined" && (navigator as { standalone?: boolean }).standalone === true;
}

export function ProfilNav2() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { profile } = useProfile();
  const { resolvedTheme, setTheme } = useTheme();
  const setLanguage = useSetLanguage();
  const disposition = useDisposition();
  const acces = useAccesHarmonie();
  const aRemplir = useARemplir();
  const { aVenir, chargement: servicesEnCours, erreur: servicesEnErreur } = useServicesAVenir();
  const [aide, setAide] = useState(false);
  const [signaler, setSignaler] = useState(false);
  const [feuilleApp, setFeuilleApp] = useState<string | null>(null);

  const isZh = i18n.language === "zh-CN";
  const dark = resolvedTheme === "dark";
  const admin = isAdminUser(user);
  const canNotify = admin || audiencesNotifiables(profile).length > 0;
  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
  const equipes = useMemo(() => equipesDesTaches(user, profile), [user, profile]);
  const responsable = estResponsable(user, profile);
  const backOffice = BACK_OFFICE && entreesBackOffice(user, profile).length > 0;
  const musicien = !acces.chargement && acces.musicien;
  const nARemplir = aRemplir?.length ?? 0;

  // V6 (§ 2.3) : vers une autre adresse seulement, et sur iPhone et iPad installés, la feuille « Ouvre … depuis ton
  // écran d'accueil » ; ailleurs, le lien. Sur le même site (aujourd'hui), le lien simple.
  const versApp = (nom: string, adresse: string, chemin: string) => (e: MouseEvent) => {
    if (adresse === chemin) {
      if (chemin === "/musiciens/") marquerDepuisGcc();
      return;
    }
    e.preventDefault();
    if (appleInstallee()) setFeuilleApp(nom);
    else window.location.assign(adresse);
  };
  const adresseLouange = typeof window === "undefined" ? "/musiciens/" : adresseApp("/musiciens/");
  const adresseBO = adresseBackOffice("/back-office");

  const monEglise = (
    <section aria-label={t("nav2.monEglise")} className={SECTION}>
      <Group title={t("nav2.monEglise")}>
        <GroupRow
          href="/mes-services?depuis=moi"
          leading={<CalendarCheck />}
          trailing={servicesEnCours || servicesEnErreur ? undefined : t("mesServices.upcomingCount", { count: aVenir.length })}
          chevron
        >
          {t("nav2.mesDates")}
        </GroupRow>
        <GroupRow href="/profil#absences" leading={<CalendarOff />} chevron>{t("nav2.mesAbsences")}</GroupRow>
        {BACK_OFFICE && equipes.length > 0 && user && (
          <GroupRow href="/taches" leading={<ListChecks />} chevron>{t("nav2.mesTaches")}</GroupRow>
        )}
        {BACK_OFFICE && <GroupRow href="/equipes" leading={<Network />} chevron>{t("nav2.mesEquipes")}</GroupRow>}
      </Group>
    </section>
  );

  const mesApplis = (musicien || backOffice) && (
    <section data-testid="mes-applis" aria-label={t("nav2.mesApplis")} className={SECTION}>
      <Group title={t("nav2.mesApplis")}>
        {musicien && (
          // Le toucher est sur le lien entier : sur son seul texte, un toucher à côté des mots passait à côté (D1).
          <GroupRow href={adresseLouange} onClick={versApp("GCC Louange", adresseLouange, "/musiciens/")} leading={<Music />} chevron>GCC Louange</GroupRow>
        )}
        {backOffice && (
          <GroupRow
            href={adresseBO}
            leading={<ShieldCheck />}
            trailing={nARemplir > 0 ? (
              <span data-testid="badge-a-remplir" className="rounded-full bg-destructive px-[7px] py-px text-xs font-bold text-destructive-foreground">
                {nARemplir}
              </span>
            ) : undefined}
            chevron
          >
            <span className="block">{t("nav2.backOffice")}</span>
            {nARemplir > 0 && <span className="block text-sm text-muted-foreground">{t("nav2.aRemplir.texte", { count: nARemplir })}</span>}
          </GroupRow>
        )}
      </Group>
    </section>
  );

  const reglages = (
    <section aria-label={t("nav2.reglages")} className={SECTION}>
      <Group title={t("nav2.reglages")}>
        {profile && <ReglagesNotifications feuille={disposition === "telephone"} />}
        <GroupRow leading={<Globe />} onClick={() => setLanguage(isZh ? "fr" : "zh-CN")} trailing={isZh ? "中文" : t("moi.french")}>
          {t("moi.language")}
        </GroupRow>
        <GroupRow leading={<Moon />} onClick={() => { compter("cmd.general.theme"); setTheme(dark ? "light" : "dark"); }} trailing={dark ? t("moi.dark") : t("moi.light")}>
          {t("nav2.apparence")}
        </GroupRow>
      </Group>
    </section>
  );

  const aideBloc = (
    <Group className={CARTE}>
      <button
        type="button"
        aria-expanded={aide}
        onClick={() => setAide((v) => !v)}
        className="group-row relative -mx-3 flex min-h-[52px] w-[calc(100%+1.5rem)] cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-base text-foreground transition-colors duration-150 active:bg-secondary/70"
      >
        <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground/80 [&_svg]:h-4 [&_svg]:w-4"><LifeBuoy /></span>
        <span className="min-w-0 flex-1">{t("nav2.aide")}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform duration-150 ${aide ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {aide && (
        <>
          <GroupRow href="/guide" leading={<BookOpen />} chevron>{t("common.header.guide")}</GroupRow>
          <GroupRow onClick={ouvrirVisite} leading={<RotateCcw />}>{t("accueil.revoir")}</GroupRow>
          <GroupRow href="/questionnaire" leading={<MessageSquareHeart />} chevron>{t("survey.title")}</GroupRow>
          <GroupRow onClick={() => setSignaler(true)} leading={<TriangleAlert />}>{t("common.report")}</GroupRow>
        </>
      )}
    </Group>
  );

  // Interrupteur du back-office coupé (en ligne aujourd'hui) : Notifier et Admin restent ici, comme sur `/moi`.
  const notifierAdmin = !BACK_OFFICE && (canNotify || admin) && (
    <Group className={CARTE}>
      {canNotify && <GroupRow href="/notifier" leading={<Megaphone />} chevron>{t("common.header.notify")}</GroupRow>}
      {admin && <GroupRow href="/admin" leading={<ShieldCheck />} chevron>{t("common.header.admin")}</GroupRow>}
    </Group>
  );

  const deconnexion = (
    <Group className={CARTE}>
      <GroupRow onClick={() => logOut()} leading={<LogOut />} destructive>{t("common.header.logout")}</GroupRow>
    </Group>
  );

  const compte = (
    <CarteCompte
      nom={name}
      email={user?.email ?? ""}
      admin={admin}
      planningName={profile?.planningName ?? ""}
      serviceRoles={BACK_OFFICE ? {} : profile?.serviceRoles ?? {}}
    />
  );

  // Téléphone : une colonne ; dès la tablette, le compte, les réglages et la déconnexion à gauche (comme `/moi`).
  const telephone = disposition === "telephone";
  return (
    <div className="relative pb-10">
      <EnTetePage titre={t("nav2.profil")} compte />
      <div className="px-[var(--marge-page)]">
        <div className={telephone ? "space-y-4" : "grid grid-cols-[340px_minmax(0,1fr)] items-start gap-5"}>
          <div className={telephone ? "space-y-4" : "sticky top-[calc(var(--nav-h)+20px)] space-y-4"}>
            {compte}
            {!telephone && <>{reglages}{aideBloc}{notifierAdmin}{deconnexion}</>}
          </div>
          <div className="min-w-0 space-y-4">
            {mesApplis}
            {monEglise}
            <MesPresidences profile={profile} />
            {/* « Mes droits » : à qui gère quelque chose (§ 3.2) ; un serviteur ne le voit pas (N2). */}
            {BACK_OFFICE && responsable && <CarteCeQueTuPeuxFaire profile={profile} admin={admin} />}
          </div>
          {telephone && <>{reglages}{aideBloc}{notifierAdmin}{deconnexion}</>}
        </div>
      </div>
      <ReportDialog open={signaler} onClose={() => setSignaler(false)} kind="site" />
      <Drawer open={!!feuilleApp} onOpenChange={(o) => { if (!o) setFeuilleApp(null); }}>
        <DrawerContent className="md:mx-auto md:max-w-md">
          <div className="flex flex-col items-center gap-3 px-5 pb-8 pt-4 text-center">
            <DrawerTitle className="text-lg font-semibold text-foreground">{t("nav2.ouvreDepuis", { app: feuilleApp ?? "" })}</DrawerTitle>
            <DrawerDescription className="text-sm text-muted-foreground">{t("nav2.ouvreDepuisTexte")}</DrawerDescription>
            <button type="button" onClick={() => setFeuilleApp(null)} className="mt-1 h-11 w-full max-w-xs rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {t("appMusiciens.ok")}
            </button>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

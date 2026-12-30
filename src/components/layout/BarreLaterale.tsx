"use client";

// Barre latérale (lot U4, docs/spec-navigation-grand-ecran.md) : sur ordinateur, elle remplace
// la barre du haut et celle du bas. Montée partout, montrée par le CSS seul (`.barre-laterale`,
// bloc « Lot U4 » de globals.css) : la disposition ne se décide jamais par l'agent utilisateur,
// et rien ne saute au chargement. Mêmes entrées que la barre du bas (`entreesBarre`).
// Réductible en icônes (N3) : le choix est retenu par appareil (`barreLateralePref`), et c'est
// encore le CSS qui l'applique, d'après `<html data-barre="reduite">`.
// Tablette en paysage (N4) : réduite toujours (CSS) ; « Déplier » pose la barre dépliée
// PAR-DESSUS la page (feuille `vaul` par la gauche, sans mise à l'échelle), sur un voile ; elle
// se referme au choix d'une entrée, sur un toucher du voile, par Échap, « Réduire » ou à la
// déconnexion, et ne retient rien.
// Au Back-Office (U6, Q15), l'entrée Messages porte sa pastille (planche
// bo-tableau-de-bord), lue seulement quand la barre est montrée ; réduite, la barre n'en a pas.
import { useEffect, useId, useRef, useState, useSyncExternalStore, type Ref } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import { LogIn, Moon, PanelLeft, PanelLeftClose, Sun } from "lucide-react";
import { Drawer as DrawerPrimitive } from "vaul";
import { useAuth } from "@/lib/firebase/auth";
import { useSetLanguage } from "@/lib/I18nProvider";
import { BACK_OFFICE } from "@/lib/backOffice";
import { entreeBackOffice, entreesBarre, espaceDe, espaceAffiche, estEntreeActive, labelDeSection, listeSetlistsRetenue } from "@/lib/navigation";
import { entreesBackOffice } from "@/lib/access";
import { useProfile } from "@/lib/firebase/users";
import { getBarreReduite, setBarreReduite, suivreBarreReduite } from "@/lib/barreLateralePref";
import { usePastilles } from "@/lib/tableauDeBord/usePastilles";
import { compter } from "@/lib/usage";
import { Cloche } from "@/components/layout/Cloche";
import { MenuCompte, useNomDuMembre } from "@/components/layout/MenuCompte";
import { SelecteurEspace, useFormeAffichee } from "@/components/layout/SelecteurEspace";
import { ReportDialog } from "@/components/report/ReportDialog";
import { Drawer, DrawerOverlay, DrawerPortal, DrawerTitle } from "@/components/ui/drawer";
import { useStandaloneScrollLock } from "@/hooks/useStandaloneScrollLock";
import { hrefOnglet, NAVIGATION_2 } from "@/lib/navigation2";

// Pastille ronde du pied (cloche, langue, thème) : en relief, comme sur la planche.
const PASTILLE =
  "h-9 w-9 shrink-0 rounded-full raised text-foreground/80 hover:text-foreground transition-[color,transform] duration-150 active:scale-[.94] flex items-center justify-center cursor-pointer";
// Bouton « Réduire » / « Déplier » : discret, gris, comme sur la planche.
const BASCULE =
  "shrink-0 items-center justify-center text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors duration-150 cursor-pointer";

/** Les menus du pied s'ouvrent à côté de la barre, à 8 px de son bord. Radix place un menu
 *  par rapport au bouton qui l'ouvre : le décalage se mesure depuis ce bouton, à l'ouverture. */
function useACoteDeLaBarre() {
  const [sideOffset, setSideOffset] = useState(8);
  const mesurer = (e: React.SyntheticEvent<HTMLElement>) => {
    // L'enveloppe est en `display: contents` (pas de boîte) : on mesure le bouton touché.
    const bouton = (e.target as Element).closest("button")?.getBoundingClientRect();
    const barre = e.currentTarget.closest("[data-barre-conteneur]")?.getBoundingClientRect();
    if (bouton && barre) setSideOffset(Math.round(barre.right - bouton.right + 8));
  };
  return { sideOffset, ouvrir: { onPointerDownCapture: mesurer, onKeyDownCapture: mesurer } };
}

/** Tablette en paysage : la condition du CSS (bloc « Lot U4 » de globals.css, Q1), jamais l'agent utilisateur. */
const TABLETTE_PAYSAGE = "(pointer: coarse) and (orientation: landscape) and (min-width: 1024px)";
const suivreTablette = (changement: () => void) => {
  const m = window.matchMedia(TABLETTE_PAYSAGE);
  m.addEventListener("change", changement);
  return () => m.removeEventListener("change", changement);
};
function useTablettePaysage() {
  return useSyncExternalStore(suivreTablette, () => window.matchMedia(TABLETTE_PAYSAGE).matches, () => false);
}
/** La barre est montrée (ordinateur, ou tablette en paysage) : mêmes conditions que le CSS. */
const BARRE_MONTREE = `(pointer: fine) and (min-width: 1024px), ${TABLETTE_PAYSAGE}`;
const suivreBarreMontree = (changement: () => void) => {
  const m = window.matchMedia(BARRE_MONTREE);
  m.addEventListener("change", changement);
  return () => m.removeEventListener("change", changement);
};
export function useBarreMontree() {
  return useSyncExternalStore(suivreBarreMontree, () => window.matchMedia(BARRE_MONTREE).matches, () => false);
}
const rienASuivre = () => () => {};

export function BarreLaterale() {
  const { t } = useTranslation();
  const pathname = usePathname() || "";
  const { user } = useAuth();
  const { profile } = useProfile();
  const tablette = useTablettePaysage();
  // Pastilles (Q15) : lues une fois ici pour les deux barres (fixe et par-dessus), et
  // seulement au Back-Office, la barre montrée — pas sur un téléphone où elle est cachée.
  const montree = useBarreMontree();
  const auBackOffice = BACK_OFFICE && !!user && espaceDe(pathname) === "back-office";
  const comptes = usePastilles(montree && auBackOffice ? entreesBackOffice(user, profile) : []);
  const pastilles: Record<string, number> = {
    [entreeBackOffice("messages").href]: comptes.messages ?? 0,
    [entreeBackOffice("afaire").href]: comptes.afaire ?? 0,
  };
  // Lus hors de React, sans effet : monté (le thème ne se lit que dans le navigateur) et
  // réduite (pour les infobulles seulement ; la mise en page, elle, suit le CSS dès l'en-tête).
  const mounted = useSyncExternalStore(rienASuivre, () => true, () => false);
  const reduite = useSyncExternalStore(suivreBarreReduite, getBarreReduite, () => false);
  // Tablette en paysage : la barre dépliée par-dessus la page, ouverte à la demande. Elle est
  // ouverte SUR une page et pour un compte : une page choisie (entrée, logo, menu « Compte ») ou
  // la déconnexion la referme.
  const ici = `${user?.uid ?? ""}|${pathname}`;
  const [ouverteSur, setOuverteSur] = useState<string | null>(null);
  // Quittée, la page oublie sa barre : y revenir (Précédent) ne la rouvre pas.
  if (ouverteSur !== null && ouverteSur !== ici) setOuverteSur(null);
  const ouverte = ouverteSur === ici;
  const setOuverte = (v: boolean) => setOuverteSur(v ? ici : null);
  const deplierRef = useRef<HTMLButtonElement>(null);
  // « Signaler un problème » depuis la barre par-dessus : elle se referme d'abord, le formulaire
  // s'ouvre une fois qu'elle est partie (sous son calque modal, il ne recevait ni toucher ni focus).
  const signalerApres = useRef(false);
  const [signaler, setSignaler] = useState(false);
  useStandaloneScrollLock(ouverte);
  // L'iPad tourné (debout, plus de barre latérale) la referme aussi.
  useEffect(() => suivreTablette(() => setOuverteSur(null)), []);

  return (
    <>
      <div
        data-testid="barre-laterale"
        data-barre-conteneur
        className="barre-laterale print:hidden fixed inset-y-0 left-0 z-40 w-[var(--barre-laterale)] flex-col gap-3.5 overflow-y-auto px-3.5 pb-3.5 pt-[calc(18px+var(--sat))]"
      >
        <ContenuBarre
          mounted={mounted}
          enIcones={reduite || tablette}
          onReduire={() => setBarreReduite(true)}
          onDeplier={() => (tablette ? setOuverte(true) : setBarreReduite(false))}
          deplierRef={deplierRef}
          pastilles={pastilles}
        />
      </div>
      {/* Q11, Q12 : plan 50, voile à 35 %, glissé depuis la gauche (fondu en mouvement réduit,
          globals.css) ; la page dessous ne bouge pas (pas de mise à l'échelle). */}
      <Drawer direction="left" shouldScaleBackground={false} open={ouverte} onOpenChange={setOuverte}>
        <DrawerPortal>
          <DrawerOverlay data-testid="voile-barre" className="print:hidden" />
          <DrawerPrimitive.Content
            data-testid="barre-par-dessus"
            data-barre-conteneur
            aria-describedby={undefined}
            // Le focus revient sur « Déplier » (sans `Trigger`, Radix ne saurait où le rendre),
            // sauf si « Signaler » attend que la barre soit partie : c'est maintenant.
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              if (signalerApres.current) {
                signalerApres.current = false;
                setSignaler(true);
              } else deplierRef.current?.focus();
            }}
            className="barre-par-dessus print:hidden fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col gap-3.5 overflow-y-auto px-3.5 pb-3.5 pt-[calc(18px+var(--sat))] outline-none"
          >
            <DrawerTitle className="sr-only">{t("common.aria.navigationPrincipale")}</DrawerTitle>
            <ContenuBarre
              parDessus
              mounted={mounted}
              enIcones={false}
              pastilles={pastilles}
              onReduire={() => setOuverte(false)}
              onChoix={() => setOuverte(false)}
              onSignaler={() => {
                signalerApres.current = true;
                setOuverte(false);
              }}
            />
          </DrawerPrimitive.Content>
        </DrawerPortal>
      </Drawer>
      {signaler &&
        createPortal(
          <ReportDialog
            open
            kind="site"
            onClose={() => {
              setSignaler(false);
              // Après le démontage : tant que la fenêtre est là, son piège à focus le reprendrait.
              setTimeout(() => deplierRef.current?.focus(), 0);
            }}
          />,
          document.body,
        )}
    </>
  );
}

/** Le contenu de la barre : dans la barre fixe (dépliée, ou réduite par le CSS) et, sur la
 *  tablette en paysage, dans la barre dépliée par-dessus la page (`parDessus`). */
function ContenuBarre({
  mounted,
  parDessus = false,
  enIcones,
  onReduire,
  onDeplier,
  onChoix,
  onSignaler,
  deplierRef,
  pastilles,
}: {
  mounted: boolean;
  parDessus?: boolean;
  /** Barre réduite : les noms passent en infobulle. */
  enIcones: boolean;
  onReduire: () => void;
  onDeplier?: () => void;
  /** Une entrée ou le logo touché (barre par-dessus : elle se referme). */
  onChoix?: () => void;
  /** « Signaler un problème » du menu « Compte » (barre par-dessus, voir `MenuCompte`). */
  onSignaler?: () => void;
  deplierRef?: Ref<HTMLButtonElement>;
  /** Pastille de chaque entrée, par adresse (Back-Office, Q15) ; 0 ou absente = aucune. */
  pastilles: Record<string, number>;
}) {
  const { t, i18n } = useTranslation();
  const pathname = usePathname() || "";
  const { user, loading, probablementConnecte } = useAuth();
  // Lot CH (C1, C2, C6) : la marque « était connecté » fait dessiner la forme du membre pendant l'attente,
  // et les entrées du Back-Office que le profil avait données.
  const forme = useFormeAffichee();
  const attente = loading && probablementConnecte;
  const musicien = forme.musiciens.length > 0;
  const label = t(labelDeSection(pathname, musicien));
  // Navigation 2.0, hors du Back-Office (qui garde sa barre d'aujourd'hui, § 2.3).
  const nav2 = NAVIGATION_2 && espaceDe(pathname) !== "back-office";
  const { resolvedTheme, setTheme } = useTheme();
  const dark = mounted && resolvedTheme === "dark";
  const setLanguage = useSetLanguage();
  const isZh = i18n.language === "zh-CN";
  const { displayName, initial, planningName } = useNomDuMembre();
  const compte = useACoteDeLaBarre();
  const cloche = useACoteDeLaBarre();
  const idPastille = useId();
  // Back-office coupé (lot 18) : la section Évènements n'est pas en ligne. Au Back-Office (U6),
  // les entrées que donnent les droits (`entreesBackOffice`).
  const entrees = loading && !attente
    ? []
    : entreesBarre(espaceAffiche(pathname, { musicien }), { connecte: !!user || attente, backOffice: BACK_OFFICE, permises: forme.entrees, musiciens: forme.musiciens });
  // Sur une setlist, « Setlists » rouvre la liste filtrée qu'on a quittée (U5, Q7).
  const listeSetlists = useSyncExternalStore(rienASuivre, listeSetlistsRetenue, () => "/setlists");

  // Barre réduite (B13, décision déléguée CI-17) : la langue et le thème d'un membre y figurent aussi, en colonne ;
  // en barre dépliée, la langue et le thème sont dans la rangée du pied (R2, 21/11/2026).
  const langue = (classe = "") => (
    <button
      onClick={() => setLanguage(isZh ? "fr" : "zh-CN")}
      aria-label={isZh ? "Changer en français" : "切换为中文"}
      className={`${PASTILLE} text-xs font-bold ${classe}`}
    >
      {isZh ? "中文" : "FR"}
    </button>
  );

  const theme = (
    <button
      onClick={() => { compter("cmd.general.theme"); setTheme(dark ? "light" : "dark"); }}
      aria-label={dark ? t("common.aria.modeClair") : t("common.aria.modeSombre")}
      className={PASTILLE}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );

  return (
    <>
      {/* Logo et label contextuel (comportement gelé : contextuel, rouge du logo, en fondu),
          puis « Réduire » ; barre réduite : le logo seul. */}
      <div className="flex items-center gap-1">
        <Link href={nav2 ? "/accueil" : user || attente ? "/planning" : "/songs"} onClick={onChoix} className="relative flex min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-0.5 after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']">
          <span className="relative h-[30px] w-[30px] shrink-0 overflow-hidden rounded-full">
            <Image src="/logo.png" alt="GCC Logo" fill sizes="30px" className="object-contain" priority />
          </span>
          <span className="barre-texte whitespace-nowrap text-lg font-bold tracking-[-0.01em] text-foreground">
            GCC{" "}
            {/* Navigation 2.0 (V3, Timothée 12/12) : le logo suivi de « GCC », sans label de section. */}
            {!nav2 && (
              <span key={label} data-testid="label-section" className="text-brand animate-in fade-in duration-150">
                {label}
              </span>
            )}
          </span>
        </Link>
        <button
          type="button"
          onClick={onReduire}
          aria-label={t("common.aria.reduireBarre")}
          title={t("common.aria.reduireBarre")}
          className={`barre-si-depliee ml-auto flex h-8 w-8 rounded-[9px] ${BASCULE}`}
        >
          <PanelLeftClose className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {/* Place du sélecteur App ↔ Back-Office (U4) : remplie pour les responsables (U6), vide sinon.
          Navigation 2.0 : plus de sélecteur, le Profil a « Mes applis » (§ 3.2). */}
      {!nav2 && (<>
      <div data-testid="place-selecteur" className="barre-si-depliee empty:hidden">
        <SelecteurEspace pleineLargeur onChoix={onChoix} />
      </div>
      {/* BO-G, 10 : barre réduite, le même interrupteur en deux icônes (le CSS ne le montre que réduite). */}
      <SelecteurEspace compact />
      </>)}

      <nav aria-label={t("common.aria.navigationPrincipale")} className={`flex flex-col gap-0.5${enIcones ? " w-full" : ""}`}>
        {entrees.map((entree) => {
          const { href, cle, Icone } = entree;
          const active = estEntreeActive(entree, pathname);
          const n = forme.retenue ? 0 : (pastilles[href] ?? 0);
          return (
            <Link
              key={href}
              href={href === "/setlists" && pathname.startsWith("/setlists/") ? listeSetlists : nav2 ? hrefOnglet(href) : href}
              aria-current={active ? "page" : undefined}
              aria-label={t(cle)}
              aria-describedby={n > 0 ? `${idPastille}-${cle}` : undefined}
              title={enIcones ? t(cle) : undefined}
              onClick={onChoix}
              className={`barre-entree relative flex items-center gap-3 rounded-xl px-3 py-[9px] text-base font-semibold transition-colors duration-150 ${
                active ? "bg-primary text-primary-foreground" : "text-foreground/85 hover:bg-foreground/5"
              }${enIcones ? " !h-auto !min-h-11 !w-full flex-col !gap-0.5 !px-0 !py-1" : ""}`}
            >
              <Icone className="h-5 w-5 shrink-0" strokeWidth={active ? 2.1 : 1.9} aria-hidden />
              <span className="barre-texte">{t(cle)}</span>
              {/* B13 : barre réduite, le même nom sous l'icône (le `barre-texte` ci-dessus y est masqué par le CSS). */}
              {enIcones && <span aria-hidden className="-mx-2 -mt-[3px] line-clamp-2 block w-[calc(100%+16px)] pt-[3px] text-center text-[11px] font-semibold leading-[11px] tracking-[-0.01em]">{t(cle)}</span>}
              {n > 0 && (
                // Le nom de l'entrée (aria-label) le tait : la pastille le dit en description.
                <span
                  data-testid="pastille"
                  id={`${idPastille}-${cle}`}
                  className={`barre-pastille ml-auto rounded-full px-[7px] py-px text-xs font-bold ${
                    active ? "bg-primary-foreground text-primary" : "bg-destructive text-destructive-foreground"
                  }`}
                >
                  {n}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {!parDessus && (
        <button
          ref={deplierRef}
          type="button"
          onClick={onDeplier}
          aria-label={t("common.aria.deplierBarre")}
          title={t("common.aria.deplierBarre")}
          className={`barre-si-reduite h-11 w-11 rounded-xl ${BASCULE}`}
        >
          <PanelLeft className="h-5 w-5" aria-hidden />
        </button>
      )}

      {/* Navigation 2.0 : ni compte, ni cloche, ni langue, ni thème au pied ; la cloche et le cercle sont dans l'en-tête
          des pages, la langue et le thème au Profil. Le Back-Office garde le sien (Mes applis y mène). */}
      {!nav2 && <div data-testid="pied-barre" className="barre-pied barre-laterale-filet mt-auto flex items-center gap-2 border-t px-1.5 pt-2">
        {attente && (
          // Forme du membre, sans le compte ni les droits : avatar, nom, cloche et langue gardent leur place.
          <>
            <span aria-hidden className="barre-fin h-8 w-8 shrink-0 rounded-full bg-secondary" />
            <div aria-hidden className="barre-si-depliee min-w-0 flex-1" />
            <div aria-hidden className="flex shrink-0 gap-1.5">
              <span className={`${PASTILLE} pointer-events-none`} />
              <span className={`${PASTILLE} barre-si-depliee pointer-events-none`} />
              <span className={`${PASTILLE} barre-si-depliee pointer-events-none`} />
            </div>
          </>
        )}
        {!loading &&
          (user ? (
            <>
              <span className="contents" {...compte.ouvrir}>
                <MenuCompte side="right" align="end" sideOffset={compte.sideOffset} onSignaler={onSignaler}>
                  <button
                    aria-label={t("common.header.account")}
                    title={displayName}
                    className="barre-fin relative h-8 w-8 shrink-0 rounded-full after:absolute after:-inset-1.5 after:content-[''] bg-foreground text-background text-sm font-bold flex items-center justify-center transition-transform duration-150 active:scale-[.94] cursor-pointer"
                  >
                    {initial}
                  </button>
                </MenuCompte>
              </span>
              <div className="barre-si-depliee min-w-0 flex-1 text-sm leading-4">
                <div className="truncate font-bold text-foreground">{displayName}</div>
                {planningName && planningName !== displayName && (
                  <div className="truncate text-muted-foreground">{planningName}</div>
                )}
              </div>
              <div className={`flex shrink-0 gap-1.5${enIcones ? " flex-col items-center" : ""}`}>
                <span className="contents" {...cloche.ouvrir}>
                  <Cloche boutonClassName={PASTILLE} side="right" align="end" sideOffset={cloche.sideOffset} />
                </span>
                {langue(enIcones ? "" : "barre-si-depliee")}
                {theme}
              </div>
            </>
          ) : (
            <>
              {!pathname.startsWith("/login") && !pathname.startsWith("/signup") && (
                <Link
                  href="/login"
                  aria-label={t("common.header.login")}
                  title={enIcones ? t("common.header.login") : undefined}
                  className="barre-connexion h-9 min-w-0 flex-1 rounded-full bg-primary px-3 text-primary-foreground hover:bg-primary/90 transition-[background-color,transform] duration-150 active:scale-[.96] flex items-center justify-center gap-1.5 text-sm font-semibold"
                >
                  <LogIn className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="barre-texte truncate">{t("common.header.login")}</span>
                </Link>
              )}
              {langue()}
              {theme}
            </>
          ))}
      </div>}
    </>
  );
}

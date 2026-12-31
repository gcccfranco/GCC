import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import { PlacePastilles } from "@/components/layout/PlacePastilles";
import { MargeBasRetenue } from "@/components/layout/MargeBasRetenue";
import { RotationEnHaut } from "@/components/layout/RotationEnHaut";
import { BandeHeure } from "@/components/layout/BandeHeure";
import { SCRIPT_FOND_APP } from "@/lib/musiciens/fondApp";
import { I18nProvider } from "@/lib/I18nProvider";
import { Navbar } from "@/components/layout/Navbar";
import { ViewportLecture } from "@/components/layout/ViewportLecture";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { BarreLaterale } from "@/components/layout/BarreLaterale";
import { Accueil } from "@/components/onboarding/Accueil";
import { PageTransition } from "@/components/layout/PageTransition";
import { OuvrirNotification } from "@/components/push/OuvrirNotification";
import { RefusTardif } from "@/components/planning/RefusTardif";
import { UsageCompteur } from "@/components/UsageCompteur";
import { LyricsCopyListener } from "@/components/song/LyricsCopyListener";
import { NotificationsProvider } from "@/components/layout/NotificationsPartagees";
import { ConfirmerProvider } from "@/components/layout/Confirmer";
import { SCRIPT_BARRE_REDUITE } from "@/lib/barreLateralePref";
import { SCRIPT_MARQUE_CONNECTE } from "@/lib/marqueConnecteScript";
import { EnvoiReglagesCompte } from "@/components/musiciens/EnvoiReglagesCompte";
import { NAVIGATION_2, SCRIPT_NAV2 } from "@/lib/navigation2";
import { PorteConnexion } from "@/components/navigation2/PorteConnexion";
import { RetenirNav2 } from "@/components/navigation2/RetenirNav2";
import "./globals.css";

export const metadata: Metadata = {
  title: "GCC",
  description: "Partitions et setlists de louange — église GCC",
  applicationName: "GCC",
  appleWebApp: {
    capable: true,
    title: "GCC",
    // La page s'arrête sous la barre d'état. `black-translucent` la faisait monter
    // jusque sous l'heure (V7, T6), mais iOS pose alors SON propre voile derrière
    // l'heure et la batterie pour les garder lisibles — un flou qu'on ne peut pas
    // retirer, et que Timothée n'a pas voulu (21/09/2026). Repli assumé.
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  // Égale au fond, par schéma : plus de barre orange sur Android ni de saut
  // de luminosité au lancement (audit D5).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning data-nav2={NAVIGATION_2 ? "" : undefined}>
      <head>
        {/* Le manifeste vient de src/app/manifest.ts, que Next lie lui-même :
            aucun lien de manifeste écrit ici (deux manifestes se contredisaient
            jusqu'au 19/09/2026). */}
        <link rel="icon" href="/icon.png" type="image/png" />
        <meta name="mobile-web-app-capable" content="yes" />
        {/* Service worker (public/sw.js) : notifications Web Push (requis sur PWA iOS/Android)
            et cache hors ligne ; rien n'est mis en cache sur un serveur local. */}
        <script dangerouslySetInnerHTML={{ __html: `if('serviceWorker'in navigator){window.addEventListener('load',function(){var s=navigator.serviceWorker;s.addEventListener('controllerchange',function(){if(s.controller)s.controller.postMessage({type:'page-ouverte',chemin:location.pathname})});s.register('/sw.js').catch(function(){})})}` }} />
        {/* Barre latérale réduite sur cet appareil (lot U4, N3) : `data-barre` posé avant le
            premier affichage, sinon la page sauterait de 180 px à chaque chargement. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_BARRE_REDUITE }} />
        {/* Marque « était connecté » (lot CH, C1) : `data-connecte` posé avant le premier affichage,
            pour que le CSS cache l'en-tête des visiteurs pendant que Firebase lit la session. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_MARQUE_CONNECTE }} />
        {NAVIGATION_2 && <script dangerouslySetInnerHTML={{ __html: SCRIPT_NAV2 }} />}
        {/* App Musiciens, bandeau de l'heure (C6) : le fond du thème du lecteur avant le premier dessin (fondApp.ts). */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_FOND_APP }} />
      </head>
      <body className="font-sans antialiased min-h-screen">
        {/* App installée sur iPhone et iPad : la couleur de la bande de l'heure, et pas de flou dessous (globals.css). */}
        <BandeHeure />
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <I18nProvider>
            {/* Une seule fenêtre de confirmation pour tout le site (agencement v18, R9) : `useConfirmer`. */}
            <ConfirmerProvider>
            {/* Une seule cloche pour toutes les barres (lot U4, Q7). */}
            <NotificationsProvider>
              <Navbar />
              {/* Ordinateur : une seule barre, à gauche ; montrée par le CSS (lot U4). */}
              <BarreLaterale />
              {/* `--barre-laterale` : place de la barre latérale sur grand écran (0 ailleurs).
                  Rien ici ne doit devenir repère ni pile (ni transform, filter, contain,
                  container-type, z-index) : le mode louange doit couvrir les barres (Q9). */}
              <main className="pt-[var(--nav-h)] pl-[var(--barre-laterale)]">
                {/* Navigation 2.0 (lot AY, § 2.5) : sans session, la connexion d'abord. Éteint : rien de nouveau. */}
                <PageTransition>{NAVIGATION_2 ? <PorteConnexion>{children}</PorteConnexion> : children}</PageTransition>
              </main>
              <MobileTabBar />
              {NAVIGATION_2 && <Suspense><RetenirNav2 /></Suspense>}
              <ViewportLecture />
              <RotationEnHaut />
              <MargeBasRetenue />
              <PlacePastilles />
            </NotificationsProvider>
            <UsageCompteur />
            <EnvoiReglagesCompte />
            <RefusTardif />
            <OuvrirNotification />
            <LyricsCopyListener />
            <Accueil />
            </ConfirmerProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
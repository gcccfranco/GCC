import type { Metadata } from "next";
import { Coquille } from "@/components/musiciens/Coquille";
import { GardeMusiciens } from "./GardeMusiciens";

// La porte a son manifeste (nom « GCC Louange », portée /musiciens) : `manifest` ici remplace celui de src/app/manifest.ts.
export const metadata: Metadata = {
  title: "GCC Louange",
  manifest: "/musiciens/manifest.webmanifest",
  appleWebApp: { capable: true, title: "GCC Louange", statusBarStyle: "default" },
  // L'icône de l'écran d'accueil sur iPhone et iPad : Safari lit ce lien, pas le manifeste.
  icons: { apple: "/icon-louange-180.png" },
};

export default function MusiciensLayout({ children }: { children: React.ReactNode }) {
  return <GardeMusiciens><Coquille>{children}</Coquille></GardeMusiciens>;
}

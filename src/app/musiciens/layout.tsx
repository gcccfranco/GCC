import type { Metadata } from "next";
import { Coquille } from "@/components/musiciens/Coquille";
import { SCRIPT_FOND_APP } from "@/lib/musiciens/fondApp";
import { GardeMusiciens } from "./GardeMusiciens";

// La porte a son manifeste (nom « GCC Louange », portée /musiciens) : `manifest` ici remplace celui de src/app/manifest.ts.
export const metadata: Metadata = {
  title: "GCC Louange",
  manifest: "/musiciens/manifest.webmanifest",
  appleWebApp: { capable: true, title: "GCC Louange", statusBarStyle: "default" },
};

export default function MusiciensLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Bandeau de l'heure (C6) : le fond du thème du lecteur, avant le premier dessin. */}
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_FOND_APP }} />
      <GardeMusiciens><Coquille>{children}</Coquille></GardeMusiciens>
    </>
  );
}

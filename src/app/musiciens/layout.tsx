import type { Metadata } from "next";
import { Coquille } from "@/components/musiciens/Coquille";
import { GardeMusiciens } from "./GardeMusiciens";

// La porte a son manifeste (nom « GCC Louange », portée /musiciens) : `manifest` ici remplace celui de src/app/manifest.ts.
export const metadata: Metadata = {
  title: "GCC Louange",
  manifest: "/musiciens/manifest.webmanifest",
  appleWebApp: { capable: true, title: "GCC Louange", statusBarStyle: "default" },
};

export default function MusiciensLayout({ children }: { children: React.ReactNode }) {
  return <GardeMusiciens><Coquille>{children}</Coquille></GardeMusiciens>;
}

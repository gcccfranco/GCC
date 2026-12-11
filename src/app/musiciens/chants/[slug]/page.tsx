"use client";

import { useParams } from "next/navigation";
import { LecteurChantSeul } from "@/components/musiciens/LecteurChantSeul";

// Un chant joué seul, hors setlist (docs/spec-app-musiciens.md, D12) : le lecteur est l'écran racine.
export default function MusiciensChantPage() {
  const { slug } = useParams<{ slug: string }>();
  return <LecteurChantSeul key={slug} slug={decodeURIComponent(slug)} />;
}

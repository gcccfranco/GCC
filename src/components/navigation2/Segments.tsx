"use client";

// Navigation 2.0 (§ 3.1, N1) : le contrôle segmenté en tête des onglets à deux parties, Louange (Setlists · Chants)
// et Église (Évènements · Salles). Des liens : chaque segment a son adresse, l'onglet de la barre rouvre le dernier vu.
import { useTranslation } from "react-i18next";
import { Segment, type OngletRail } from "@/components/ui/segment";

export function SegmentsLouange() {
  const { t } = useTranslation();
  return (
    <Segment
      etiquette={t("common.header.louange")}
      pleineLargeur
      surGris
      className="md:w-auto"
      onglets={[
        { id: "setlists", href: "/setlists", label: t("common.header.setlists") },
        { id: "songs", href: "/songs", label: t("common.header.songs") },
      ]}
    />
  );
}

export function SegmentsEglise({ onglets }: { onglets: OngletRail[] }) {
  const { t } = useTranslation();
  return <Segment etiquette={t("evenements.onglets")} pleineLargeur surGris className="md:w-auto" onglets={onglets} />;
}

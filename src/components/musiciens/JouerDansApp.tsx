"use client";

import Image from "next/image";
import { useState, type CSSProperties, type MouseEvent } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/firebase/auth";
import { useAccesHarmonie } from "@/lib/harmonie/useHarmonie";
import { noterSurCompte } from "@/lib/performance/reglagesCompte";
import { adresseApp, RETRAIT_LOUANGE } from "@/lib/musiciens/retrait";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";

/** iPhone et iPad, GCC installée : seul iOS expose `navigator.standalone`. Un lien y ouvrirait Safari, pas l'app
 *  GCC Louange installée (planche, bande 8). */
function appleInstallee() {
  return (navigator as { standalone?: boolean }).standalone === true;
}

/** « Jouer dans l'app Musiciens » (docs/spec-app-musiciens.md, § 4.5, T9), à la place de « Mode louange » quand le
 *  retrait est en place (`RETRAIT_LOUANGE`). Rend `null` tant qu'il ne l'est pas : chaque entrée garde alors son
 *  ancien bouton. Le bouton n'est montré qu'aux musiciens (D5). Sur ordinateur et Android, un lien vers la setlist
 *  dans l'app ; sur iPhone et iPad installés, une feuille qui renvoie à l'écran d'accueil, l'app étant réglée (par le
 *  compte) pour s'ouvrir sur cette setlist. */
export function useJouerDansApp(setlistId: string) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { musicien } = useAccesHarmonie();
  const [feuille, setFeuille] = useState(false);
  // La setlist est-elle retenue pour l'app ? `null` : écriture en cours, la feuille ne promet encore rien.
  const [retenue, setRetenue] = useState<boolean | null>(null);
  if (!RETRAIT_LOUANGE) return null;
  const href = `/musiciens/setlists/${encodeURIComponent(setlistId)}/`;
  /** `chant` : rang du chant (1-based) sur lequel ouvrir ; le lien correspondant est `adresseChant(chant)`. */
  const surClic = (e: MouseEvent, chant = 1) => {
    if (appleInstallee()) {
      e.preventDefault();
      setRetenue(null);
      if (user) void noterSurCompte(user.uid, "musiciens-dernier", JSON.stringify({ setlistId, chant })).then(setRetenue);
      setFeuille(true);
      return;
    }
    const lien = chant > 1 ? `${href}?chant=${chant}` : href;
    const adresse = adresseApp(lien);
    if (adresse !== lien) { e.preventDefault(); window.location.assign(adresse); }
  };

  return {
    montrer: musicien,
    href,
    surClic,
    libelle: t("appMusiciens.jouer.bouton"),
    court: t("appMusiciens.jouer.court"),
    feuille: (
      <Drawer open={feuille} onOpenChange={setFeuille}>
        <DrawerContent data-feuille-app-installee className="md:mx-auto md:max-w-md">
          <div className="flex flex-col items-center gap-3 px-5 pb-8 pt-4 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl border border-border bg-white"><Image src="/logo.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" /></span>
            <DrawerTitle className="text-lg font-semibold text-foreground">{t("appMusiciens.jouer.feuilleTitre")}</DrawerTitle>
            <DrawerDescription className="text-sm text-muted-foreground"><span role="status">{retenue === null ? "\u00a0" : t(retenue ? "appMusiciens.jouer.feuilleTexte" : "appMusiciens.jouer.feuilleEchec")}</span></DrawerDescription>
            <button type="button" onClick={() => setFeuille(false)} className="mt-1 h-11 w-full max-w-xs rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {t("appMusiciens.ok")}
            </button>
          </div>
        </DrawerContent>
      </Drawer>
    ),
  };
}

/** Le bouton plein « Mode louange » de Pour moi, Mes services et l'aperçu de setlist : inchangé tant que le retrait
 *  n'est pas en place, « Jouer dans l'app Musiciens » ensuite (rien pour un non-musicien). */
export function LienJouer({ setlistId, ancien, className, style, onClick }: {
  setlistId: string;
  /** Adresse du mode louange, avant le retrait. */
  ancien: string;
  className: string;
  style: CSSProperties;
  onClick?: () => void;
}) {
  const { t } = useTranslation();
  const jouer = useJouerDansApp(setlistId);
  if (!jouer) {
    return <Link href={ancien} onClick={onClick} className={className} style={style}><Play className="h-4 w-4" aria-hidden />{t("setlists.detail.performanceMode")}</Link>;
  }
  if (!jouer.montrer) return null;
  return (
    <>
      <Link href={jouer.href} onClick={(e) => { onClick?.(); jouer.surClic(e); }} className={className} style={style} data-jouer-app>
        <Play className="h-4 w-4" aria-hidden />{jouer.libelle}
      </Link>
      {jouer.feuille}
    </>
  );
}

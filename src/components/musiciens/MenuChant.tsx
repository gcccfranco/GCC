"use client";

import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { EntreeMenu, PopoverIlot, SEPARATEUR } from "./PopoverIlot";
import { Icone } from "./Icones";

export type AjoutSetlist = { titre: string; dedans: boolean; etat: "" | "enCours" | "fait" | "echec"; onAjouter: () => void };

/** Menu du chant (planche bande 5, T6) : sous le chevron de l'îlot central. Tonalité et capo s'ouvrent dans le menu
 *  même (la fenêtre de l'armure, en sombre). */
export function MenuChant({ cle, tonalite, onMaVersion, marquee, onMarquer, ajout, onAjouterAutre, onSections, onAfficherDansChants, onFermer }: {
  /** Tonalité jouée ; absente : chant sans tonalité réglable (scan seul, fusion). */
  cle?: string;
  /** La fenêtre de l'armure (douze tonalités, notation, capo), rendue dans la sous-vue. */
  tonalite?: ReactNode;
  onMaVersion?: () => void;
  marquee: boolean;
  onMarquer: () => void;
  /** « Ajouter à « … » » : la setlist en cours, ou la dernière setlist vue pour un chant seul ; absente : aucune. */
  ajout?: AjoutSetlist;
  onAjouterAutre?: () => void;
  /** Au téléphone, où le bouton Sections quitte la barre (D9). */
  onSections?: () => void;
  onAfficherDansChants: () => void;
  onFermer: () => void;
}) {
  const { t } = useTranslation();
  const [vue, setVue] = useState<"menu" | "tonalite">("menu");
  const fermerPuis = (f: () => void) => () => { onFermer(); f(); };
  const ajoutValeur = ajout && (ajout.dedans ? t("appMusiciens.menuChant.dejaDedans") : ajout.etat === "enCours" ? "…" : ajout.etat === "fait" ? <Icone nom="coche" taille={18} /> : ajout.etat === "echec" ? t("appMusiciens.erreur") : undefined);
  return (
    <PopoverIlot id="menu-chant" ancre="menuChant" largeur={vue === "tonalite" ? 320 : 250} label={t("appMusiciens.ilots.menuChant")} onFermer={onFermer}>
      {vue === "tonalite" ? (
        <div data-sous-vue="tonalite" className="dark p-2.5 text-foreground">
          <button type="button" onClick={() => setVue("menu")} className="mb-2 flex h-9 items-center gap-1 rounded-full pr-3 text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
            <Icone nom="retour" taille={18} />{t("appMusiciens.ilots.menuChant")}
          </button>
          {tonalite}
        </div>
      ) : (
        <div data-menu-chant>
          {cle && tonalite && <EntreeMenu data-entree="tonalite" libelle={t("appMusiciens.menuChant.tonaliteCapo")} valeur={cle} onClick={() => setVue("tonalite")} />}
          {onMaVersion && <EntreeMenu data-entree="maVersion" libelle={t("appMusiciens.menuChant.maVersion")} onClick={fermerPuis(onMaVersion)} />}
          <EntreeMenu data-entree="marquer" libelle={t(marquee ? "appMusiciens.menuChant.demarquer" : "appMusiciens.menuChant.marquer")} onClick={fermerPuis(onMarquer)} />
          {(ajout || onAjouterAutre) && SEPARATEUR}
          {ajout && <EntreeMenu data-entree="ajouter" libelle={t("appMusiciens.menuChant.ajouterA", { titre: ajout.titre })} valeur={ajoutValeur} desactive={ajout.dedans || ajout.etat === "enCours" || ajout.etat === "fait"} onClick={ajout.onAjouter} />}
          {onAjouterAutre && <EntreeMenu data-entree="ajouterAutre" libelle={t("appMusiciens.menuChant.ajouterAutre")} onClick={fermerPuis(onAjouterAutre)} />}
          {SEPARATEUR}
          {onSections && <EntreeMenu data-entree="sections" libelle={t("appMusiciens.ilots.sections")} onClick={fermerPuis(onSections)} />}
          <EntreeMenu data-entree="afficher" libelle={t("appMusiciens.menuChant.afficherDansChants")} onClick={fermerPuis(onAfficherDansChants)} />
          {SEPARATEUR}
          <EntreeMenu data-entree="annuler" libelle={t("common.cancel")} onClick={onFermer} />
        </div>
      )}
    </PopoverIlot>
  );
}

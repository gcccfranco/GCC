"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus } from "lucide-react";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { useStandaloneScrollLock } from "@/hooks/useStandaloneScrollLock";
import { EnTeteEditeur, LienMusiquesEtDanses } from "@/components/setlists/editeur/EnTeteEditeur";
import { ListeCourte } from "@/components/setlists/editeur/ListeCourte";
import { BoutonFinal, contexteBibliotheque, type ProprietesEditeur } from "@/components/setlists/editeur/EditeurDeuxColonnes";
import { FeuilleContexte } from "@/components/setlists/editeur/feuille";
import { useVolet } from "@/components/setlists/editeur/useVolet";
import { EtatVide } from "@/components/layout/EtatVide"

// Éditeur de setlist « piste 2 » sur téléphone et tablette en portrait (lot U5 bis, T4,
// docs/spec-editeur-setlist.md ; planches `creer-piste2-telephone-setlist`,
// `creer-piste2-telephone`, `creer-piste2-telephone-ajouter`, `creer-piste2-tablette`).
// La liste en grand : en-tête compact, liste courte, « + Transition » ; barre du bas :
// repère, « Ajouter des chants », « Publier » / « Terminé ». Toucher un élément ouvre
// ses réglages dans une feuille (« OK », glisser vers le bas, voile, Échap) ; le choix
// des chants à fusionner remplace le contenu de la même feuille ; la bibliothèque est
// une feuille aussi. Le contenu est celui du volet des grands écrans (useVolet).

export function EditeurFeuilles({
  isEdit,
  setlistId = null,
  items,
  setItems,
  songs,
  champs,
  actions,
  statut,
  saving,
  onPublier,
  onTerminer,
  proposer,
}: ProprietesEditeur) {
  const { t } = useTranslation();
  const [ouverte, setOuverte] = useState(false);
  const feuille = useMemo(() => ({ fermer: () => setOuverte(false) }), []);
  const v = useVolet({ items, setItems, songs, actions, feuille, equipe: champs.equipe, proposer, contexte: contexteBibliotheque(champs, setlistId) });
  useStandaloneScrollLock(ouverte);

  const ouvrir = (uid: string) => {
    v.choisir(uid);
    setOuverte(true);
  };
  const bibliotheque = v.vue.nom === "bibliotheque";
  const vueEquipe = v.vue.nom === "equipe";

  return (
    <div data-editeur-feuilles className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 pb-44 pt-4 sm:px-7">
        <EnTeteEditeur
          champs={{ ...champs, ouvrirEquipe: () => { v.ouvrirEquipe(); setOuverte(true); } }}
          retour={{ onClick: isEdit ? onTerminer : undefined }} />
        <div className="mt-4 border-t border-border pt-3">
          {items.length > 0 ? (
            <ListeCourte
              items={items}
              // La ligne en encre tant que sa feuille est ouverte.
              choisi={ouverte && !bibliotheque && !vueEquipe ? v.choisi : null}
              onChoisir={ouvrir}
              onDragEnd={actions.onDragEnd}
            />
          ) : (
            <EtatVide compact>{t("setlists.editeur.listeVide")}</EtatVide>
          )}
        </div>
        <button
          type="button"
          data-ajouter-transition
          onClick={() => ouvrir(actions.addTransition())}
          className="mt-4 flex h-9 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="h-4 w-4" aria-hidden />
          {t("setlists.form.addTransition")}
        </button>
        {champs.fete && <LienMusiquesEtDanses fete={champs.fete} />}
        {items.length > 0 && <p className="mt-4 text-sm text-muted-foreground">{t("setlists.editeur.aideListe")}</p>}
      </div>

      {/* Barre du bas. z-50 : devant la barre d'onglets (z-40, fixée en bas elle aussi) ;
          fond opaque pour qu'elle ne transparaisse pas. */}
      <div data-barre-editeur className="fixed bottom-0 left-[var(--barre-laterale)] right-0 z-50 border-t border-border bg-background">
        <div className="mx-auto max-w-3xl space-y-2 px-4 pt-2.5 sm:px-7" style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
          <p role="status" className="min-h-4 text-xs font-medium text-muted-foreground">{statut}</p>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              data-ouvrir-bibliotheque
              onClick={() => {
                v.ouvrirBibliotheque();
                setOuverte(true);
              }}
              className="flex h-11 min-w-0 items-center gap-2 rounded-full bg-secondary px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">{t("setlists.editeur.ajouterDesChants")}</span>
            </button>
            <BoutonFinal isEdit={isEdit} categorie={champs.category} saving={saving} onPublier={onPublier} onTerminer={onTerminer} />
          </div>
        </div>
      </div>

      {/* `autoFocus` : le focus entre dans la feuille à l'ouverture (vaul l'en empêche sinon). */}
      <Drawer open={ouverte} onOpenChange={(o) => !o && feuille.fermer()} autoFocus>
        <DrawerContent
          data-volet
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => {
            // Le focus revient à ce qui a ouvert la feuille : la ligne de l'élément, ou
            // « Ajouter des chants » (un toucher ne donne pas toujours le focus au bouton).
            const cible = vueEquipe
              ? document.querySelector<HTMLElement>("[data-puce-equipe]")
              : bibliotheque
              ? document.querySelector<HTMLElement>("[data-barre-editeur] [data-ouvrir-bibliotheque]")
              : document.querySelector<HTMLElement>(`[data-liste-courte] [data-uid="${CSS.escape(v.choisi ?? "")}"] [data-ligne]`);
            if (!cible) return;
            e.preventDefault();
            cible.focus();
          }}
          onOpenAutoFocus={(e) => {
            // Bibliothèque : le focus va à la feuille, pas au champ de recherche. Sur iPhone, le clavier
            // s'ouvrirait pendant que la feuille monte et pousserait son haut (titre, recherche) hors de l'écran.
            if (!bibliotheque) return;
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          className={`${bibliotheque ? "h-[92svh]" : "max-h-[92svh]"} outline-none md:mx-auto md:max-w-3xl`}
        >
          <FeuilleContexte.Provider value={feuille}>
            {/* Bibliothèque : la barre du bas va jusqu'au bas de la feuille, sans marge où la liste passerait. */}
            <div key={v.cle} className={`flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 ${bibliotheque ? "pb-0" : "pb-6"} pt-3 sm:px-7`}>
              {v.contenu(feuille.fermer)}
            </div>
          </FeuilleContexte.Provider>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Plus } from "lucide-react";
import type { FormListItem } from "@/lib/setlist/formItems";
import { categoryColor } from "@/lib/serviceColors";
import type { SongIndexEntry } from "@/types/song";
import { EnTeteEditeur, LienMusiquesEtDanses, type ChampsEnTete } from "@/components/setlists/editeur/EnTeteEditeur";
import { ListeCourte } from "@/components/setlists/editeur/ListeCourte";
import { useVolet, type ActionsEditeur } from "@/components/setlists/editeur/useVolet";
import { useEditeurOrdinateur } from "@/hooks/useEditeurDeuxColonnes";

// Éditeur de setlist « piste 2 » en deux colonnes (lot U5 bis, T3, docs/spec-editeur-setlist.md) :
// ordinateur et tablette en paysage. À gauche, la setlist (en-tête compact, liste courte,
// « Ajouter des chants », « + Transition », repère et « Publier » / « Terminé ») ; à droite,
// le volet : réglages de l'élément choisi, choix des chants à fusionner, ou bibliothèque.
// L'état et les écritures restent ceux de SetlistForm : seule la mise en page change.

/** Ce que SetlistForm donne à l'éditeur, quelle que soit sa disposition. */
export interface ProprietesEditeur {
  isEdit: boolean;
  /** Id de la setlist éditée (`null` à la création) : écartée des statistiques de la bibliothèque. */
  setlistId?: string | null;
  items: FormListItem[];
  setItems: (items: FormListItem[]) => void;
  songs: SongIndexEntry[];
  champs: ChampsEnTete;
  actions: ActionsEditeur;
  statut: ReactNode;
  /** Au-dessus de la barre du bas : un choix à faire avant que l'enregistrement reprenne. */
  alerte?: ReactNode;
  saving: boolean;
  onPublier: () => void;
  onTerminer: () => void;
  /** Setlist de fête (CF20) : proposer un chant hors répertoire depuis la bibliothèque. */
  proposer?: (titre: string, index?: number, onAjoutee?: () => void) => void;
}

/** Ce que la bibliothèque sait de la setlist en cours : service et date (AAAA-MM-JJ) s'ils sont choisis. */
export function contexteBibliotheque(champs: Pick<ChampsEnTete, "category" | "date">, setlistId: string | null) {
  return { service: champs.category || null, date: champs.date ? champs.date.slice(0, 10) : null, setlistId };
}

/** « Publier » à la couleur du culte dès que la catégorie est connue (question 9), ou « Terminé ». */
export function BoutonFinal({ isEdit, categorie, saving, onPublier, onTerminer }: {
  isEdit: boolean;
  categorie: string;
  saving: boolean;
  onPublier: () => void;
  onTerminer: () => void;
}) {
  const { t } = useTranslation();
  if (isEdit) {
    return (
      <button
        type="button"
        onClick={onTerminer}
        className="h-11 shrink-0 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {t("setlists.form.done")}
      </button>
    );
  }
  const couleur = categorie ? categoryColor(categorie) : undefined;
  return (
    <button
      type="button"
      onClick={onPublier}
      disabled={saving}
      style={couleur ? { backgroundColor: couleur, color: "#fff" } : undefined}
      className="h-11 shrink-0 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[filter] hover:brightness-110 disabled:opacity-50"
    >
      {t(saving ? "setlists.form.publishing" : "setlists.form.publish")}
    </button>
  );
}

export function EditeurDeuxColonnes({
  isEdit,
  setlistId = null,
  items,
  setItems,
  songs,
  champs,
  actions,
  statut,
  alerte,
  saving,
  onPublier,
  onTerminer,
  proposer,
}: ProprietesEditeur) {
  const { t } = useTranslation();
  const v = useVolet({ items, setItems, songs, actions, feuille: null, equipe: champs.equipe, proposer, contexte: contexteBibliotheque(champs, setlistId) });
  // « + » entre deux éléments : ordinateur seulement, pas la tablette couchée (spec).
  const ordinateur = useEditeurOrdinateur();
  const voletRef = useRef<HTMLElement>(null);

  // Le volet repart du haut quand il change de contenu.
  useEffect(() => {
    voletRef.current?.scrollTo?.({ top: 0 });
  }, [v.cle]);

  // Le focus revient à « Ajouter des chants » (lu dans le document : un ref ne se
  // lit pas pendant le rendu, où le volet reçoit cette fonction).
  function fermerBibliotheque() {
    v.setVue({ nom: "reglages" });
    document.querySelector<HTMLButtonElement>("[data-colonne-setlist] [data-ouvrir-bibliotheque]")?.focus();
  }

  return (
    <div
      data-editeur-deux-colonnes
      className="grid h-[calc(100svh-var(--nav-h))] bg-background"
      // Setlist : la largeur moins 672 px, entre 400 et 520 (Q2) ; le volet, le reste.
      style={{ gridTemplateColumns: "clamp(400px, calc(100% - 672px), 520px) minmax(0, 1fr)" }}
    >
      <section data-colonne-setlist aria-label={t("common.header.setlists")} className="flex min-h-0 flex-col border-r border-border">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-6">
          <div className="px-1">
            <EnTeteEditeur champs={{ ...champs, ouvrirEquipe: v.ouvrirEquipe }} />
          </div>
          <div className="mt-4 border-t border-border pt-3">
            <ListeCourte
              items={items}
              choisi={v.vue.nom === "bibliotheque" || v.vue.nom === "equipe" ? null : v.choisi}
              onChoisir={v.choisir}
              onDragEnd={actions.onDragEnd}
              insertion={ordinateur ? { active: v.insertionActive, onInserer: v.insererIci } : undefined}
            />
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              data-ouvrir-bibliotheque
              onClick={v.ouvrirBibliotheque}
              aria-pressed={v.vue.nom === "bibliotheque" && v.insertionActive === null}
              className="flex h-11 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-semibold text-background transition-colors hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t("setlists.editeur.ajouterDesChants")}
            </button>
            <button
              type="button"
              data-ajouter-transition
              onClick={() => v.choisir(actions.addTransition())}
              className="flex h-11 items-center gap-2 rounded-full bg-secondary px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="h-4 w-4" aria-hidden />
              {t("setlists.form.addTransition")}
            </button>
          </div>
          {champs.fete && <LienMusiquesEtDanses fete={champs.fete} />}
        </div>
        {alerte && <div className="shrink-0 px-6 pb-3">{alerte}</div>}
        <div className="flex shrink-0 items-center gap-3 border-t border-border bg-background px-6 py-4">
          <p role="status" className="min-w-0 flex-1 text-sm font-medium text-muted-foreground">{statut}</p>
          <BoutonFinal isEdit={isEdit} categorie={champs.category} saving={saving} onPublier={onPublier} onTerminer={onTerminer} />
        </div>
      </section>

      <section
        ref={voletRef}
        data-volet
        aria-label={t("setlists.editeur.volet")}
        onKeyDown={(e) => {
          // Saisie en pinyin : Échap l'efface, la bibliothèque reste.
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === "Escape" && v.vue.nom === "bibliotheque") {
            e.preventDefault();
            fermerBibliotheque();
          }
        }}
        className="min-h-0 overflow-y-auto overscroll-contain"
      >
        <div key={v.cle} className="mx-auto min-h-full max-w-[760px] px-9 pb-10 pt-6">
          {v.contenu(fermerBibliotheque)}
        </div>
      </section>
    </div>
  );
}

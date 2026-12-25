"use client";

// Le menu « ⋯ » (agencement v18, R9 de docs/spec-agencement-v18.md) : Dupliquer, Supprimer,
// Retirer… — tout ce qui n'est pas l'action principale ni « Modifier ». Rond à contour de 36 px,
// posé dans `EnTetePage outils` ou à côté du titre d'une fiche. Une action avec `confirmer` passe
// d'abord par la fenêtre du site (`useConfirmer`) ; refusée, rien n'est fait.
//
//   <MenuActions actions={[
//     { label: "Dupliquer", icone: Copy, onSelect: dupliquer },
//     { label: "Supprimer", icone: Trash2, destructif: true, onSelect: supprimer,
//       confirmer: { titre: `Supprimer « ${titre} » ?`, texte: "Elle disparaît pour toute l'équipe.", action: "Supprimer" } },
//   ]} />
//
// Il s'ouvre au clavier (Entrée, Espace, flèche bas) et se parcourt aux flèches (Radix).
// `onSelect` gère ses erreurs lui-même (message à l'utilisateur, comme `run()` dans
// `evenements/[id]/Inscriptions.tsx`) : le menu, déjà fermé, n'a rien pour les montrer, et une
// erreur qui en sort n'est rattrapée par personne.

import { Fragment, useId, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { MoreHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { TOUCHER_44 } from "@/lib/toucher44";
import { useConfirmer, type DemandeDeConfirmation } from "./Confirmer";

export type ActionDuMenu = {
  label: string;
  /** L'action ; elle attrape et montre ses propres erreurs (voir plus haut). */
  onSelect: () => void | Promise<void>;
  icone?: LucideIcon;
  /** Une ligne d'aide sous le libellé (« Choisir un autre créneau libre ») ; elle décrit
   *  l'action sans entrer dans son nom. */
  aide?: string;
  /** Retire ou supprime : en rouge. */
  destructif?: boolean;
  /** Demande d'abord confirmation dans le site (bouton rouge si `destructif`). */
  confirmer?: Omit<DemandeDeConfirmation, "destructif">;
  /** Ouvre un champ ailleurs dans la page (« Modifier » en place) : l'action attend que le menu
   *  soit fermé, et le focus ne revient pas au « ⋯ ». Sinon le menu, encore monté pendant sa
   *  sortie, reprend le focus au champ, qui se ferme aussitôt. */
  ouvreUnChamp?: boolean;
  /** Grisée et inactive (son `aide` dit pourquoi). */
  desactive?: boolean;
};

export function MenuActions({ actions, label, onOuvert, compact }: {
  actions: ActionDuMenu[];
  label?: string;
  /** Rond de 32 px au lieu de 36 (une cellule étroite) ; la zone de toucher reste de 44 px. */
  compact?: boolean;
  /** Appelé à l'ouverture et à la fermeture du menu (un aperçu posé tant qu'il est ouvert). */
  onOuvert?: (ouvert: boolean) => void;
}) {
  const { t } = useTranslation();
  const confirmer = useConfirmer();
  const enAttente = useRef<ActionDuMenu | null>(null);
  const id = useId();

  const choisir = async (a: ActionDuMenu) => {
    if (a.ouvreUnChamp) { enAttente.current = a; return; }
    if (a.confirmer && !(await confirmer({ ...a.confirmer, destructif: a.destructif }))) return;
    await a.onSelect();
  };

  return (
    <DropdownMenu modal={false} onOpenChange={onOuvert}>
      <DropdownMenuTrigger
        aria-label={label ?? t("common.moreActions")}
        className={cn("flex shrink-0 items-center justify-center rounded-full bg-pose text-foreground shadow-[inset_0_0_0_1px_hsl(var(--border))] transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", TOUCHER_44, compact ? "h-8 w-8" : "h-9 w-9")}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        collisionPadding={8}
        className="min-w-48 max-w-[min(20rem,calc(100vw-1rem))]"
        onCloseAutoFocus={(e) => {
          const a = enAttente.current;
          if (!a) return;
          enAttente.current = null;
          e.preventDefault();
          void a.onSelect();
        }}
      >
        {actions.map((a, i) => {
          const Icone = a.icone;
          return (
            <Fragment key={i}>
            {/* Un filet avant la première action destructive qui en suit une autre (bo-evenements-4). */}
            {a.destructif && i > 0 && !actions[i - 1].destructif && <DropdownMenuSeparator />}
            <DropdownMenuItem
              // L'ordre des actions ne change pas d'un rendu à l'autre ; deux libellés peuvent se répéter.
              // Le menu se ferme d'abord : la fenêtre de confirmation prend alors le focus.
              onSelect={() => { void choisir(a); }}
              disabled={a.desactive}
              aria-describedby={a.aide ? `${id}-${i}` : undefined}
              className={cn(a.destructif && "text-destructive focus:text-destructive", a.aide && "items-start")}
            >
              {Icone && <Icone className={cn("h-4 w-4", a.aide && "mt-0.5")} aria-hidden />}
              {a.aide ? (
                <span>
                  <span className="block font-semibold">{a.label}</span>
                  <span id={`${id}-${i}`} aria-hidden className="block text-xs text-muted-foreground">{a.aide}</span>
                </span>
              ) : a.label}
            </DropdownMenuItem>
            </Fragment>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

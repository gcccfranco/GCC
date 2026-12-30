import type { Announcements, UniqueIdentifier } from "@dnd-kit/core";
import { useTranslation } from "react-i18next";

/** Ce que le lecteur d'écran dit d'une liste à réordonner : le mode d'emploi du clavier et chaque pas, dans la langue de
 *  l'interface (dnd-kit parle anglais sinon). `lignes` : dans l'ordre affiché. */
export function useAnnoncesTri(lignes: { uid: string; nom: string }[]) {
  const { t } = useTranslation();
  const total = lignes.length;
  const rang = (id: UniqueIdentifier) => lignes.findIndex((l) => l.uid === id);
  const dire = (cle: string, id: UniqueIdentifier, sur = id) =>
    t(`common.tri.${cle}`, { nom: lignes[rang(id)]?.nom ?? "", position: rang(sur) + 1, total });
  const announcements: Announcements = {
    onDragStart: ({ active }) => dire("saisi", active.id),
    onDragOver: ({ active, over }) => (over ? dire("deplace", active.id, over.id) : undefined),
    onDragEnd: ({ active, over }) => (over ? dire("pose", active.id, over.id) : undefined),
    onDragCancel: ({ active }) => dire("annule", active.id),
  };
  return { announcements, screenReaderInstructions: { draggable: t("common.tri.instructions") } };
}

import { useEffect, type RefObject } from "react";

const CIBLES = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex='0']";

/** Le focus d'une surface modale faite à la main (Options, panneau en tiroir, « Ajouter un chant ») : il y entre, Tab y
 *  tourne, et il revient à ce qui l'avait à l'ouverture. `actif` : faux dès la fermeture, avant la fin de l'animation.
 *  Il va à la surface elle-même (`tabIndex={-1}`), jamais à un champ : le clavier de l'iPhone ne s'ouvre pas tout seul. */
export function useFocusModal(racine: RefObject<HTMLElement | null>, actif: boolean) {
  useEffect(() => {
    const boite = racine.current;
    if (!actif || !boite) return;
    const avant = document.activeElement;
    if (!boite.contains(avant)) boite.focus({ preventScroll: true });
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || e.defaultPrevented) return;
      const ici = document.activeElement;
      // Une autre surface s'est ouverte par-dessus (feuille, confirmation) : c'est elle qui tient le focus.
      if (ici && ici !== document.body && !boite.contains(ici)) return;
      const cibles = [...boite.querySelectorAll<HTMLElement>(CIBLES)].filter((el) => el.offsetParent !== null && !el.closest("[inert]"));
      if (!cibles.length) { e.preventDefault(); return; }
      const bord = e.shiftKey ? cibles[0] : cibles[cibles.length - 1];
      if (ici === bord || ici === boite || ici === document.body) {
        if (ici === boite && !e.shiftKey) return;
        e.preventDefault();
        (e.shiftKey ? cibles[cibles.length - 1] : cibles[0]).focus();
      }
    };
    document.addEventListener("keydown", h);
    return () => {
      document.removeEventListener("keydown", h);
      const a = document.activeElement;
      if (avant instanceof HTMLElement && avant.isConnected && avant !== document.body && (!a || a === document.body || boite.contains(a))) avant.focus({ preventScroll: true });
    };
  }, [racine, actif]);
}

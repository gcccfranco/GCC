"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useConfirmer } from "@/components/layout/Confirmer";

/** Un champ où l'on écrit (ni recherche, ni case à cocher). */
const champEcrit = (cible: EventTarget | null): HTMLInputElement | HTMLTextAreaElement | null =>
  cible instanceof HTMLTextAreaElement
  || (cible instanceof HTMLInputElement && !/^(search|checkbox|radio|button|submit|file|range)$/.test(cible.type) && cible.getAttribute("role") !== "combobox")
    ? cible
    : null;

/** Une notification touchée pendant que l'app est ouverte : `sw.js` donne l'adresse, la page y va elle-même, et demande
 *  d'abord si un champ de la page porte autre chose qu'à son arrivée. */
export function OuvrirNotification() {
  const { t } = useTranslation();
  const router = useRouter();
  const confirmer = useConfirmer();
  /** Les champs touchés, avec leur texte d'avant. */
  const champs = useRef(new Map<HTMLInputElement | HTMLTextAreaElement, string>());

  useEffect(() => {
    const noter = (e: FocusEvent) => {
      for (const c of champs.current.keys()) if (!c.isConnected) champs.current.delete(c);
      const champ = champEcrit(e.target);
      if (champ && !champs.current.has(champ)) champs.current.set(champ, champ.value);
    };
    // Un formulaire envoyé n'est plus une saisie en cours.
    const envoye = () => champs.current.clear();
    document.addEventListener("focusin", noter);
    document.addEventListener("submit", envoye);
    return () => {
      document.removeEventListener("focusin", noter);
      document.removeEventListener("submit", envoye);
    };
  }, []);

  useEffect(() => {
    const sw = "serviceWorker" in navigator ? navigator.serviceWorker : null;
    if (!sw) return;
    const recevoir = async (e: MessageEvent) => {
      if (e.data?.type !== "ouvrir" || typeof e.data.url !== "string") return;
      const vers = new URL(e.data.url, window.location.origin);
      if (vers.origin !== window.location.origin) return;
      e.ports[0]?.postMessage("ok");
      for (const champ of champs.current.keys()) if (!champ.isConnected) champs.current.delete(champ);
      const ecrit = [...champs.current].some(([champ, avant]) => champ.value !== avant);
      if (ecrit && !(await confirmer({ titre: t("push.quitterTitre"), texte: t("push.quitterTexte"), action: t("push.ouvrir"), annuler: t("push.rester") }))) return;
      if (vers.pathname + vers.search === window.location.pathname + window.location.search) window.location.reload();
      else router.push(vers.pathname + vers.search + vers.hash);
    };
    sw.addEventListener("message", recevoir);
    return () => sw.removeEventListener("message", recevoir);
  }, [confirmer, router, t]);

  return null;
}

import type { TFunction } from "i18next";

// Les refus et les pannes, dits dans la langue de l'interface. Le serveur et les bibliothèques parlent français ou anglais :
// leur texte ne s'affiche jamais tel quel à qui lit le site en 中文.

/** Une erreur dont le message est déjà traduit : il se montre tel quel. */
export class ErreurDite extends Error {}

const enChinois = () => typeof document !== "undefined" && document.documentElement.lang === "zh-CN";

/** Le refus d'une route `/api/*` : son `code` (`refus.<code>`), sinon ses mots en français, sinon ce que dit le statut, sinon
 *  `repli` (déjà traduit). */
export function messageDuRefus(t: TFunction, status: number, data: { error?: unknown; code?: unknown; min?: unknown; max?: unknown }, repli: string): string {
  const parCode = typeof data.code === "string" ? t(`refus.${data.code}`, { defaultValue: "", min: data.min, max: data.max }) : "";
  if (parCode) return parCode;
  if (!enChinois() && typeof data.error === "string" && data.error) return data.error;
  return status === 401 || status === 403 ? t("refus.droits") : repli;
}

/** L'erreur attrapée par un formulaire : réseau, droits, ou `repli` (déjà traduit). Le détail part dans la console. */
export function messageErreur(t: TFunction, e: unknown, repli: string): string {
  if (e instanceof ErreurDite) return e.message;
  console.error(e);
  const { name = "", message = "", statut } = (e ?? {}) as { name?: string; message?: string; statut?: number };
  if (statut === 401 || statut === 403 || /permission/i.test(message)) return t("refus.droits");
  if (e instanceof TypeError || name === "AbortError" || name === "TimeoutError" || /^Délai dépassé/.test(message)) return t("refus.reseau");
  return repli;
}

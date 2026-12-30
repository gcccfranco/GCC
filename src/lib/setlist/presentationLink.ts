import { normalizeName } from "@/lib/planning/names";
import type { NotifLang } from "@/types/user";

// Lien de la présentation (PPT) rangé dans la setlist par la régie.
// Voir docs/spec-regie.md.

/** Lien accepté (tout lien https), nettoyé ; null s'il n'est pas valable. */
export function parsePresentationUrl(raw: string): string | null {
  if (raw.length > 2000) return null;
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Comptes à prévenir quand le lien est posé ou remplacé : tous ceux dont le
 *  nom de planning est celui du président de la setlist, sauf l'auteur du
 *  lien. `linked` dit si au moins un compte porte ce nom (sinon la régie doit
 *  savoir que personne n'a été prévenu). `index` = loadPlanningNameIndex(). */
export function presidentRecipients(
  leader: string,
  index: Map<string, string[]>,
  authorUid: string,
): { uids: string[]; linked: boolean } {
  const all = leader.trim() ? index.get(normalizeName(leader)) ?? [] : [];
  return { uids: all.filter((u) => u !== authorUid), linked: all.length > 0 };
}

/** Clé notifLog d'un envoi « présentation prête » : une par setlist et par
 *  lien (empreinte FNV-1a du lien), pour ne jamais prévenir deux fois du même. */
export function presentationNotifKey(setlistId: string, url: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < url.length; i++) {
    h ^= url.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `presentation-${setlistId}-${h.toString(16)}`;
}

/** Message « présentation prête » dans la langue du président (lot 8) ;
 *  `who` vide = la régie. */
export function presentationMessage(titre: string, who: string, lang: NotifLang): { title: string; body: string } {
  return lang === "zh-CN"
    ? { title: `演示文稿已就绪：${titre}`, body: `${who || "音控/投影"} 已添加演示文稿的链接。` }
    : { title: `Présentation prête — ${titre}`, body: `${who || "La régie"} a ajouté le lien de la présentation.` };
}

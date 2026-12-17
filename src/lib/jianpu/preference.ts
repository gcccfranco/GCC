// Préférence « partition 简谱 » — par appareil (localStorage), partagée entre
// la page chant, le détail de setlist et le mode louange. Un chant qui a un
// scan s'affiche sur son scan par défaut (docs/spec-jianpu-integration.md,
// lot 1). Trois états :
//  - non réglée (clé absente, ou « auto », l'ancien « Choix du responsable ») :
//    le scan (les vues Choriste et Présidence, qui avaient paroles + pinyin, sont retirées : Timothée, 18/12/2026) ;
//  - « always » (interrupteur allumé par la personne) : toujours le scan ;
//  - « never » (interrupteur éteint) : toujours les paroles.
// Le `jianpuSheet` d'un item (ancien « Paroles » du responsable) n'est plus
// lu. Le choix de la personne prime sur son rôle (D4) : toucher
// l'interrupteur ou le bouton 谱 de la page chant règle la préférence, et on
// ne revient pas à « non réglée » depuis l'interface.
export type JianpuPref = "auto" | "always" | "never";

const KEY = "jianpu-sheet-pref";

export function getJianpuPref(): JianpuPref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "always" || v === "never" ? v : "auto";
  } catch {
    return "auto";
  }
}

export function setJianpuPref(v: JianpuPref) {
  try { localStorage.setItem(KEY, v); } catch { /* stockage indisponible */ }
}

/** Ce chant se joue-t-il sur son scan ? L'appelant vérifie séparément qu'une partition existe. */
export function sheetEnabled(pref: JianpuPref): boolean {
  return pref !== "never";
}

/** L'interrupteur « Partition 简谱 » est allumé tant que la personne ne l'a
 *  pas éteint (reprise : « Jamais » → éteint, le reste → allumé). */
export function interrupteurAllume(pref: JianpuPref): boolean {
  return pref !== "never";
}

/** Préférence écrite quand la personne touche l'interrupteur : réglée. */
export function prefDepuisInterrupteur(on: boolean): JianpuPref {
  return on ? "always" : "never";
}


/** « Avec / Sans 简谱 » de la liste « Tous les chants » du mode louange : dernier choix, par appareil. Défaut : avec. */
const KEY_AJOUT = "louange-ajout-jianpu";

export function getJianpuAjout(): boolean {
  try { return localStorage.getItem(KEY_AJOUT) !== "0"; } catch { return true; }
}

export function setJianpuAjout(v: boolean) {
  try { localStorage.setItem(KEY_AJOUT, v ? "1" : "0"); } catch { /* stockage indisponible */ }
}

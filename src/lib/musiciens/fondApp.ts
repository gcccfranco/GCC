// Bandeau de l'heure de l'app installée (C6, docs/spec-corrections-app-installee.md B8). iOS prend la couleur du
// bandeau au fond de la page à son premier affichage, puis ne la relit plus (essais du § 8 de la spec App Musiciens :
// changer le fond en cours de route est sans effet). Ce fond suivait le thème du site, donc le réglage de l'iPhone, et
// non le thème du lecteur : bandeau blanc au-dessus d'un lecteur sombre, noir au-dessus d'un lecteur clair. Sous
// /musiciens, le fond de `html` et de `body` est celui du thème du lecteur, posé avant le premier dessin (script en
// ligne de la mise en page racine) ; rien d'autre n'en dépend, la garde couvre tout l'écran. Règles : globals.css.

export type FondApp = "clair" | "sombre" | "sepia";
const ATTRIBUT = "data-fond-app";

/** Le thème du lecteur retenu sur l'appareil (`perf-theme`, `perf-sepia`), comme le lit PerformanceMode. */
function fondRetenu(): FondApp {
  const racine = document.documentElement;
  let theme: string | null = null, sepia = false;
  try { theme = localStorage.getItem("perf-theme"); sepia = localStorage.getItem("perf-sepia") === "1"; } catch { /* stockage refusé */ }
  return theme === "dark" || (theme !== "light" && racine.classList.contains("dark")) ? "sombre" : sepia ? "sepia" : "clair";
}

/** Pose le fond de l'app (celui du thème donné, sinon celui retenu sur l'appareil). */
export function poserFondApp(fond?: FondApp) {
  document.documentElement.setAttribute(ATTRIBUT, fond ?? fondRetenu());
}
/** En quittant l'app : le site retrouve son fond. */
export function retirerFondApp() {
  document.documentElement.removeAttribute(ATTRIBUT);
}

/** La même lecture que `fondRetenu`, avant le premier dessin, dans le `<head>` de la mise en page racine (un script
 *  rendu dans une mise en page fille ne s'exécute pas à l'arrivée sans rechargement, et React le signale). Il ne fait
 *  rien hors de l'app : `/musiciens…`, ou l'accueil de `musiciens.<domaine>`. À cet instant `next-themes` n'a pas encore
 *  posé la classe `dark` : sans thème du lecteur retenu, on lit son réglage (`theme`) et celui de l'appareil. */
export const SCRIPT_FOND_APP = `(function(){try{var l=location;if(!(l.pathname.indexOf('/musiciens')===0||(l.hostname.indexOf('musiciens.')===0&&l.pathname==='/')))return;var t=localStorage.getItem('perf-theme'),s=localStorage.getItem('theme'),n=s==='dark'||((!s||s==='system')&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('${ATTRIBUT}',t==='dark'||(t!=='light'&&n)?'sombre':localStorage.getItem('perf-sepia')==='1'?'sepia':'clair')}catch(e){}})()`;

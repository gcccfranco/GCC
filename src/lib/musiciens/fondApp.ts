// Bandeau de l'heure de l'app installée (C6, docs/spec-corrections-app-installee.md B8). iOS prend la couleur du
// bandeau au fond de la page à son premier affichage, puis ne la relit plus (essais du § 8 de la spec App Musiciens :
// changer le fond en cours de route est sans effet). Ce fond suivait le thème du site, donc le réglage de l'iPhone, et
// non le thème du lecteur : bandeau blanc au-dessus d'un lecteur sombre, noir au-dessus d'un lecteur clair. Sous
// /musiciens, le fond de `html` et de `body` est celui du thème du lecteur, posé avant le premier dessin (script en
// ligne de la mise en page) ; rien d'autre n'en dépend, la garde couvre tout l'écran. Règles : globals.css.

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

/** La même lecture que `fondRetenu`, avant le premier dessin (les deux se changent ensemble). */
export const SCRIPT_FOND_APP = `(function(){try{var d=document.documentElement,t=localStorage.getItem('perf-theme');d.setAttribute('${ATTRIBUT}',t==='dark'||(t!=='light'&&d.classList.contains('dark'))?'sombre':localStorage.getItem('perf-sepia')==='1'?'sepia':'clair')}catch(e){}})()`;

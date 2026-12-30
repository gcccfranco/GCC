"use client";

// La lecture d'« À remplir » (`planningsARemplir`) : une seule pour le cercle du profil, Mes applis et le bandeau de
// l'Accueil, gardée cinq minutes par compte (le cercle est sur chaque page principale). Vide pour qui ne modifie
// aucun planning (un serviteur) : aucune lecture.
import { useEffect, useState, useSyncExternalStore } from "react";
import { useProfile } from "@/lib/firebase/users";
import { canEditPlanning } from "@/lib/access";
import { GRILLES } from "@/lib/planning/grilles";
import { abonnerTableau, inscrireGarde, versionTableau } from "@/lib/tableauDeBord/gardes";
import { lireGrilles } from "@/lib/tableauDeBord/lecture";
import { planningsARemplir, type PlanningARemplir } from "@/lib/accueil/aRemplir";

const TTL_MS = 5 * 60_000;
let garde: { cle: string; at: number; promesse: Promise<PlanningARemplir[]> } | null = null;
// Remplir une case vide la garde : les grilles, elles, restent en cache, sauf celle qui a changé.
inscrireGarde(() => { garde = null; });

function aujourdhui(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** `null` pendant la lecture (ou en échec) ; `[]` sans rien à remplir ou sans droit. */
export function useARemplir(): PlanningARemplir[] | null {
  const { user, profile } = useProfile();
  // Les plannings que la personne peut modifier (Q5), comme la grille du Back-Office les ouvre (`canEditPlanning`).
  const cles = user && profile ? GRILLES.map((g) => g.key).filter((k) => canEditPlanning(user, profile, k)) : [];
  const cle = user ? `${user.uid}|${cles.join(",")}` : "";
  const version = useSyncExternalStore(abonnerTableau, versionTableau, versionTableau);
  const [etat, setEtat] = useState<{ cle: string; valeur: PlanningARemplir[] | null }>({ cle: "", valeur: null });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    if (!cle || cles.length === 0) return;
    const today = aujourdhui();
    if (!garde || garde.cle !== `${cle}|${today}` || Date.now() - garde.at > TTL_MS) {
      const entree = { cle: `${cle}|${today}`, at: Date.now(), promesse: lireGrilles(cles).then((rows) => planningsARemplir(rows, cles, today)) };
      garde = entree;
      entree.promesse.catch(() => { if (garde === entree) garde = null; });
    }
    let vivant = true;
    // En échec : rien à annoncer, et la lecture se refait au retour du réseau ou de l'app au premier plan.
    const refaire = () => { if (document.visibilityState === "visible") setEssai((n) => n + 1); };
    garde.promesse.then((v) => { if (vivant) setEtat({ cle, valeur: v }); }, () => {
      if (!vivant) return;
      window.addEventListener("online", refaire);
      document.addEventListener("visibilitychange", refaire);
    });
    return () => {
      vivant = false;
      window.removeEventListener("online", refaire);
      document.removeEventListener("visibilitychange", refaire);
    };
    // `cles` est tiré de `cle`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, version, essai]);

  if (!user || !profile) return null;
  if (cles.length === 0) return [];
  return etat.cle === cle ? etat.valeur : null;
}

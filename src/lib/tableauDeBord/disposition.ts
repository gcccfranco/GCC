// Tableau de bord du Back-Office (lot U6, B4, docs/spec-back-office.md § Widgets, Q5, Q10, Q11 ; lot TB2, T9, T10).
// Module pur : la disposition par défaut, et celle qu'on affiche à partir du
// document `backOffice/{uid}`.
import { widgetsPermis } from "@/lib/access";
import type { UserProfile } from "@/types/user";
import { WIDGETS, type PreferencesBackOffice, type Reglages, type Taille, type Widget, type WidgetId } from "@/types/backOffice";

type AuthUser = { uid: string; email?: string | null };

/** L'ordre de la planche `bo-tableau-de-bord` (Scène et Comptes à la suite, question 6). */
const ORDRE_DU_CATALOGUE: WidgetId[] = [
  "dimanche", "calendrier", "afaire", "setlists", "planning", "evenements", "reunions", "chants", "petitdej", "raccourcis", "scene", "comptes",
];

/** Taille de la table des widgets. */
const TAILLE_PAR_DEFAUT: Record<WidgetId, Taille> = {
  dimanche: "s", calendrier: "m", afaire: "m", setlists: "s", planning: "l", evenements: "m", reunions: "s",
  chants: "m", petitdej: "s", scene: "s", comptes: "s", raccourcis: "s",
};

/** Les widgets de la disposition par défaut, dans l'ordre (T9). */
const DEFAUT: WidgetId[] = ["dimanche", "planning", "evenements", "afaire", "reunions", "comptes"];

/** Version de la disposition par défaut (T10) : une disposition enregistrée plus ancienne est remplacée une fois par le défaut. */
export const VERSION_TABLEAU = 2;

const TAILLES: readonly Taille[] = ["s", "m", "l"];

/**
 * Défaut (lot TB2, T9) : le même pour tout le monde, admin compris — Ce dimanche, Plannings, Évènements,
 * Tâches, Réunions, Comptes, dans cet ordre et aux tailles de la table, filtré par les droits du widget.
 * Les autres widgets restent au catalogue (« Ajouter un widget »).
 */
export function dispositionParDefaut(user: AuthUser | null, profile: UserProfile | null): Widget[] {
  const permis = widgetsPermis(user, profile);
  return DEFAUT
    .filter((id) => permis.includes(id))
    .map((id) => ({ id, taille: TAILLE_PAR_DEFAUT[id], reglages: {} }));
}

/**
 * La disposition à afficher (Q5) : absente du document, ou enregistrée avant `VERSION_TABLEAU`
 * (T10) = le défaut, recalculé à chaque fois ; présente (même vide) = la sienne, sans widget inconnu, à venir, non permis
 * ni doublon ; une taille illisible reprend celle de la table.
 */
export function dispositionAffichee(
  prefs: Partial<PreferencesBackOffice> | null, user: AuthUser | null, profile: UserProfile | null,
): Widget[] {
  if (prefs?.versionTableau !== VERSION_TABLEAU || !Array.isArray(prefs?.tableauDeBord)) return dispositionParDefaut(user, profile);
  const permis = widgetsPermis(user, profile);
  const vus = new Set<WidgetId>();
  return prefs.tableauDeBord.flatMap((w) => {
    const id = w?.id as WidgetId;
    if (!(WIDGETS as readonly string[]).includes(id) || !permis.includes(id) || vus.has(id)) return [];
    vus.add(id);
    const taille = TAILLES.includes(w.taille) ? w.taille : TAILLE_PAR_DEFAUT[id];
    const reglages: Reglages = w.reglages && typeof w.reglages === "object" ? w.reglages : {};
    return [{ id, taille, reglages }];
  });
}

// ─── B5 : Personnaliser ──────────────────────────────────────────────────────
// Chaque geste rend une nouvelle disposition (rien n'est modifié en place), aussitôt
// écrite dans `backOffice/{uid}` (Q12).

/** « Ajouter un widget » : les widgets permis qu'on n'affiche pas, dans l'ordre de la planche. */
export function catalogue(d: Widget[], user: AuthUser | null, profile: UserProfile | null): WidgetId[] {
  const permis = widgetsPermis(user, profile);
  return ORDRE_DU_CATALOGUE.filter((id) => permis.includes(id) && !d.some((w) => w.id === id));
}

/** À la fin, à la taille de la table, sans réglage ; jamais deux fois. */
export function ajouterWidget(d: Widget[], id: WidgetId): Widget[] {
  return d.some((w) => w.id === id) ? d : [...d, { id, taille: TAILLE_PAR_DEFAUT[id], reglages: {} }];
}

export function retirerWidget(d: Widget[], id: WidgetId): Widget[] {
  return d.filter((w) => w.id !== id);
}

/** Le widget de la place `de` passe à la place `vers` (glisser, Monter, Descendre) ; hors bornes, rien. */
export function deplacerWidget(d: Widget[], de: number, vers: number): Widget[] {
  if (de === vers || de < 0 || vers < 0 || de >= d.length || vers >= d.length) return d;
  const r = [...d];
  const [w] = r.splice(de, 1);
  r.splice(vers, 0, w);
  return r;
}

export function changerTaille(d: Widget[], id: WidgetId, taille: Taille): Widget[] {
  return d.map((w) => (w.id === id ? { ...w, taille } : w));
}

export function changerReglages(d: Widget[], id: WidgetId, reglages: Reglages): Widget[] {
  return d.map((w) => (w.id === id ? { ...w, reglages } : w));
}

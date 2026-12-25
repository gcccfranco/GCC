// Cours d'Harmonie, tranches C2 et C4 (docs/spec-cours-harmonie.md) : ce que
// chacun a fini, dans `coursProgres/{uid}` = `{ fini: { <id du chapitre>: date ISO } }`.
//
// « J'ai fini » et « Annuler » n'écrivent que leur champ (`updateMask`), jamais
// le document entier : deux appareils qui cochent deux chapitres ne s'écrasent
// pas (leçon de `saveProfile`, 19/09/2026). Règles : firestore.rules, miroir
// client `canReadCoursProgres` dans access.ts.

import { checkPostgresApi, fetchPostgresApi } from "./api";

export type Progres = Record<string, string>;

export async function getCoursProgres(uid: string): Promise<Progres> {
  const res = await fetchPostgresApi(`/api_test/users/${encodeURIComponent(uid)}/cours-progres`);
  await checkPostgresApi(res);
  return await res.json() as Progres;
}

/** « J'ai fini » (la date) ou « Annuler » (null), pour ce seul chapitre. */
export async function marquerChapitre(uid: string, id: string, date: string | null): Promise<void> {
  const res = await fetchPostgresApi(`/api_test/users/${encodeURIComponent(uid)}/cours-progres`, {
    method: "PATCH",
    body: JSON.stringify({ id, date }),
  });
  await checkPostgresApi(res);
}

/** Toute l'équipe, par uid (C4) : lisible par les admins seulement. */
export async function getProgresDeLEquipe(): Promise<Record<string, Progres>> {
  const res = await fetchPostgresApi("/api_test/cours-progres");
  await checkPostgresApi(res);
  return await res.json() as Record<string, Progres>;
}

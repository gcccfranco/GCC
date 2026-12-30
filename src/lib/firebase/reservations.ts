import { FS_BASE, authHeader, checkRest, fromFsValue, lireRequete, toFsFields, type RawDoc } from "./setlists";
import { viderGardesTableau } from "@/lib/tableauDeBord/gardes";
import { personnesEcrivables } from "@/lib/access";
import { salleLue, type SalleId } from "@/lib/salles/salles";

// Réservations de salles (docs/spec-salles.md, § Modèle, lot 3) : reservations/{id}, en REST comme le reste (jamais le
// SDK WebChannel). Droits : firestore.rules (match /reservations/{id}) et src/lib/access.ts (canVoirSalles,
// canReserverSalle, canEditReservation). Une plage de dates sur un seul champ : aucun index composite.

export interface Reservation {
  id: string;
  salle: SalleId;
  /** « AAAA-MM-JJ ». */
  date: string;
  /** « HH:MM » ; `fin` > `debut`, le même jour (SA7). */
  debut: string;
  fin: string;
  /** Valeur de QUI, `equipe:<id>` (une équipe de l'organigramme) ou texte libre ancien ; avec `personnes` (AS15), les noms joints par « , » ; 200 caractères au plus (AR16). */
  pour: string;
  /** 1 à 80 caractères. */
  quoi: string;
  auteurUid: string;
  /** Le prénom de l'auteur, toujours affiché (AR16). */
  auteurNom: string;
  createdAt: string;
  updatedAt: string;
  // Lot 5, T5a (AR20) : un créneau de fête est une réservation de la Grande salle (AS14). Ces champs n'existent que sur elle.
  /** Id du programme (l'édition de la fête, `noel-2026`) ; présent = les règles de la fête s'appliquent (AR21). */
  fete?: string;
  /** Valeurs de QUI (ou « Autre… » en texte) ; `pour` en reçoit le libellé, pour Salles. */
  qui?: string[];
  note?: string;
  /** AS15 : « Des personnes… » (20 au plus) ; `pour` en porte les noms. Contrôle : `personnesEcrivables` (access.ts). */
  personnes?: { uid: string; nom: string }[];
  /** Un autre moment (SQ-B), hors de la grille de la saison. */
  libre?: boolean;
}

function fromFsReservation(raw: RawDoc): Reservation {
  const d = Object.fromEntries(Object.entries(raw.fields ?? {}).map(([k, v]) => [k, fromFsValue(v)])) as Record<string, unknown>;
  const s = (k: string) => (d[k] as string) ?? "";
  return {
    id: raw.name.split("/").pop()!,
    salle: salleLue(s("salle") as SalleId), date: s("date"), debut: s("debut"), fin: s("fin"), pour: s("pour"), quoi: s("quoi"),
    auteurUid: s("auteurUid"), auteurNom: s("auteurNom"), createdAt: s("createdAt"), updatedAt: s("updatedAt"),
    ...(typeof d.fete === "string" && { fete: d.fete, qui: (d.qui as string[]) ?? [], note: s("note") }),
    ...(Array.isArray(d.personnes) && { personnes: d.personnes as { uid: string; nom: string }[] }),
    ...(d.libre === true && { libre: true }),
  };
}

/** Les réservations d'une fête (ses créneaux de scène, AR20), par date puis heure. Un filtre d'égalité seul, sans
 *  `orderBy` : index automatique. Lecture en échec : une erreur. */
export async function listReservationsDeFete(fete: string): Promise<Reservation[]> {
  const rows = await lireRequete("", {
    from: [{ collectionId: "reservations" }],
    where: { fieldFilter: { field: { fieldPath: "fete" }, op: "EQUAL", value: { stringValue: fete } } },
  });
  if (!rows) throw new Error("Réservations illisibles");
  return rows.map(fromFsReservation).sort((a, b) => (a.date + a.debut).localeCompare(b.date + b.debut));
}

/** Les réservations de `du` à `au` compris (« AAAA-MM-JJ »), par date. Lecture en échec : une erreur. */
export async function listReservations(du: string, au: string): Promise<Reservation[]> {
  const borne = (op: string, value: string) => ({ fieldFilter: { field: { fieldPath: "date" }, op, value: { stringValue: value } } });
  const rows = await lireRequete("", {
    from: [{ collectionId: "reservations" }],
    where: { compositeFilter: { op: "AND", filters: [borne("GREATER_THAN_OR_EQUAL", du), borne("LESS_THAN_OR_EQUAL", au)] } },
    orderBy: [{ field: { fieldPath: "date" }, direction: "ASCENDING" }],
  });
  if (!rows) throw new Error("Réservations illisibles");
  return rows.map(fromFsReservation);
}

export async function createReservation(data: Omit<Reservation, "id" | "createdAt" | "updatedAt">): Promise<string> {
  if (data.personnes !== undefined && !personnesEcrivables(data.personnes)) throw new Error("personnes");
  const maintenant = new Date().toISOString();
  const res = await fetch(`${FS_BASE}/reservations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ fields: toFsFields({ ...data, createdAt: maintenant, updatedAt: maintenant }) }),
  });
  viderGardesTableau();
  await checkRest(res);
  return ((await res.json()) as RawDoc).name.split("/").pop()!;
}

/** La réservation telle qu'elle est en base, et sa version (`updateTime`), à rendre à `updateReservation` ; `null` si elle
 *  n'existe plus. Lecture en échec : une erreur. */
export async function getReservation(id: string): Promise<{ reservation: Reservation; version?: string } | null> {
  const res = await fetch(`${FS_BASE}/reservations/${id}`, { headers: await authHeader() });
  if (res.status === 404) return null;
  await checkRest(res);
  const raw = (await res.json()) as RawDoc;
  return { reservation: fromFsReservation(raw), version: raw.updateTime };
}

/** Modifie les champs donnés ; l'auteur ne change pas (les rules le refusent). `version` : le document a changé depuis
 *  → `false`, rien n'est écrit. */
export async function updateReservation(id: string, data: Partial<Omit<Reservation, "id" | "auteurUid" | "auteurNom" | "createdAt">>, version?: string): Promise<boolean> {
  if (data.personnes !== undefined && !personnesEcrivables(data.personnes)) throw new Error("personnes");
  const champs = { ...data, updatedAt: new Date().toISOString() };
  const mask = Object.keys(champs).map((k) => `updateMask.fieldPaths=${k}`).join("&");
  const res = await fetch(`${FS_BASE}/reservations/${id}?${mask}&${version ? `currentDocument.updateTime=${encodeURIComponent(version)}` : "currentDocument.exists=true"}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    // Un champ `undefined` est dans le masque mais pas dans le corps : Firestore le retire (pas de `null` écrit).
    body: JSON.stringify({ fields: toFsFields(Object.fromEntries(Object.entries(champs).filter(([, v]) => v !== undefined))) }),
  });
  viderGardesTableau();
  if (version && res.status === 400) {
    const json = (await res.clone().json().catch(() => ({}))) as { error?: { status?: string } };
    if (json.error?.status === "FAILED_PRECONDITION") return false;
  }
  await checkRest(res);
  return true;
}

export async function deleteReservation(id: string): Promise<void> {
  const res = await fetch(`${FS_BASE}/reservations/${id}`, { method: "DELETE", headers: await authHeader() });
  viderGardesTableau();
  await checkRest(res);
}

import { primaryKey, text } from "drizzle-orm/pg-core";
import { booleanText, dateText, gccImport, jsonText, numberText } from "./import";

export const evenements = gccImport.table("evenements", {
  id: text("id").primaryKey(),
  titre: text("titre"),
  type: text("type"),
  pour: text("pour"),
  date: text("date"),
  heure: text("heure"),
  heureFin: text("heure_fin"),
  dateFin: text("date_fin"),
  lieu: text("lieu"),
  salle: text("salle"),
  description: text("description"),
  liens: jsonText<unknown[]>()("liens"),
  images: jsonText<unknown[]>()("images"),
  placesMax: numberText("places_max"),
  inscriptions: text("inscriptions"),
  inscriptionDebut: text("inscription_debut"),
  inscriptionFin: text("inscription_fin"),
  inscriptionOuverte: booleanText("inscription_ouverte"),
  sansCompte: booleanText("sans_compte"),
  lienExterne: text("lien_externe"),
  contact: text("contact"),
  organisateurUid: text("organisateur_uid"),
  organisateurNom: text("organisateur_nom"),
  epingle: booleanText("epingle"),
  expiresAt: text("expires_at"),
  compteRendu: jsonText<unknown>()("compte_rendu"),
  deplacement: jsonText<unknown>()("deplacement"),
  inscrits: numberText("inscrits"),
  inscritsSansCompte: numberText("inscrits_sans_compte"),
  reunion: booleanText("reunion"),
  createdAt: dateText("created_at"),
  updatedAt: dateText("updated_at"),
});

export const evenementInscription = gccImport.table(
  "evenement_inscriptions",
  {
    evenementId: text("evenement_id").notNull().references(() => evenements.id),
    id: text("id").notNull(),
    uid: text("uid"),
    nom: text("nom"),
    invites: numberText("invites"),
    createdAt: dateText("created_at"),
  },
  (table) => [primaryKey({ columns: [table.evenementId, table.id] })],
);

export type EvenementRow = typeof evenements.$inferSelect;
export type NouvelEvenement = typeof evenements.$inferInsert;
export type EvenementInscriptionRow = typeof evenementInscription.$inferSelect;

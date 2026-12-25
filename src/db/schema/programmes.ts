import { primaryKey, text } from "drizzle-orm/pg-core";
import { booleanText, dateText, gccImport, jsonText, numberText } from "./import";

export const programmes = gccImport.table("programmes", {
  id: text("id").primaryKey(),
  nom: text("nom"),
  jourJ: text("jour_j"),
  debut: text("debut"),
  passages: jsonText<unknown>()("passages"),
  createdBy: text("created_by"),
  updatedAt: dateText("updated_at"),
  fin: text("fin"),
  plages: jsonText<unknown>()("plages"),
  duree: numberText("duree"),
  quiAutorises: jsonText<unknown>()("qui_autorises"),
  ouvert: booleanText("ouvert"),
  fermees: booleanText("fermees"),
  fete: text("fete"),
  annee: numberText("annee"),
  modifiePar: text("modifie_par"),
  image: text("image"),
  aImage: booleanText("a_image"),
  visible: booleanText("visible"),
});

export const programmeCreneaux = gccImport.table(
  "programme_creneaux",
  {
    programmeId: text("programme_id").notNull().references(() => programmes.id),
    id: text("id").notNull(),
    dimanche: text("dimanche"),
    debut: text("debut"),
    fin: text("fin"),
    libre: booleanText("libre"),
    quoi: text("quoi"),
    qui: jsonText<unknown>()("qui"),
    personnes: jsonText<unknown>()("personnes"),
    note: text("note"),
    auteurUid: text("auteur_uid"),
    auteurNom: text("auteur_nom"),
    createdAt: dateText("created_at"),
    updatedAt: dateText("updated_at"),
  },
  (table) => [primaryKey({ columns: [table.programmeId, table.id] })],
);

export type ProgrammeRow = typeof programmes.$inferSelect;
export type ProgrammeCreneauRow = typeof programmeCreneaux.$inferSelect;

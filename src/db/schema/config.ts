import { booleanText, gccImport } from "./import";
import { text } from "drizzle-orm/pg-core";

export const appConfig = gccImport.table("config", {
  id: text("id").primaryKey(), // une seule ligne : "app"
  registrationOpen: booleanText("registration_open"),
});

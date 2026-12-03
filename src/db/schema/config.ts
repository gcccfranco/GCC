import { boolean, pgTable, text } from "drizzle-orm/pg-core";

export const appConfig = pgTable("app_config", {
  id: text("id").primaryKey(), // une seule ligne : "app"
  registrationOpen: boolean("registration_open").notNull().default(true),
});

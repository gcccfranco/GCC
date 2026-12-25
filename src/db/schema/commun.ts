import { sql } from "drizzle-orm";
import { text, timestamp } from "drizzle-orm/pg-core";

export const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());

export const liste = (nom: string) => text(nom).array().notNull().default(sql`'{}'::text[]`);

export const horodatage = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

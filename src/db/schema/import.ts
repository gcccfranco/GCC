import { customType, pgSchema } from "drizzle-orm/pg-core";

export const gccImport = pgSchema("gcc_import");

export const jsonText = <T>() =>
  customType<{ data: T; driverData: string }>({
    dataType: () => "text",
    toDriver: (value) => JSON.stringify(value),
    fromDriver: (value) => {
      const v = (value ?? "").trim();
      if (v === "") return [] as unknown as T; // cellule vide → tableau vide
      try {
        return JSON.parse(v) as T;
      } catch {
        throw new Error(`JSON invalide dans gcc_import : "${value}"`);
      }
    },
  });

export const booleanText = customType<{ data: boolean; driverData: string }>({
  dataType: () => "text",
  toDriver: (value) => (value ? "true" : "false"),
  fromDriver: (value) => {
    if (value === "true" || value === "t" || value === "1") return true;
    if (value === "false" || value === "f" || value === "0" || value === "") return false;
    throw new Error(`Valeur booléenne invalide dans gcc_import : ${value}`);
  },
});

export const dateText = customType<{ data: Date; driverData: string }>({
  dataType: () => "text",
  toDriver: (value) => value.toISOString(),
  fromDriver: (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error(`Date invalide dans gcc_import : ${value}`);
    return date;
  },
});

export const numberText = customType<{ data: number; driverData: string }>({
  dataType: () => "text",
  toDriver: (value) => String(value),
  fromDriver: (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`Nombre invalide dans gcc_import : ${value}`);
    return number;
  },
});

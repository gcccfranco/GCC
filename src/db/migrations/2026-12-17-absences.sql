CREATE SCHEMA IF NOT EXISTS gcc_import;

CREATE TABLE IF NOT EXISTS gcc_import.absences (
  id text PRIMARY KEY,
  uid text NOT NULL,
  du text NOT NULL CHECK (du ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  au text NOT NULL CHECK (au ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  motif text CHECK (motif IS NULL OR char_length(motif) <= 200),
  CHECK (du <= au)
);

CREATE INDEX IF NOT EXISTS absences_uid_du_idx ON gcc_import.absences (uid, du);

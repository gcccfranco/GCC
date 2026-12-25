ALTER TABLE gcc_import.setlists
  ADD COLUMN IF NOT EXISTS roles_partage text,
  ADD COLUMN IF NOT EXISTS supprimee_le text,
  ADD COLUMN IF NOT EXISTS supprimee_par text;

CREATE TABLE IF NOT EXISTS gcc_import.setlist_history (
  setlist_id text NOT NULL,
  id text NOT NULL,
  author_uid text,
  author_name text,
  at text,
  changes text,
  PRIMARY KEY (setlist_id, id)
);

CREATE TABLE IF NOT EXISTS gcc_import.setlist_versions (
  setlist_id text NOT NULL,
  uid text NOT NULL,
  author_uid text,
  author_name text,
  items text,
  choices text,
  updated_at text,
  PRIMARY KEY (setlist_id, uid)
);

ALTER TABLE gcc_import.users
  ADD COLUMN IF NOT EXISTS groupe text,
  ADD COLUMN IF NOT EXISTS remplit_par_role text,
  ADD COLUMN IF NOT EXISTS publie_par_role text,
  ADD COLUMN IF NOT EXISTS notifie_par_role text,
  ADD COLUMN IF NOT EXISTS sous_equipes text,
  ADD COLUMN IF NOT EXISTS referent_sous text,
  ADD COLUMN IF NOT EXISTS lieux_louange text,
  ADD COLUMN IF NOT EXISTS lieux_regie text,
  ADD COLUMN IF NOT EXISTS joue text,
  ADD COLUMN IF NOT EXISTS responsabilites text,
  ADD COLUMN IF NOT EXISTS created_at text;

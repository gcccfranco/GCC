-- Champs Firestore utilisés par les préférences et l'accueil, ajoutés aux tables importées.
ALTER TABLE gcc_import.notif_prefs
  ADD COLUMN IF NOT EXISTS evenements text,
  ADD COLUMN IF NOT EXISTS taches text,
  ADD COLUMN IF NOT EXISTS petit_dej text;

ALTER TABLE gcc_import.onboarding
  ADD COLUMN IF NOT EXISTS version text;

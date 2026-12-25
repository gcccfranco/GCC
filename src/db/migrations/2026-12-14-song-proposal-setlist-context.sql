ALTER TABLE gcc_import.song_proposals
  ADD COLUMN IF NOT EXISTS setlist_id text,
  ADD COLUMN IF NOT EXISTS setlist_titre text;

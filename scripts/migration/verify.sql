-- Comptages par table
SELECT 'absences' AS table_name, count(*) AS rows FROM gcc_import.absences
UNION ALL SELECT 'annotations', count(*) FROM gcc_import.annotations
UNION ALL SELECT 'back_office', count(*) FROM gcc_import.back_office
UNION ALL SELECT 'config', count(*) FROM gcc_import.config
UNION ALL SELECT 'cours_progres', count(*) FROM gcc_import.cours_progres
UNION ALL SELECT 'equipes', count(*) FROM gcc_import.equipes
UNION ALL SELECT 'evenements', count(*) FROM gcc_import.evenements
UNION ALL SELECT 'evenement_inscriptions', count(*) FROM gcc_import.evenement_inscriptions
UNION ALL SELECT 'groupes', count(*) FROM gcc_import.groupes
UNION ALL SELECT 'harmonie', count(*) FROM gcc_import.harmonie
UNION ALL SELECT 'harmonie_rejets', count(*) FROM gcc_import.harmonie_rejets
UNION ALL SELECT 'notif_log', count(*) FROM gcc_import.notif_log
UNION ALL SELECT 'notif_prefs', count(*) FROM gcc_import.notif_prefs
UNION ALL SELECT 'notifications', count(*) FROM gcc_import.notifications
UNION ALL SELECT 'onboarding', count(*) FROM gcc_import.onboarding
UNION ALL SELECT 'partitions', count(*) FROM gcc_import.partitions
UNION ALL SELECT 'partition_choices', count(*) FROM gcc_import.partition_choices
UNION ALL SELECT 'petit_dej', count(*) FROM gcc_import.petit_dej
UNION ALL SELECT 'planning_releases', count(*) FROM gcc_import.planning_releases
UNION ALL SELECT 'plannings', count(*) FROM gcc_import.plannings
UNION ALL SELECT 'planning_dimanches', count(*) FROM gcc_import.planning_dimanches
UNION ALL SELECT 'planning_history', count(*) FROM gcc_import.planning_history
UNION ALL SELECT 'push_subscriptions', count(*) FROM gcc_import.push_subscriptions
UNION ALL SELECT 'programmes', count(*) FROM gcc_import.programmes
UNION ALL SELECT 'programme_creneaux', count(*) FROM gcc_import.programme_creneaux
UNION ALL SELECT 'reports', count(*) FROM gcc_import.reports
UNION ALL SELECT 'reservations', count(*) FROM gcc_import.reservations
UNION ALL SELECT 'setlists', count(*) FROM gcc_import.setlists
UNION ALL SELECT 'setlist_history', count(*) FROM gcc_import.setlist_history
UNION ALL SELECT 'setlist_versions', count(*) FROM gcc_import.setlist_versions
UNION ALL SELECT 'song_proposals', count(*) FROM gcc_import.song_proposals
UNION ALL SELECT 'survey_responses', count(*) FROM gcc_import.survey_responses
UNION ALL SELECT 'usage', count(*) FROM gcc_import.usage
UNION ALL SELECT 'users', count(*) FROM gcc_import.users
ORDER BY table_name;

-- FK enfant -> parent
SELECT 'evenement_inscriptions' AS table_name, count(*) AS orphan_rows
FROM gcc_import.evenement_inscriptions x
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.evenements p WHERE p.id = x.evenement_id)
UNION ALL
SELECT 'harmonie_rejets', count(*)
FROM gcc_import.harmonie_rejets x
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.harmonie p WHERE p.id = x.harmonie_id)
UNION ALL
SELECT 'planning_dimanches', count(*)
FROM gcc_import.planning_dimanches x
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.plannings p WHERE p.id = x.planning_id)
UNION ALL
SELECT 'planning_history', count(*)
FROM gcc_import.planning_history x
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.plannings p WHERE p.id = x.planning_id)
UNION ALL
SELECT 'programme_creneaux', count(*)
FROM gcc_import.programme_creneaux x
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.programmes p WHERE p.id = x.programme_id)
UNION ALL
SELECT 'setlist_history', count(*)
FROM gcc_import.setlist_history x
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.setlists p WHERE p.id = x.setlist_id)
UNION ALL
SELECT 'setlist_versions', count(*)
FROM gcc_import.setlist_versions x
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.setlists p WHERE p.id = x.setlist_id);

-- Références texte vers users : aucune FK réelle
SELECT 'push_subscriptions.uid' AS reference_name, count(*) AS orphan_rows
FROM gcc_import.push_subscriptions x
WHERE x.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.uid)
UNION ALL SELECT 'reports.author_id', count(*) FROM gcc_import.reports x
WHERE x.author_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.author_id)
UNION ALL SELECT 'setlists.owner_id', count(*) FROM gcc_import.setlists x
WHERE x.owner_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.owner_id)
UNION ALL SELECT 'setlist_versions.author_uid', count(*) FROM gcc_import.setlist_versions x
WHERE x.author_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.author_uid)
UNION ALL SELECT 'setlist_history.author_uid', count(*) FROM gcc_import.setlist_history x
WHERE x.author_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.author_uid)
UNION ALL SELECT 'song_proposals.author_id', count(*) FROM gcc_import.song_proposals x
WHERE x.author_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.author_id)
UNION ALL SELECT 'song_proposals.setlist_id', count(*) FROM gcc_import.song_proposals x
WHERE x.setlist_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.setlists s WHERE s.id = x.setlist_id)
UNION ALL SELECT 'survey_responses.uid', count(*) FROM gcc_import.survey_responses x
WHERE x.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.uid)
UNION ALL SELECT 'notif_log.uid', count(*) FROM gcc_import.notif_log x
WHERE x.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.uid)
UNION ALL SELECT 'notif_log.evenement_id', count(*) FROM gcc_import.notif_log x
WHERE x.evenement_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.evenements e WHERE e.id = x.evenement_id)
UNION ALL SELECT 'notif_log.setlist_id', count(*) FROM gcc_import.notif_log x
WHERE x.setlist_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.setlists s WHERE s.id = x.setlist_id)
UNION ALL SELECT 'evenements.organisateur_uid', count(*) FROM gcc_import.evenements x
WHERE x.organisateur_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.organisateur_uid)
UNION ALL SELECT 'evenement_inscriptions.uid', count(*) FROM gcc_import.evenement_inscriptions x
WHERE x.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.uid)
UNION ALL SELECT 'groupes.par_uid', count(*) FROM gcc_import.groupes x
WHERE x.par_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.par_uid)
UNION ALL SELECT 'harmonie_rejets.uid', count(*) FROM gcc_import.harmonie_rejets x
WHERE x.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.uid)
UNION ALL SELECT 'partitions.owner_uid', count(*) FROM gcc_import.partitions x
WHERE x.owner_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.owner_uid)
UNION ALL SELECT 'partition_choices.uid', count(*) FROM gcc_import.partition_choices x
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.uid)
UNION ALL SELECT 'petit_dej.uid', count(*) FROM gcc_import.petit_dej x
WHERE x.uid IS NOT NULL AND x.uid <> ''
  AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.uid)
UNION ALL SELECT 'petit_dej.auteur_uid', count(*) FROM gcc_import.petit_dej x
WHERE x.auteur_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.auteur_uid)
UNION ALL SELECT 'planning_releases.updated_by', count(*) FROM gcc_import.planning_releases x
WHERE x.updated_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.updated_by)
UNION ALL SELECT 'planning_history.author_uid', count(*) FROM gcc_import.planning_history x
WHERE x.author_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.author_uid)
UNION ALL SELECT 'programmes.created_by', count(*) FROM gcc_import.programmes x
WHERE x.created_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.created_by)
UNION ALL SELECT 'programme_creneaux.auteur_uid', count(*) FROM gcc_import.programme_creneaux x
WHERE x.auteur_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.auteur_uid)
UNION ALL SELECT 'reservations.auteur_uid', count(*) FROM gcc_import.reservations x
WHERE x.auteur_uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.auteur_uid)
UNION ALL SELECT 'reservations.fete', count(*) FROM gcc_import.reservations x
WHERE x.fete IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.programmes p WHERE p.id = x.fete)
UNION ALL SELECT 'setlists.supprimee_par', count(*) FROM gcc_import.setlists x
WHERE x.supprimee_par IS NOT NULL AND NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = x.supprimee_par)
UNION ALL SELECT 'notifications.recipients', count(*) FROM (
  SELECT u.uid
  FROM gcc_import.notifications n
  CROSS JOIN LATERAL jsonb_array_elements_text(n.recipients::jsonb) AS u(uid)
  WHERE n.recipients IS NOT NULL
) r
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = r.uid)
UNION ALL SELECT 'setlists.editeurs', count(*) FROM (
  SELECT u.uid
  FROM gcc_import.setlists s
  CROSS JOIN LATERAL jsonb_array_elements_text(s.editeurs::jsonb) AS u(uid)
  WHERE s.editeurs IS NOT NULL
) r
WHERE NOT EXISTS (SELECT 1 FROM gcc_import.users u WHERE u.id = r.uid);

-- Doublons de clés composites (les PK doivent déjà les empêcher)
SELECT 'evenement_inscriptions' AS table_name, count(*) AS duplicate_groups
FROM (
  SELECT evenement_id, id FROM gcc_import.evenement_inscriptions
  GROUP BY evenement_id, id HAVING count(*) > 1
) d
UNION ALL SELECT 'harmonie_rejets', count(*) FROM (
  SELECT harmonie_id, id FROM gcc_import.harmonie_rejets
  GROUP BY harmonie_id, id HAVING count(*) > 1
) d
UNION ALL SELECT 'planning_dimanches', count(*) FROM (
  SELECT planning_id, id FROM gcc_import.planning_dimanches
  GROUP BY planning_id, id HAVING count(*) > 1
) d
UNION ALL SELECT 'planning_history', count(*) FROM (
  SELECT planning_id, id FROM gcc_import.planning_history
  GROUP BY planning_id, id HAVING count(*) > 1
) d
UNION ALL SELECT 'programme_creneaux', count(*) FROM (
  SELECT programme_id, id FROM gcc_import.programme_creneaux
  GROUP BY programme_id, id HAVING count(*) > 1
) d
UNION ALL SELECT 'setlist_history', count(*) FROM (
  SELECT setlist_id, id FROM gcc_import.setlist_history
  GROUP BY setlist_id, id HAVING count(*) > 1
) d
UNION ALL SELECT 'setlist_versions', count(*) FROM (
  SELECT setlist_id, uid FROM gcc_import.setlist_versions
  GROUP BY setlist_id, uid HAVING count(*) > 1
) d;

-- Échantillons : id + hash de ligne, sans afficher de données personnelles
SELECT id, md5(row_to_json(t)::text) AS row_hash FROM gcc_import.users t ORDER BY id LIMIT 3;
SELECT id, md5(row_to_json(t)::text) AS row_hash FROM gcc_import.setlists t ORDER BY id LIMIT 3;
SELECT id, md5(row_to_json(t)::text) AS row_hash FROM gcc_import.evenements t ORDER BY id LIMIT 3;
SELECT id, md5(row_to_json(t)::text) AS row_hash FROM gcc_import.programmes t ORDER BY id LIMIT 3;

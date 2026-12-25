CREATE SCHEMA "gcc_import";
--> statement-breakpoint
CREATE TABLE "gcc_import"."absences" (
	"id" text PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"du" text NOT NULL,
	"au" text NOT NULL,
	"motif" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."annotations" (
	"id" text PRIMARY KEY NOT NULL,
	"strokes" text,
	"updated_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."back_office" (
	"id" text PRIMARY KEY NOT NULL,
	"maj_le" text,
	"tableau_de_bord" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."config" (
	"id" text PRIMARY KEY NOT NULL,
	"registration_open" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."cours_progres" (
	"id" text PRIMARY KEY NOT NULL,
	"fini" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."equipes" (
	"id" text PRIMARY KEY NOT NULL,
	"par_nom" text,
	"par_uid" text,
	"membres" text,
	"updated_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."evenement_inscriptions" (
	"evenement_id" text NOT NULL,
	"id" text NOT NULL,
	"uid" text,
	"nom" text,
	"invites" text,
	"created_at" text,
	CONSTRAINT "evenement_inscriptions_evenement_id_id_pk" PRIMARY KEY("evenement_id","id")
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."evenements" (
	"id" text PRIMARY KEY NOT NULL,
	"titre" text,
	"type" text,
	"pour" text,
	"date" text,
	"heure" text,
	"heure_fin" text,
	"date_fin" text,
	"lieu" text,
	"salle" text,
	"description" text,
	"liens" text,
	"images" text,
	"places_max" text,
	"inscriptions" text,
	"inscription_debut" text,
	"inscription_fin" text,
	"inscription_ouverte" text,
	"sans_compte" text,
	"lien_externe" text,
	"contact" text,
	"organisateur_uid" text,
	"organisateur_nom" text,
	"epingle" text,
	"expires_at" text,
	"compte_rendu" text,
	"deplacement" text,
	"inscrits" text,
	"inscrits_sans_compte" text,
	"reunion" text,
	"created_at" text,
	"updated_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."groupes" (
	"id" text PRIMARY KEY NOT NULL,
	"president" text,
	"vp" text,
	"max_vp" text,
	"roles" text,
	"updated_at" text,
	"par_uid" text,
	"par_nom" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."harmonie" (
	"id" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."harmonie_rejets" (
	"harmonie_id" text NOT NULL,
	"id" text NOT NULL,
	"suggestion" text,
	"uid" text,
	"auteur" text,
	"cree_le" text,
	CONSTRAINT "harmonie_rejets_harmonie_id_id_pk" PRIMARY KEY("harmonie_id","id")
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."notif_log" (
	"id" text PRIMARY KEY NOT NULL,
	"at" text,
	"uid" text,
	"date" text,
	"moment" text,
	"kind" text,
	"evenement_id" text,
	"pour" text,
	"recipients" text,
	"setlist_id" text,
	"tag" text,
	"last_sent_at" text,
	"recipients_count" text,
	"envoye_le" text,
	"jeton_creation" text,
	"partage_prevenus" text,
	"planning" text,
	"tri" text,
	"year" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."notif_prefs" (
	"id" text PRIMARY KEY NOT NULL,
	"lang" text,
	"reminders" text,
	"setlists" text,
	"annonces" text,
	"evenements" text,
	"taches" text,
	"petit_dej" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text,
	"body" text,
	"url" text,
	"kind" text,
	"recipients" text,
	"everyone" text,
	"created_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."onboarding" (
	"id" text PRIMARY KEY NOT NULL,
	"vu" text,
	"version" text,
	"le" text,
	"seen_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."partition_choices" (
	"id" text PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"choices" text,
	"partage_tout" text,
	"updated_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."partitions" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_uid" text,
	"owner_name" text,
	"base" text,
	"content" text,
	"structure" text,
	"section_origins" text,
	"jianpu_chords" text,
	"key" text,
	"traits" text,
	"shared_with" text,
	"shared_traits" text,
	"updated_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."petit_dej" (
	"id" text PRIMARY KEY NOT NULL,
	"dimanche" text,
	"nom" text,
	"uid" text,
	"auteur_uid" text,
	"cree_le" text,
	"modifie_le" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."planning_releases" (
	"id" text PRIMARY KEY NOT NULL,
	"published" text,
	"annonces" text,
	"updated_at" text,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."planning_dimanches" (
	"planning_id" text NOT NULL,
	"id" text NOT NULL,
	"date" text,
	"modifie_le" text,
	"modifie_par" text,
	"batterie" text,
	"cajon_batterie" text,
	"choriste1" text,
	"choriste2" text,
	"choriste3" text,
	"guitare" text,
	"guitariste" text,
	"musiciens" text,
	"orateur" text,
	"percussion" text,
	"pianiste" text,
	"piano" text,
	"ppt" text,
	"presidence" text,
	"sainte_cene" text,
	"sono" text,
	"sono_live" text,
	"theme" text,
	"traduction" text,
	CONSTRAINT "planning_dimanches_planning_id_id_pk" PRIMARY KEY("planning_id","id")
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."planning_history" (
	"planning_id" text NOT NULL,
	"id" text NOT NULL,
	"author_uid" text,
	"author_name" text,
	"at" text,
	"changes" text,
	CONSTRAINT "planning_history_planning_id_id_pk" PRIMARY KEY("planning_id","id")
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."plannings" (
	"id" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."push_subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"uid" text,
	"endpoint" text,
	"p256dh" text,
	"auth" text,
	"ua" text,
	"created_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."programme_creneaux" (
	"programme_id" text NOT NULL,
	"id" text NOT NULL,
	"dimanche" text,
	"debut" text,
	"fin" text,
	"libre" text,
	"quoi" text,
	"qui" text,
	"personnes" text,
	"note" text,
	"auteur_uid" text,
	"auteur_nom" text,
	"created_at" text,
	"updated_at" text,
	CONSTRAINT "programme_creneaux_programme_id_id_pk" PRIMARY KEY("programme_id","id")
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."programmes" (
	"id" text PRIMARY KEY NOT NULL,
	"nom" text,
	"jour_j" text,
	"debut" text,
	"passages" text,
	"created_by" text,
	"updated_at" text,
	"fin" text,
	"plages" text,
	"duree" text,
	"qui_autorises" text,
	"ouvert" text,
	"fermees" text,
	"fete" text,
	"annee" text,
	"modifie_par" text,
	"image" text,
	"a_image" text,
	"visible" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."reports" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text,
	"title" text,
	"description" text,
	"song_slug" text,
	"song_title" text,
	"page_url" text,
	"author_id" text,
	"author_name" text,
	"author_email" text,
	"created_at" text,
	"status" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."reservations" (
	"id" text PRIMARY KEY NOT NULL,
	"salle" text,
	"date" text,
	"debut" text,
	"fin" text,
	"pour" text,
	"quoi" text,
	"auteur_uid" text,
	"auteur_nom" text,
	"created_at" text,
	"updated_at" text,
	"fete" text,
	"qui" text,
	"note" text,
	"personnes" text,
	"libre" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."setlists" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text,
	"leader" text,
	"category" text,
	"date" text,
	"moment" text,
	"notes" text,
	"is_draft" text,
	"owner_id" text,
	"created_at" text,
	"is_private" text,
	"language" text,
	"items" text,
	"updated_at" text,
	"maj_le" text,
	"presentation_url" text,
	"editeurs" text,
	"roles_partage" text,
	"fete" text,
	"supprimee_le" text,
	"supprimee_par" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."setlist_history" (
	"setlist_id" text NOT NULL,
	"id" text NOT NULL,
	"author_uid" text,
	"author_name" text,
	"at" text,
	"changes" text,
	CONSTRAINT "setlist_history_setlist_id_id_pk" PRIMARY KEY("setlist_id","id")
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."setlist_versions" (
	"setlist_id" text NOT NULL,
	"uid" text NOT NULL,
	"author_uid" text,
	"author_name" text,
	"items" text,
	"choices" text,
	"updated_at" text,
	CONSTRAINT "setlist_versions_setlist_id_uid_pk" PRIMARY KEY("setlist_id","uid")
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."song_proposals" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text,
	"youtube_url" text,
	"pdf_url" text,
	"author_id" text,
	"author_name" text,
	"created_at" text,
	"status" text,
	"setlist_id" text,
	"setlist_titre" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."survey_responses" (
	"id" text PRIMARY KEY NOT NULL,
	"uid" text,
	"author_email" text,
	"author_name" text,
	"created_at" text,
	"answers" text,
	"submitted" text,
	"updated_at" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."usage" (
	"id" text PRIMARY KEY NOT NULL,
	"data" text
);
--> statement-breakpoint
CREATE TABLE "gcc_import"."users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text,
	"first_name" text,
	"last_name" text,
	"planning_name" text,
	"service_roles" text,
	"annonces" text,
	"notify" text,
	"equipes" text,
	"plannings" text,
	"dans_equipes" text,
	"referent_de" text,
	"coordination" text,
	"groupe" text,
	"remplit_par_role" text,
	"publie_par_role" text,
	"notifie_par_role" text,
	"sous_equipes" text,
	"referent_sous" text,
	"lieux_louange" text,
	"lieux_regie" text,
	"joue" text,
	"responsabilites" text,
	"created_at" text
);
--> statement-breakpoint
ALTER TABLE "gcc_import"."evenement_inscriptions" ADD CONSTRAINT "evenement_inscriptions_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "gcc_import"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gcc_import"."harmonie_rejets" ADD CONSTRAINT "harmonie_rejets_harmonie_id_harmonie_id_fk" FOREIGN KEY ("harmonie_id") REFERENCES "gcc_import"."harmonie"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gcc_import"."planning_dimanches" ADD CONSTRAINT "planning_dimanches_planning_id_plannings_id_fk" FOREIGN KEY ("planning_id") REFERENCES "gcc_import"."plannings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gcc_import"."planning_history" ADD CONSTRAINT "planning_history_planning_id_plannings_id_fk" FOREIGN KEY ("planning_id") REFERENCES "gcc_import"."plannings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gcc_import"."programme_creneaux" ADD CONSTRAINT "programme_creneaux_programme_id_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "gcc_import"."programmes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gcc_import"."setlist_history" ADD CONSTRAINT "setlist_history_setlist_id_setlists_id_fk" FOREIGN KEY ("setlist_id") REFERENCES "gcc_import"."setlists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gcc_import"."setlist_versions" ADD CONSTRAINT "setlist_versions_setlist_id_setlists_id_fk" FOREIGN KEY ("setlist_id") REFERENCES "gcc_import"."setlists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "absences_uid_du_idx" ON "gcc_import"."absences" USING btree ("uid","du");
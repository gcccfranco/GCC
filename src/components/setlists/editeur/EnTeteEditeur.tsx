"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CalendarDays, ChevronDown, ChevronLeft, Globe, Lock, Mic, Pencil, Users } from "lucide-react";
import { categoryColor } from "@/lib/serviceColors";
import type { EtatEquipe } from "@/components/setlists/editeur/VoletEquipe";
import { jourEnLettres } from "@/app/evenements/scene/libelles";

// En-tête compact de l'éditeur (lot U5 bis, T3, Q5) : le formulaire devient l'en-tête de la
// colonne setlist — titre modifiable, puces Catégorie · Date (+ Matin / Soir au Campus) ·
// Présidence · Visibilité, ligne « Notes pour l'équipe ». Les règles des champs restent
// celles de SetlistForm (titre automatique, présidence du planning, « Autre »).
// Sur téléphone et tablette en portrait (T4), le fil devient « ‹ Nouvelle setlist ».

/** Ce que l'éditeur sait du passage d'une setlist de fête (docs/spec-chants-fetes.md, CF19). */
export interface ContexteFeteEditeur {
  /** « Noël 2026 », dans la langue de l'écran. */
  titreFete: string;
  /** Segment de l'adresse de la page de la fête : `/evenements/scene/{fete}`. */
  fete: string;
  /** Catégorie de la setlist (« Noël », « Pâques »). */
  categorie: string;
  jour: string;
  /** Rang du passage dans l'ordre de passage ; `null` s'il n'y est plus. */
  numero: number | null;
  titrePassage: string;
  /** Titre de la setlist dans la langue de l'écran (CF10). */
  titreAffiche: string;
  /** Ouvert depuis « Saisir les chants » : « ‹ Noël 2026 » ramène à la page de la fête. */
  depuisFete: boolean;
}

export interface ChampsEnTete {
  isEdit: boolean;
  title: string;
  setTitle: (v: string) => void;
  category: string;
  onCategoryChange: (c: string) => void;
  categoriesReservees: string[];
  categoriesLibres: string[];
  date: string;
  onDateChange: (v: string) => void;
  moment: "matin" | "soir" | undefined;
  setMoment: (m: "matin" | "soir" | undefined) => void;
  leader: string;
  setLeader: (v: string) => void;
  leaderOther: boolean;
  categoryLeaders: string[];
  onLeaderSelect: (v: string) => void;
  isPrivate: boolean;
  setIsPrivate: (v: boolean) => void;
  /** Seuls le propriétaire et les admins (qui peuvent supprimer) changent la visibilité et la catégorie : pour l'équipe, en lecture. */
  visibiliteLecture: boolean;
  /** Copie privée dans une catégorie où l'on ne crée pas (SC1.3) : la visibilité reste « privée ». */
  resteePrivee?: boolean;
  /** L'équipe de la setlist, et l'ouverture de sa vue (posée par l'éditeur qui tient le volet). */
  equipe: EtatEquipe;
  ouvrirEquipe?: () => void;
  notes: string;
  setNotes: (v: string) => void;
  /** Pas connecté : la catégorie demande une connexion. */
  needsAuth: boolean;
  /** Connecté, ou chargement fini sans compte (message de la setlist privée). */
  connecte: boolean;
  authLoading: boolean;
  loginFrom: string;
  /** Setlist d'un passage de fête : titre, catégorie et date ne se changent pas ici, ni la visibilité ni l'équipe. */
  fete?: ContexteFeteEditeur;
}

const puce =
  "relative inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-background pl-3.5 pr-9 text-sm font-semibold text-foreground focus-within:ring-2 focus-within:ring-ring/40";
// `field-sizing` : la puce prend la largeur du choix affiché, pas celle de la plus longue option.
const selectDePuce = "appearance-none bg-transparent pr-0 focus:outline-none cursor-pointer [field-sizing:content]";

function Chevron() {
  return <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />;
}

function Puce({ icone, children }: { icone: ReactNode; children: ReactNode }) {
  return (
    <span className={puce}>
      {icone}
      {children}
      <Chevron />
    </span>
  );
}

/** « Dim. 18 octobre » (fr), « 10月18日周日 » (中文). */
function jourCourt(iso: string, langue: string): string {
  if (!iso) return "";
  const texte = new Intl.DateTimeFormat(langue === "zh-CN" ? "zh-CN" : "fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "long",
  }).format(new Date(`${iso}T12:00:00`));
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** « Musiques et danses : sur la page de Noël 2026 » : elles se tiennent sur la ligne du passage, pas ici (CF19). */
export function LienMusiquesEtDanses({ fete }: { fete: ContexteFeteEditeur }) {
  const { t } = useTranslation();
  return (
    <p className="mt-4 text-sm text-muted-foreground">
      <Link href={`/evenements/scene/${fete.fete}`} className="underline underline-offset-2 hover:text-foreground">
        {t("setlists.fete.musiquesSur", { fete: fete.titreFete })}
      </Link>
    </p>
  );
}

export function EnTeteEditeur({
  champs: c,
  retour,
}: {
  champs: ChampsEnTete;
  /** Feuilles (T4) : « ‹ Nouvelle setlist » au lieu du fil ; en modification, le
   *  retour envoie le changement en cours (comme « Terminé »). */
  retour?: { onClick?: () => void };
}) {
  const { t, i18n } = useTranslation();
  const titreRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const nomPage = t(c.isEdit ? "setlists.form.titleEdit" : "setlists.form.titleNew");
  const rondRetour =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  const f = c.fete;
  // Setlist de fête ouverte depuis la page de la fête : « ‹ Noël 2026 » y ramène (CF19) ; l'enregistrement
  // en cours part au démontage de l'éditeur.
  const retourFete = f?.depuisFete ? (
    <div className="flex items-center gap-2.5 text-base font-medium text-muted-foreground">
      <Link href={`/evenements/scene/${f.fete}`} aria-label={t("common.buttons.back")} className={rondRetour}>
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </Link>
      <span>{f.titreFete}</span>
    </div>
  ) : null;

  return (
    <div className="space-y-3.5">
      {retourFete ?? (retour ? (
        <div className="flex items-center gap-2.5 text-base font-medium text-muted-foreground">
          {retour.onClick ? (
            <button type="button" onClick={retour.onClick} aria-label={t("common.buttons.back")} className={rondRetour}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
          ) : (
            <Link href="/setlists" aria-label={t("common.buttons.back")} className={rondRetour}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Link>
          )}
          <span>{nomPage}</span>
        </div>
      ) : (
        <nav aria-label={t("setlists.editeur.fil")} className="text-sm text-muted-foreground">
          <Link href="/setlists" className="hover:text-foreground hover:underline">{t("common.header.setlists")}</Link>
          <span aria-hidden> › </span>
          <span>{nomPage}</span>
        </nav>
      ))}

      {f ? (
        <h1 className="text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{f.titreAffiche}</h1>
      ) : (
        <div className="flex items-center gap-2">
          <input
            ref={titreRef}
            type="text"
            value={c.title}
            onChange={(e) => c.setTitle(e.target.value)}
            aria-label={t("setlists.form.titleLabel")}
            placeholder={t("setlists.form.titlePlaceholder")}
            className="min-w-0 max-w-full rounded-lg bg-transparent text-xl sm:text-2xl [field-sizing:content] font-bold leading-tight tracking-tight text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => titreRef.current?.focus()}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      )}

      {f && (
        <div className="flex flex-wrap gap-2">
          {/* Catégorie, jour et passage : non modifiables (CF19) ; seule la présidence se change. */}
          <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-background px-3.5 text-sm font-semibold text-foreground">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: categoryColor(f.categorie) }} aria-hidden />
            {[
              t("categories." + f.categorie, { defaultValue: f.categorie }),
              jourEnLettres(f.jour, i18n.language),
              f.numero ? t("setlists.fete.passageN", { n: f.numero }) : null,
              f.titrePassage,
            ].filter(Boolean).join(" · ")}
          </span>
          <label className={`${puce} pr-3.5`}>
            <Mic className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="text"
              value={c.leader}
              onChange={(e) => c.setLeader(e.target.value)}
              aria-label={t("setlists.form.leaderLabel")}
              placeholder={t("setlists.form.leaderPlaceholder")}
              className="w-36 bg-transparent text-sm font-semibold text-foreground placeholder:font-normal placeholder:text-muted-foreground focus:outline-none"
            />
          </label>
        </div>
      )}

      {!f && <div className="flex flex-wrap gap-2">
        <Puce icone={<span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.category ? categoryColor(c.category) : "hsl(var(--muted-foreground))" }} aria-hidden />}>
          <select
            value={c.category}
            onChange={(e) => c.onCategoryChange(e.target.value)}
            aria-label={t("setlists.form.categoryLabel")}
            disabled={c.visibiliteLecture}
            className={selectDePuce}
          >
            <option value="">{t("setlists.form.categoryPlaceholder")}</option>
            <optgroup label={t("setlists.form.categoryGroupRestricted")}>
              {c.categoriesReservees.map((cat) => (
                <option key={cat} value={cat}>{t("categories." + cat, { defaultValue: cat })}</option>
              ))}
            </optgroup>
            <optgroup label={t("setlists.form.categoryGroupFree")}>
              {c.categoriesLibres.map((cat) => (
                <option key={cat} value={cat}>{t("categories." + cat, { defaultValue: cat })}</option>
              ))}
            </optgroup>
          </select>
        </Puce>

        {c.category && (
          <>
            {/* Date : le jour écrit en clair ; le champ de date, transparent, est posé dessus. */}
            <span className={puce}>
              <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <span aria-hidden>{jourCourt(c.date, i18n.language) || t("setlists.form.dateLabel")}</span>
              <input
                ref={dateRef}
                type="date"
                value={c.date}
                onChange={(e) => c.onDateChange(e.target.value)}
                onClick={() => {
                  try { dateRef.current?.showPicker(); } catch { /* navigateur sans showPicker */ }
                }}
                aria-label={t("setlists.form.dateLabel")}
                className="absolute inset-0 h-full w-full cursor-pointer rounded-full opacity-0"
              />
              <Chevron />
            </span>

            {c.category === "Campus" && (
              <Puce icone={null}>
                <select
                  value={c.moment ?? ""}
                  onChange={(e) => c.setMoment((e.target.value || undefined) as "matin" | "soir" | undefined)}
                  aria-label={t("setlists.entree.moment")}
                  className={selectDePuce}
                >
                  <option value="">—</option>
                  <option value="matin">{t("setlists.entree.matin")}</option>
                  <option value="soir">{t("setlists.entree.soir")}</option>
                </select>
              </Puce>
            )}

            {c.leaderOther ? (
              // « Autre » : le nom se tape dans la puce ; le chevron est le menu des présidences, transparent, posé dessus.
              <span className={`${puce} pr-9`}>
                <Mic className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <input
                  type="text"
                  value={c.leader}
                  onChange={(e) => c.setLeader(e.target.value)}
                  aria-label={t("setlists.editeur.nomPresidence")}
                  placeholder={t("setlists.form.leaderPlaceholder")}
                  className="w-24 min-w-[4.5rem] max-w-40 bg-transparent supports-[field-sizing:content]:w-auto [field-sizing:content] text-sm font-semibold text-foreground placeholder:font-normal placeholder:text-muted-foreground focus:outline-none"
                />
                <select
                  value="__other__"
                  onChange={(e) => c.onLeaderSelect(e.target.value)}
                  aria-label={t("setlists.form.leaderLabel")}
                  className="absolute -bottom-0.5 -top-0.5 right-0 w-9 cursor-pointer appearance-none rounded-full bg-transparent opacity-0"
                >
                <option value="">{t("setlists.form.presidencePlaceholder")}</option>
                {c.categoryLeaders.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
                <option value="__other__">{t("setlists.form.presidenceOther")}</option>
                </select>
                <Chevron />
              </span>
            ) : (
              <Puce icone={<Mic className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}>
                <select
                  value={c.leader}
                  onChange={(e) => c.onLeaderSelect(e.target.value)}
                  aria-label={t("setlists.form.leaderLabel")}
                  className={selectDePuce}
                >
                <option value="">{t("setlists.form.presidencePlaceholder")}</option>
                {c.categoryLeaders.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
                <option value="__other__">{t("setlists.form.presidenceOther")}</option>
                </select>
              </Puce>
            )}
          </>
        )}

        <span className="inline-flex gap-2 whitespace-nowrap">
        <Puce icone={c.isPrivate ? <Lock className="h-4 w-4 shrink-0 text-violet-600" aria-hidden /> : <Globe className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}>
          <select
            value={c.isPrivate ? "privee" : "partagee"}
            onChange={(e) => c.setIsPrivate(e.target.value === "privee")}
            aria-label={t("setlists.form.visibilityLabel")}
            disabled={c.visibiliteLecture || c.resteePrivee}
            className={selectDePuce}
          >
            <option value="partagee">{t("setlists.editeur.partagee")}</option>
            <option value="privee">{t("setlists.editeur.privee")}</option>
          </select>
        </Puce>

        {c.ouvrirEquipe && (c.equipe.peutChanger || c.equipe.editeurs.length > 0) && (
          <button
            type="button"
            data-puce-equipe
            onClick={c.ouvrirEquipe}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-background px-3.5 text-sm font-semibold text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <Users className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            {t("setlists.equipe.puce")}
            {c.equipe.editeurs.length > 0 && ` · ${c.equipe.editeurs.length}`}
          </button>
        )}
        </span>
      </div>}

      {c.needsAuth && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            {t("setlists.form.categoryRestrictedAuthWarning")}{" "}
            <a href={`/login?from=${c.loginFrom}`} className="font-medium underline">{t("common.header.login")}</a>
          </span>
        </p>
      )}
      {c.isPrivate && (
        <p className={`text-xs ${c.connecte ? "text-muted-foreground" : "text-violet-700 dark:text-violet-400"}`}>
          {c.connecte ? t(c.equipe.editeurs.length > 0 ? "setlists.equipe.priveeAvecEquipe" : "setlists.form.privateToggle") : !c.authLoading ? t("setlists.form.privateLoginRequired") : null}
        </p>
      )}

      <label className="block">
        <span className="mb-1.5 block text-sm text-muted-foreground">{t("setlists.editeur.notes")}</span>
        <textarea
          rows={2}
          value={c.notes}
          onChange={(e) => c.setNotes(e.target.value)}
          placeholder={t("setlists.form.notesPlaceholder")}
          className="block min-h-11 max-h-[84px] w-full resize-none overflow-y-auto rounded-xl border border-border bg-background px-3.5 py-2.5 text-base leading-snug text-foreground [field-sizing:content] placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
        />
      </label>
    </div>
  );
}

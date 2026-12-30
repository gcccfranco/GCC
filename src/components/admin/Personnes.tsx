"use client";

// Équipes › Personnes (lot U6, B2 ; bloc « Membres » sorti de `admin/page.tsx`,
// l. 794-1075) : liste, fiche, droits. Admins seuls (users/{uid}).
// Agencement v18 (B9 de docs/spec-agencement-v18.md) : les morceaux (données, filtres, ligne,
// formulaire) sont exportés pour `PersonnesVolets` (Back-Office › Équipes › Personnes, en deux
// volets) ; `Personnes` les assemble comme avant pour l'ancienne administration.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { TOUCHER_44 } from "@/lib/toucher44";
import { ChevronDown, ChevronRight, ChevronUp, UserRound } from "lucide-react";
import { listProfiles, saveProfile } from "@/lib/firebase/users";
import { listGroupes } from "@/lib/firebase/groupes";
import { groupeDe } from "@/lib/groupes/organigramme";
import { FILTRE_SANS_GROUPE, correspondAuFiltreGroupe, filtresPersonnes, libellePoste, postesDeCompte } from "@/lib/groupes/personnes";
import { groupeDef, groupeDeLaCategorie } from "@/lib/groupes/table";
import type { OrganigrammeGroupe } from "@/types/groupe";
import { isAdminUser } from "@/lib/access";
import {
  loadPlanningData,
  collectPlanningNames,
  deriveServiceRolesFromPlanning,
  type PlanningData,
  normalizeName,
} from "@/lib/planning/names";
import { IdentityFields, PlanningNameField, ProfileFields, type ProfileFormValue } from "@/components/auth/ProfileFields";
import Link from "next/link";
import { CeQueCaOuvre } from "@/components/equipes/OrganigrammeLouange";
import { SERVICE_LIEUX } from "@/types/user";
import { type ServiceRole, type UserProfile } from "@/types/user";
import { EDD_CLASSES } from "@/lib/planning/utils";
import { NOTIFY_ALL, NOTIFY_GROUPS } from "@/lib/push/audiences";
import { categoryColor } from "@/lib/serviceColors";
import { BACK_OFFICE } from "@/lib/backOffice";
import { Button } from "@/components/ui/button";
import { ChampRecherche } from "@/components/layout/ChampRecherche";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { OngletsRail, Pilules } from "@/components/layout/Onglets";
import { Menu, type GroupeMenu } from "@/components/ui/menu";
import { Pill } from "./commun";
import { libelleAudience, libelleRole, libelleService } from "./libelles";
import { EchecLecture } from "@/components/layout/EchecLecture";
import { EtatVide } from "@/components/layout/EtatVide"

function profileToForm(p: UserProfile): ProfileFormValue {
  return {
    firstName: p.firstName,
    lastName: p.lastName,
    planningName: p.planningName,
    serviceRoles: p.serviceRoles,
  };
}

/** Les filtres de la liste : Amour, Joie et « Sans groupe » s'y ajoutent interrupteur ouvert (OG-D). */
const FILTERS = filtresPersonnes();

// Une inscription est « nouvelle » pendant ses 7 premiers jours.
const NEW_DAYS = 7;
export function isRecent(d?: Date): boolean {
  return !!d && Date.now() - d.getTime() < NEW_DAYS * 86_400_000;
}

/** Les données de Personnes : profils, plannings (lus une fois). */
export function useDonneesPersonnes() {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  /** Les comptes n'ont jamais pu être lus : l'écran le dit, au lieu d'annoncer zéro inscrit. */
  const [illisible, setIllisible] = useState(false);
  const [planningNames, setPlanningNames] = useState<string[]>([]);
  const [planningData, setPlanningData] = useState<PlanningData | null>(null);
  /** Les organigrammes des groupes (interrupteur ouvert) ; `null` = pas lus (ou lecture en échec) : l'écran s'en passe. */
  const [groupes, setGroupes] = useState<OrganigrammeGroupe[] | null>(null);

  /** Relit comptes et groupes après « Changer de groupe » ; la liste reste affichée pendant ce temps. */
  const relire = useCallback((repli?: UserProfile) => {
    // Comptes illisibles : la liste d'avant reste, avec le changement qu'on vient de faire.
    listProfiles().then(setProfiles).catch(() => {
      if (repli) setProfiles((avant) => avant.map((p) => (p.uid === repli.uid ? repli : p)));
    });
    if (BACK_OFFICE) listGroupes().then((l) => setGroupes(l.map((x) => x.groupe))).catch(() => setGroupes(null));
  }, []);

  const lire = useCallback(() => {
    listProfiles().then(setProfiles).catch(() => setIllisible(true)).finally(() => setLoadingProfiles(false));
  }, []);
  const reessayer = () => { setIllisible(false); setLoadingProfiles(true); lire(); };

  useEffect(() => {
    lire();
    if (BACK_OFFICE) listGroupes().then((l) => setGroupes(l.map((x) => x.groupe))).catch(() => setGroupes(null));
    loadPlanningData().then((d) => {
      setPlanningData(d);
      setPlanningNames(collectPlanningNames(d));
    });
  }, [lire]);

  const stats = useMemo(() => {
    const allRoles = (p: UserProfile): ServiceRole[] => Object.values(p.serviceRoles).flat();
    const musiciens = profiles.filter((p) => allRoles(p).includes("musicien")).length;
    const chanteurs = profiles.filter((p) => allRoles(p).includes("chanteur")).length;
    const presidences = profiles.filter((p) => allRoles(p).includes("presidence")).length;
    const nouveaux = profiles.filter((p) => isRecent(p.createdAt)).length;
    return { musiciens, chanteurs, presidences, nouveaux };
  }, [profiles]);

  return { profiles, setProfiles, loadingProfiles, illisible, reessayer, planningNames, planningData, stats, groupes, relire };
}

/** Recherche, filtre et tri de la liste. */
export function useFiltresPersonnes(profiles: UserProfile[]) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("Tous");
  const [sort, setSort] = useState<"recent" | "name">("recent");

  const displayed = useMemo(() => {
    const q = normalizeName(query.trim());
    const byName = (a: UserProfile, b: UserProfile) =>
      a.lastName.localeCompare(b.lastName, "fr") || a.firstName.localeCompare(b.firstName, "fr");
    return profiles
      .filter((p) => {
        if (q) {
          const hay = normalizeName(`${p.firstName} ${p.lastName} ${p.email} ${p.planningName}`);
          if (!hay.includes(q)) return false;
        }
        if (filter === "Tous") return true;
        // Lot AO-B : les filtres lisent l'organigramme (équipes recopiées, lieux), plus `serviceRoles`.
        if (BACK_OFFICE && filter === "EDD") return (p.dansEquipes ?? []).includes("edd");
        if (BACK_OFFICE && filter === "Ne sert pas") return (p.dansEquipes ?? []).length === 0;
        if (BACK_OFFICE && (SERVICE_LIEUX as readonly string[]).includes(filter)) {
          return [...(p.lieuxLouange ?? []), ...(p.lieuxRegie ?? [])].includes(filter);
        }
        if (filter === "EDD") return (EDD_CLASSES as readonly string[]).some((c) => c in p.serviceRoles);
        if (filter === "Ne sert pas") return Object.keys(p.serviceRoles).length === 0;
        // Groupes : `groupeDe` interrupteur ouvert, la clé de serviceRoles sinon (OG-D).
        const groupe = correspondAuFiltreGroupe(p, filter);
        if (groupe !== null) return groupe;
        // Lieux : la catégorie est une clé de serviceRoles
        return filter in p.serviceRoles;
      })
      .sort((a, b) => {
        if (sort === "name") return byName(a, b);
        // Récents d'abord ; les comptes sans date (anciens) en dernier, par nom
        if (a.createdAt && b.createdAt) return b.createdAt.getTime() - a.createdAt.getTime();
        if (a.createdAt) return -1;
        if (b.createdAt) return 1;
        return byName(a, b);
      });
  }, [profiles, query, filter, sort]);

  return { query, setQuery, filter, setFilter, sort, setSort, displayed };
}

// Lot CD, T3c (bo-equipes-10) : les filtres se rangent en deux menus (service, groupe) et une pilule-bascule
// (« Sans équipe »). Un seul `filter` : en choisir un dans un menu remet l'autre à « Tous ».
const FILTRES_SANS_EQUIPE = "Ne sert pas";
const estGroupe = (x: string) => x !== FILTRE_SANS_GROUPE && groupeDeLaCategorie(x) !== undefined;
const FILTRES_SERVICE = FILTERS.filter((x) => x !== "Tous" && x !== FILTRES_SANS_EQUIPE && x !== FILTRE_SANS_GROUPE && !estGroupe(x));
const FILTRES_GROUPE = FILTERS.filter(estGroupe);
const AVEC_SANS_GROUPE = FILTERS.includes(FILTRE_SANS_GROUPE);

/** Liste vide : « Sans équipe » seul (ni recherche) vide, c'est que tout le monde a une équipe ; la sortie est de retirer le filtre. */
export function texteListeVide(t: TFunction, nbProfils: number, f: ReturnType<typeof useFiltresPersonnes>): string {
  if (nbProfils === 0) return t("admin.membre.aucunProfil");
  if (f.filter === FILTRES_SANS_EQUIPE && f.query.trim() === "") return t("admin.membre.toutLeMondeALEquipe");
  return t("admin.membre.aucunCorrespond");
}

export function RetirerFiltreSansEquipe({ f }: { f: ReturnType<typeof useFiltresPersonnes> }) {
  const { t } = useTranslation();
  if (f.filter !== FILTRES_SANS_EQUIPE) return null;
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => f.setFilter("Tous")} className={TOUCHER_44}>
      {t("admin.membre.retirerFiltre")}
    </Button>
  );
}

/** Recherche, filtres (menus Service et Groupe, pastille Sans équipe), tri Récents · A–Z (rail). */
export function FiltresPersonnes({ f }: { f: ReturnType<typeof useFiltresPersonnes> }) {
  const { t, i18n } = useTranslation();
  const zh = i18n.language === "zh-CN";
  const duService = FILTRES_SERVICE.includes(f.filter);
  const duGroupe = FILTRES_GROUPE.includes(f.filter) || f.filter === FILTRE_SANS_GROUPE;
  // Retoucher « Tous » dans un menu dont le filtre n'est pas posé ne retire pas celui de l'autre.
  const choisirDans = (propre: boolean) => (v: string) => { if (v !== "Tous" || propre) f.setFilter(v); };
  const sansGroupe: GroupeMenu[] = AVEC_SANS_GROUPE
    ? [{ groupe: "", options: [{ valeur: FILTRE_SANS_GROUPE, libelle: t("groupes.personnes.sansGroupe") }] }]
    : [];
  return (
    <div className="space-y-2">
      <ChampRecherche
        value={f.query}
        onChange={f.setQuery}
        placeholder={t("admin.membre.rechercherPlaceholder")}
        label={t("admin.membre.rechercher")}
        surGris
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <Menu
          label={t("stats.service")}
          // Sans filtre posé, le déclencheur dit « Service ⌄ » (planche bo-equipes-10 : les trois filtres sur une ligne de 400 px).
          texteDeclencheur={duService ? undefined : t("stats.service")}
          value={duService ? f.filter : "Tous"}
          defaultValue="Tous"
          onChange={choisirDans(duService)}
          surGris
          options={[
            { valeur: "Tous", libelle: t("stats.tousServices") },
            ...FILTRES_SERVICE.map((x) => ({ valeur: x, libelle: x === "EDD" ? t("notifier.groupe.EDD") : libelleService(t, zh, x) })),
          ]}
        />
        {FILTRES_GROUPE.length > 0 && (
          <Menu
            label={t("groupes.personnes.groupe")}
            texteDeclencheur={duGroupe ? undefined : t("groupes.personnes.groupe")}
            value={duGroupe ? f.filter : "Tous"}
            defaultValue="Tous"
            onChange={choisirDans(duGroupe)}
            surGris
            options={[
              { valeur: "Tous", libelle: t("admin.membre.tousGroupes") },
              ...FILTRES_GROUPE.map((x) => ({ valeur: x, libelle: libelleService(t, zh, x) })),
              ...sansGroupe,
            ]}
          />
        )}
        <Pilules
          etiquette={t("admin.membre.filtrer")}
          options={[{ cle: FILTRES_SANS_EQUIPE, nom: BACK_OFFICE ? t("equipes.organigramme.personnes.sansEquipe") : t("admin.membre.neSertPas") }]}
          valeur={f.filter === FILTRES_SANS_EQUIPE ? FILTRES_SANS_EQUIPE : null}
          choisir={(v) => f.setFilter(v ?? "Tous")}
        />
      </div>
      <div className="flex items-center justify-end gap-2">
        {/* Le mot visible : sans lui, le rail se lit comme un choix de vue (critique-design, T3c). */}
        <span aria-hidden className="text-sm font-semibold text-muted-foreground">{t("admin.membre.trier")}</span>
        <OngletsRail
          etiquette={t("admin.membre.trier").replace(/\s*[:：]$/, "")}
          surGris
          onglets={[{ id: "recent", label: t("admin.membre.recents") }, { id: "name", label: t("admin.membre.az") }]}
          actif={f.sort}
          choisir={(v) => f.setSort(v as "recent" | "name")}
        />
      </div>
    </div>
  );
}

/** Initiales d'un membre (ou l'icône). */
export function Avatar({ p, grand }: { p: UserProfile; grand?: boolean }) {
  return (
    <span
      className={`${grand ? "h-14 w-14 text-lg" : "h-8 w-8 mt-0.5 text-xs"} rounded-full bg-secondary text-foreground font-bold flex items-center justify-center shrink-0 uppercase`}
    >
      {(p.firstName[0] ?? "") + (p.lastName[0] ?? "") || <UserRound className="h-4 w-4" />}
    </span>
  );
}

/** Les services d'un membre en étiquettes (« Nouveau » d'abord). Interrupteur ouvert : « Groupe Paix ·
 *  Responsable louange, Musiciens » (rôles lus dans `groupes` s'ils le sont) ou « Sans groupe » remplace les
 *  étiquettes de clé de groupe de `serviceRoles` (OG-D). */
function ServicesDuMembre({ p, groupes }: { p: UserProfile; groupes?: OrganigrammeGroupe[] | null }) {
  const { t, i18n } = useTranslation();
  const zh = i18n.language === "zh-CN";
  const avecGroupes = BACK_OFFICE;
  const g = avecGroupes ? groupeDe(p) : null;
  const def = g ? groupeDef(g) : undefined;
  const postes = def ? postesDeCompte(groupes?.find((x) => x.id === def.id), p.uid) : [];
  // Lot AO-B : en nouveau mode, ni `serviceRoles` ni rôles déclarés — les sous-équipes et les lieux de l'organigramme.
  const roles = avecGroupes ? [] : Object.entries(p.serviceRoles);
  const lieux = SERVICE_LIEUX.filter((l) => [...(p.lieuxLouange ?? []), ...(p.lieuxRegie ?? [])].includes(l));
  // bo-equipes-9 : une personne sans groupe ni rien à dire n'a pas de troisième ligne (le filtre dit « Sans groupe »).
  const rien = !isRecent(p.createdAt) && !def && (p.sousEquipes ?? []).length === 0 && lieux.length === 0 && roles.length === 0 && (avecGroupes || Object.keys(p.serviceRoles).length > 0);
  if (rien) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {isRecent(p.createdAt) && <Pill label={t("admin.membre.nouveau")} color="#16a34a" />}
      {avecGroupes && def && (
        <Pill
          label={[t(`categories.${def.categorie}`), ...(postes.length ? [postes.map((x) => libellePoste(t, i18n.language === "zh-CN", x)).join(", ")] : [])].join(" · ")}
          color={categoryColor(def.categorie)}
        />
      )}
      {avecGroupes && (p.sousEquipes ?? []).map((x) => <Pill key={x} label={`${t("equipes.public.louange")} · ${t(`acces.sousEquipe.${x}`)}`} />)}
      {avecGroupes && lieux.map((l) => <Pill key={l} label={libelleService(t, zh, l)} color={categoryColor(l)} />)}
      {roles.map(([cat, roles]) => (
        <Pill
          key={cat}
          label={`${libelleService(t, zh, cat)}${roles.length ? " · " + roles.map((r) => libelleRole(t, zh, r)).join("/") : ""}`}
          color={categoryColor(cat)}
        />
      ))}
      {Object.keys(p.serviceRoles).length === 0 && !avecGroupes && <Pill label={t("admin.membre.neSertPas")} />}
    </div>
  );
}

/** Une ligne de la liste : avatar, nom (et « admin »), e-mail, puis groupe et services ; « inscrit le… » et le nom au
 *  planning sont dans la fiche (bo-equipes-9). `fin` : chevron ou autre. */
export function LignePersonne({
  p, onClick, actif, deplie, fin, groupes,
}: {
  p: UserProfile;
  groupes?: OrganigrammeGroupe[] | null;
  onClick: () => void;
  /** Choisie dans les deux volets (`aria-current`). */
  actif?: boolean;
  /** Dépliée sur place (un volet, `aria-expanded`). */
  deplie?: boolean;
  fin?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <button
      onClick={onClick}
      aria-current={actif ? "true" : undefined}
      aria-expanded={deplie}
      className="group w-full flex items-start gap-3 px-4 py-3 text-left"
    >
      <Avatar p={p} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex items-center gap-2">
          <span className="min-w-0 truncate text-base font-semibold leading-[21px] text-foreground">{p.firstName} {p.lastName}</span>
          {isAdminUser(p) && (
            <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-secondary px-2 text-xs font-semibold leading-4 text-muted-foreground group-aria-[current=true]:bg-background">{t("admin.membre.admin")}</span>
          )}
        </p>
        <p className="truncate text-sm leading-[18px] text-muted-foreground">{p.email}</p>
        <ServicesDuMembre p={p} groupes={groupes} />
      </div>
      {fin}
    </button>
  );
}

/** Le formulaire d'un membre (identité, services, droits) : il tient son
 *  brouillon, n'écrit que ses champs (`saveProfile`, masque) et rend le profil à jour. */
export function FormulairePersonne({
  p, planningData, planningNames, onAnnule, onEnregistre,
}: {
  p: UserProfile;
  planningData: PlanningData | null;
  planningNames: string[];
  onAnnule: () => void;
  onEnregistre: (maj: UserProfile) => void;
}) {
  const { t, i18n } = useTranslation();
  const zh = i18n.language === "zh-CN";
  const [form, setForm] = useState<ProfileFormValue>(() => profileToForm(p));
  const [notifyRights, setNotifyRights] = useState<string[]>(p.notify ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const deriveFromPlanning = planningData
    ? (name: string) => deriveServiceRolesFromPlanning(planningData, name)
    : undefined;

  async function saveEdit() {
    setSaving(true);
    setError("");
    try {
      // Lot AO-B : en nouveau mode, l'identité seule — aucun droit ni rôle de service ne s'écrit d'ici.
      if (BACK_OFFICE) {
        const identite = { uid: p.uid, firstName: form.firstName, lastName: form.lastName, planningName: form.planningName };
        await saveProfile(identite);
        onEnregistre({ ...p, ...identite });
        return;
      }
      // Seuls les champs tenus ici sont écrits (saveProfile n’envoie que le
      // masque) : `dansEquipes` et `referentDe` viennent des équipes (lot 16, D9) et ne sont
      // jamais renvoyés, même périmés. Jusqu’au 19/09/2026 le document entier était remplacé.
      const patch = { uid: p.uid, ...form, annonces: p.annonces ?? [], notify: notifyRights, equipes: p.equipes ?? false, coordination: p.coordination ?? false, plannings: p.plannings ?? [] };
      await saveProfile(patch);
      onEnregistre({ ...p, ...patch });
    } catch {
      setError(t("admin.membre.erreurEnregistrer"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {BACK_OFFICE ? (
        <div className="space-y-6">
          <IdentityFields value={form} onChange={setForm} />
          <PlanningNameField value={form} onChange={setForm} planningNames={planningNames} />
          <CeQueCaOuvre profil={p} />
          <p className="text-sm text-muted-foreground">
            {t("equipes.organigramme.personnes.aide")}{" "}
            <Link href="/back-office/equipes" className="font-semibold text-foreground underline underline-offset-2">
              {t("equipes.organigramme.voir")}
            </Link>
          </p>
        </div>
      ) : (
      <ProfileFields
        value={form}
        onChange={setForm}
        planningNames={planningNames}
        deriveFromPlanning={deriveFromPlanning}
      />
      )}

      {/* Lot AO-B (A2) : plus de case de droit (Équipes, Coordination, plannings, évènements) — les droits viennent de
          l'organigramme ; hors du nouveau mode, ces cases n'existaient pas non plus (lot 18). */}

      {/* Droits d'envoi de notifications manuelles — réservé aux admins */}
      {!BACK_OFFICE && (
      <div className="rounded-lg border border-dashed border-border p-3">
        <p className="text-sm font-semibold text-muted-foreground mb-2">
          {t("admin.membre.peutNotifier")}
        </p>
        <div className="flex flex-wrap gap-2">
          {[NOTIFY_ALL, ...NOTIFY_GROUPS.flatMap((g) => g.audiences)].map((a) => {
            const checked = notifyRights.includes(a);
            const color = a === NOTIFY_ALL ? undefined : categoryColor(a);
            return (
              <button
                key={a}
                type="button"
                onClick={() =>
                  setNotifyRights((prev) =>
                    checked ? prev.filter((x) => x !== a) : [...prev, a]
                  )
                }
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  !checked
                    ? "bg-background border-border text-muted-foreground hover:text-foreground"
                    : color
                    ? ""
                    : "bg-secondary border-foreground/30 text-foreground"
                }`}
                style={checked && color ? { background: `${color}15`, borderColor: color, color } : undefined}
              >
                {checked ? "✓ " : ""}{libelleAudience(t, zh, a)}
              </button>
            );
          })}
        </div>
      </div>
      )}

      <div className="flex items-center gap-2 justify-end">
        <Button variant="outline" onClick={onAnnule} className="h-11">
          {t("common.buttons.cancel")}
        </Button>
        <Button onClick={() => void saveEdit()} disabled={saving} className="h-11">
          {saving ? t("admin.membre.enregistrement") : t("common.buttons.save")}
        </Button>
      </div>
    </div>
  );
}

/** Ancienne administration (`/admin`, interrupteur coupé) : la carte « Membres », chaque
 *  membre se déplie sur place. `onCompte` : nombre d'inscrits (pastille de l'onglet). */
export function Personnes({ onCompte }: { onCompte?: (n: number) => void }) {
  const { t } = useTranslation();
  const d = useDonneesPersonnes();
  const f = useFiltresPersonnes(d.profiles);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const { profiles, stats } = d;
  const lus = !d.loadingProfiles && !d.illisible;

  useEffect(() => {
    if (!lus) return; // pas de « 0 » pour des comptes qu'on n'a pas lus
    onCompte?.(profiles.length);
  }, [onCompte, profiles.length, lus]);

  return (
    <div className="carte-groupe p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-muted-foreground">
          {t("admin.membres")}
        </h2>
        <span className="text-xs text-muted-foreground">
          {!d.illisible && t("admin.membre.compte", { inscrits: profiles.length, musiciens: stats.musiciens, chanteurs: stats.chanteurs, presidences: stats.presidences })}
        </span>
      </div>

      <FiltresPersonnes f={f} />

      <ListePersonnes d={d} f={f} deplie={editingUid} setDeplie={setEditingUid} />
    </div>
  );
}

/** La liste, un membre déplié sur place avec son formulaire (un volet). */
export function ListePersonnes({
  d, f, deplie, setDeplie, ouvrePage = false,
}: {
  d: ReturnType<typeof useDonneesPersonnes>;
  f: ReturnType<typeof useFiltresPersonnes>;
  deplie: string | null;
  setDeplie: (uid: string | null) => void;
  /** La ligne ouvre la fiche en page entière au lieu de se déplier : chevron droit, pas d'`aria-expanded` (bo-equipes-11). */
  ouvrePage?: boolean;
}) {
  const { t } = useTranslation();
  const { profiles, loadingProfiles } = d;
  const maj = (u: UserProfile) => d.setProfiles((prev) => prev.map((x) => (x.uid === u.uid ? u : x)));
  if (loadingProfiles) return <p className="text-sm text-muted-foreground py-6 text-center">{t("common.loading")}</p>;
  if (d.illisible) return <EchecLecture reessayer={d.reessayer} className="justify-center py-6" />;
  if (f.displayed.length === 0)
    return (
      <EtatVide compact action={<RetirerFiltreSansEquipe f={f} />}>{texteListeVide(t, profiles.length, f)}</EtatVide>
    );
  return (
    <div className="space-y-2">
      {f.displayed.map((p) => {
        const isEditing = deplie === p.uid;
        return (
          <div key={p.uid} className="rounded-xl bg-card">
            <LignePersonne
              p={p}
              deplie={ouvrePage ? undefined : isEditing}
              groupes={d.groupes}
              onClick={() => setDeplie(isEditing ? null : p.uid)}
              fin={ouvrePage
                ? <ChevronRight className="h-4 w-4 shrink-0 self-center text-muted-foreground/60" aria-hidden />
                : isEditing
                ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0 mt-2" />
                : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-2" />}
            />
            {isEditing && (
              <div className="border-t border-border px-4 py-4">
                <FormulairePersonne
                  p={p}
                  planningData={d.planningData}
                  planningNames={d.planningNames}
                  onAnnule={() => setDeplie(null)}
                  onEnregistre={(u) => { maj(u); setDeplie(null); }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

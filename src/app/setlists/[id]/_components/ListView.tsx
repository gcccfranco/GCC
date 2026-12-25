import { useState } from "react";
import type { SetlistItem } from "@/types/setList";
import type { SongIndexEntry } from "@/types/song";
import { useTranslation } from "react-i18next";
import { abbreviateSection } from "@/lib/chordpro/abbreviations";
import { Link2, MessageSquare, ChevronDown, ChevronUp, ChevronRight } from "lucide-react";
import type { SectionSummary } from "@/types/song";
import { useJianpuManifest } from "@/lib/jianpu/images";
import { sheetEnabled, type JianpuPref } from "@/lib/jianpu/preference";
import { itemSections } from "@/lib/setlist/formItems";
import { idDeSection } from "@/lib/setlist/sectionOrigins";

/** Palette rotative pour relier chaque transition à son occurrence dans le fil :
 *  la section colorée et sa note en dessous partagent la même couleur. */
const TRANSITION_COLORS = [
  "text-amber-600 dark:text-amber-400",
  "text-violet-600 dark:text-violet-400",
  "text-emerald-600 dark:text-emerald-400",
  "text-rose-600 dark:text-rose-400",
  "text-sky-600 dark:text-sky-400",
  "text-fuchsia-600 dark:text-fuchsia-400",
];

/** Noms de sections affichables d'un chant (+ modulation éventuelle), en
 *  respectant une éventuelle structure réorganisée (keyée par uid/id). */
function sectionNamesFor(
  allSections: SectionSummary[],
  structureOverride: string[] | null | undefined,
  t: (key: string, options?: { defaultValue?: string }) => string,
  sectionKeys: Record<string, string> = {}
): { name: string; keyChange?: string }[] {
  if (structureOverride && structureOverride.length > 0) {
    return structureOverride.map((ov) => {
      const baseId = idDeSection(ov);
      const s = allSections.find((sec) => sec.uid === ov || sec.id === ov || sec.id === baseId);
      if (s) return { name: abbreviateSection(s), keyChange: sectionKeys[ov] ?? sectionKeys[s.id] };
      const type = ov.replace(/(-\d+)+$/, "");
      return { name: abbreviateSection({ type }), keyChange: sectionKeys[ov] };
    });
  }
  return allSections.map((s, i) => ({
    name: abbreviateSection(s),
    keyChange: sectionKeys[`${s.id}-${i}`] ?? sectionKeys[s.id],
  }));
}

/** Une ligne de la liste (setlist G, docs/spec-deux-volets.md, Q9 à Q11) : toute
 *  la ligne ouvre les partitions à ce chant. Un vrai lien (`?vue=partitions&chant=N`),
 *  que la page intercepte pour garder la setlist chargée. Le chant lu est marqué. */
function LigneLien({
  position,
  current,
  onOpen,
  lienBase,
  children,
}: {
  position: number;
  current: boolean;
  onOpen: (position: number) => void;
  lienBase: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={`${lienBase}?vue=partitions&chant=${position}`}
      aria-current={current ? "true" : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onOpen(position);
      }}
      className="-mx-2 flex gap-3 items-start rounded-lg px-2 py-3 transition-colors hover:bg-muted/60 aria-[current=true]:bg-secondary"
    >
      {children}
      <ChevronRight data-chevron aria-hidden="true" className="h-4 w-4 shrink-0 self-center text-muted-foreground/60" />
    </a>
  );
}

export function ListView({
  items,
  songsMap,
  jianpuPref,
  current,
  onOpen,
  lienBase = "",
  personalKeys,
}: {
  items: SetlistItem[];
  songsMap: Record<string, SongIndexEntry>;
  /** Partition 简谱 : suivre le choix du responsable, l'imposer, ou l'ignorer. */
  jianpuPref: JianpuPref;
  /** Position du chant lu dans les partitions : sa ligne est marquée. */
  current: number | null;
  /** Ouvre les partitions à ce chant. */
  onOpen: (position: number) => void;
  /** Adresse de la setlist quand la liste est montrée ailleurs (aperçu de la liste des
   *  setlists, lot U4 bis, B2) : le lien des lignes y mène. */
  lienBase?: string;
  /** Tonalités choisies sur cet appareil pour cette setlist (slug → tonalité) : la liste montre la tonalité jouée. */
  personalKeys?: Record<string, string>;
}) {
  const { t } = useTranslation();
  // Repère « ce chant se lit sur son 简谱 » — même résolution que la vue
  // Partitions, pour que la liste dise ce qui sera réellement affiché.
  const jianpuManifest = useJianpuManifest();
  return (
    <ol className="max-w-[720px] divide-y divide-border">
      {(() => {
        const sorted = [...items].sort((a, b) => a.position - b.position);
        return sorted.map((item, idx) => {
        // ── Transition item ── (non numérotée)
        if (item.type === "transition") {
          return <TransitionListItem key={`transition-${idx}`} item={item} />;
        }
        // Numéro = nombre de chants (transitions exclues) jusqu'ici inclus.
        const num = sorted.slice(0, idx + 1).filter((x) => x.type !== "transition").length;

        // ── Chant hors répertoire en attente (setlist de fête, CF21) ──
        if (item.type === "proposition") {
          return (
            <li key={`proposition-${idx}`} className="flex items-center gap-3 py-3">
              <span className="shrink-0 w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">{num}</span>
              <span className="text-sm text-foreground">
                <span className="font-semibold">{item.proposition?.titre}</span> — {t("planning.fete.propositionEnAttente")}
              </span>
            </li>
          );
        }

        // ── Fusion item ──
        if (item.type === "fusion" && item.fusionSongs) {
          return (
            <li key={`fusion-${idx}`} data-ligne={item.position}>
              <LigneLien position={item.position} current={current === item.position} onOpen={onOpen} lienBase={lienBase}>
              <span className="shrink-0 w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground mt-0.5">
                {num}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Link2 className="h-3.5 w-3.5 text-foreground shrink-0" />
                  <span className="font-semibold text-sm text-foreground">
                    {item.fusionSongs
                      .map((fs) => songsMap[fs.songSlug]?.title ?? fs.songSlug)
                      .join(" / ")}
                  </span>
                  <span className="text-xs uppercase tracking-wider text-foreground font-medium px-1.5 py-0.5 bg-primary/10 rounded">
                    {t("setlists.form.fusionLabel")}
                  </span>
                </div>
                {item.mixedStructure && item.mixedStructure.length > 0 ? (
                  // Structure mélangée : sections dans l'ordre joué, regroupées par chant
                  // (sinon on ne sait pas de quel chant vient chaque « Couplet »).
                  <div className="mt-1 space-y-1">
                    {(() => {
                      const runs: { slug: string; title: string; names: { name: string; color?: string; keyChange?: string }[] }[] = [];
                      const transitions: { name: string; text: string; color: string }[] = [];
                      let tci = 0;
                      for (const ms of item.mixedStructure) {
                        const song = songsMap[ms.songSlug];
                        const fusionSong = item.fusionSongs!.find((fs) => fs.songSlug === ms.songSlug);
                        // Version adaptée du chant : sa Dernière phrase n'est pas dans l'index.
                        const sec = song && itemSections(song, fusionSong?.contentOverride).find((s) => s.id === ms.sectionId || s.uid === ms.sectionId);
                        const name = sec ? abbreviateSection(sec) : ms.sectionId;
                        const title = song?.title ?? ms.songSlug;
                        const color = ms.transition
                          ? TRANSITION_COLORS[tci++ % TRANSITION_COLORS.length]
                          : undefined;
                        const entry = { name, color, keyChange: ms.keyChange ?? fusionSong?.sectionKeys?.[ms.sectionId] };
                        const last = runs[runs.length - 1];
                        if (last && last.slug === ms.songSlug) last.names.push(entry);
                        else runs.push({ slug: ms.songSlug, title, names: [entry] });
                        if (ms.transition) transitions.push({ name, text: ms.transition, color: color! });
                      }
                      return (
                        <>
                          <div className="space-y-0.5">
                            {runs.map((run, i) => (
                              <p key={i} className="text-xs leading-tight text-muted-foreground">
                                <span className="font-medium text-muted-foreground/90">{run.title}</span>
                                <span className="text-muted-foreground/40"> · </span>
                                <span className="text-muted-foreground">
                                  {run.names.map((n, j) => (
                                    <span key={j}>
                                      {j > 0 && " · "}
                                      <span className={n.color ? `${n.color} font-medium` : undefined}>
                                        {n.name}
                                      </span>
                                      {n.keyChange && (
                                        <span className="ml-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                                          ↗{n.keyChange}
                                        </span>
                                      )}
                                    </span>
                                  ))}
                                </span>
                              </p>
                            ))}
                          </div>
                          {transitions.length > 0 && (
                            <ul className="space-y-0.5">
                              {transitions.map((tr, i) => (
                                <li key={i} className="text-xs text-muted-foreground italic leading-tight flex gap-1">
                                  <span className={`shrink-0 ${tr.color}`}>↳ {tr.name} :</span>
                                  <span className="whitespace-pre-wrap">{tr.text}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  // Chaque chant fusionné : titre + tonalité + sa structure
                  <div className="mt-1 space-y-1">
                    {item.fusionSongs.map((fs) => {
                      const song = songsMap[fs.songSlug];
                      const displayKey = fs.keyOverride ?? song?.originalKey ?? "?";
                      const transposed = !!fs.keyOverride && fs.keyOverride !== song?.originalKey;
                      const names = song?.sections ? sectionNamesFor(itemSections(song, fs.contentOverride), fs.structureOverride, t, fs.sectionKeys) : [];
                      return (
                        <div key={fs.songSlug}>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground/80">
                            <span>{song?.title ?? fs.songSlug}</span>
                            <span className={`font-mono text-xs px-1 py-0.5 rounded ${
                              transposed
                                ? "bg-secondary text-foreground border border-transparent"
                                : "bg-muted text-foreground"
                            }`}>
                              {displayKey}
                            </span>
                          </div>
                          {names.length > 0 && (
                            <p className="text-xs text-muted-foreground leading-tight pl-1 mt-0.5">
                              {names.map((n, i) => (
                                <span key={i}>
                                  {i > 0 && " · "}
                                  {n.name}
                                  {n.keyChange && (
                                    <span className="ml-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                                      ↗{n.keyChange}
                                    </span>
                                  )}
                                </span>
                              ))}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              </LigneLien>
            </li>
          );
        }

        // ── Regular song item ──
        const song = songsMap[item.songSlug];
        const equipeKey = item.keyOverride ?? song?.originalKey ?? "?";
        const transposed = !!item.keyOverride && item.keyOverride !== song?.originalKey;
        const choisie = personalKeys?.[item.songSlug];
        const perso = choisie && choisie !== equipeKey ? choisie : undefined;
        const displayKey = perso ?? equipeKey;
        return (
          <li key={`${item.songSlug}-${idx}`} data-ligne={item.position}>
            <LigneLien position={item.position} current={current === item.position} onOpen={onOpen} lienBase={lienBase}>
            <span className="shrink-0 w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground mt-0.5">
              {num}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-semibold text-sm text-foreground">
                  {song?.title ?? item.songSlug}
                </span>
                {song?.titlePinyin && (
                  <span className="text-xs text-muted-foreground">{song.titlePinyin}</span>
                )}
                {sheetEnabled(jianpuPref) && jianpuManifest?.[item.songSlug] && (
                  <span
                    className="text-xs px-1.5 py-0.5 rounded-full border border-primary/30 bg-secondary text-foreground font-semibold"
                    title={t("setlists.form.jianpuSheetHint")}
                  >
                    谱 简谱
                  </span>
                )}
              </div>
              {song?.artist && <p className="text-xs text-muted-foreground">{song.artist}</p>}
              {song?.sections && song.sections.length > 0 && (() => {
                // Version adaptée : ses sections (copies, « Dernière phrase »)
                // n'existent pas dans l'index du chant.
                const allSections = itemSections(song, item.contentOverride);
                const st = item.sectionTransitions ?? {};
                const sk = item.sectionKeys ?? {};
                // Chaque section → nom affichable + transition interne éventuelle.
                const entries: { name: string; transition?: string; keyChange?: string }[] = item.structureOverride
                  ? item.structureOverride.map((ov) => {
                      const baseId = idDeSection(ov);
                      const s = allSections.find((sec) => sec.uid === ov || sec.id === ov || sec.id === baseId);
                      if (s) return { name: abbreviateSection(s), transition: st[ov] ?? st[s.id], keyChange: sk[ov] ?? sk[s.id] };
                      // Section non résolue (ex. copie « Mode Adapter » absente de
                      // l'index) : traduire le type plutôt que montrer l'uid brut.
                      const type = ov.replace(/(-\d+)+$/, "");
                      return { name: abbreviateSection({ type }), transition: st[ov], keyChange: sk[ov] };
                    })
                  : allSections.map((s, i) => {
                      // La transition est stockée sous la clé `${id}-${index}` (cf.
                      // makeDefaultSections/buildSetlistItems) = l'uid de section de l'AST.
                      // L'index JSON n'expose pas ce `uid` → on le reconstruit à partir de l'ordre.
                      return { name: abbreviateSection(s), transition: st[`${s.id}-${i}`] ?? st[s.id], keyChange: sk[`${s.id}-${i}`] ?? sk[s.id] };
                    });
                // Une couleur distincte par transition, dans l'ordre du fil.
                let tci = 0;
                const colored = entries.map((e) =>
                  e.transition
                    ? { ...e, color: TRANSITION_COLORS[tci++ % TRANSITION_COLORS.length] }
                    : { ...e, color: undefined as string | undefined }
                );
                const transitions = colored.filter((e) => e.transition);
                return (
                  <>
                    <p className="text-xs text-muted-foreground/70 mt-0.5 leading-tight">
                      {colored.map((e, i) => (
                        <span key={i}>
                          {i > 0 && <span className="text-muted-foreground/40"> · </span>}
                          <span className={e.color ? `${e.color} font-medium` : undefined}>
                            {e.name}
                          </span>
                          {e.keyChange && (
                            <span className="ml-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                              ↗{e.keyChange}
                            </span>
                          )}
                        </span>
                      ))}
                    </p>
                    {transitions.length > 0 && (
                      <ul className="mt-1 space-y-0.5">
                        {transitions.map((e, i) => (
                          <li key={i} className="text-xs text-muted-foreground italic leading-tight flex gap-1">
                            <span className={`shrink-0 ${e.color}`}>↳ {e.name} :</span>
                            <span className="whitespace-pre-wrap">{e.transition}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                );
              })()}
              {item.notes && <p className="text-xs text-muted-foreground italic mt-0.5">{item.notes}</p>}
            </div>
            {/* Une ligne est un lien : pas de bouton dedans. La tonalité jouée, en encre, dans le style de l'armure (RU-4). */}
            <span className="flex shrink-0 flex-col items-end gap-0.5">
              <span
                data-testid="tonalite"
                data-armure-liste={perso ? "moi" : "equipe"}
                className={`inline-flex h-8 min-w-[34px] items-center justify-center whitespace-nowrap rounded-[9px] px-[7px] text-[17px] font-semibold tabular-nums ${perso ? "bg-foreground text-background" : "text-foreground shadow-[inset_0_0_0_1.5px_hsl(var(--foreground))]"}`}
              >
                {displayKey}
              </span>
              {perso ? (
                <span data-testid="tonalite-equipe" className="whitespace-nowrap text-xs text-muted-foreground">{t("armure.equipeMention", { key: equipeKey })}</span>
              ) : transposed && song?.originalKey ? (
                <span data-testid="tonalite-origine" className="whitespace-nowrap text-xs text-muted-foreground">orig. {song.originalKey}</span>
              ) : null}
            </span>
            </LigneLien>
          </li>
        );
        });
      })()}
    </ol>
  );
}

function TransitionListItem({ item }: { item: SetlistItem }) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  if (!item.transitionText) return null;
  return (
    <li className="flex gap-3 items-start py-3">
      <span className="shrink-0 w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center mt-0.5">
        <MessageSquare className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
      </span>
      <div className="flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wide hover:opacity-80 transition-opacity"
        >
          {t("setlists.form.transitionLabel", { defaultValue: "Transition" })}
          {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
        {open && (
          <p className="mt-1 text-sm text-foreground whitespace-pre-wrap">{item.transitionText}</p>
        )}
      </div>
    </li>
  );
}

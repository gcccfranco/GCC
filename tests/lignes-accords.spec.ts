import { expect, test, type Page } from "@playwright/test";

// Lignes « accords au-dessus des paroles » (ChordLine, chants français).
// Retours de Timothée du 27/09/2026, captures iPhone, tous deux causés par
// dda9a9a (retrait des « - » quand les accords sont masqués) :
//  - un accord de fin de ligne (« pou[A]ssière,[E] ») tombait au niveau des
//    paroles : l'espace posé sous lui n'était plus en `white-space: pre`, il
//    s'effaçait et sa colonne n'avait plus de hauteur ;
//  - texte agrandi, la page glissait à gauche et à droite : un segment
//    n'était plus coupé en mots, tout ce qui suit un accord devenait un bloc
//    insécable, plus large que l'écran (« Tu m'aimes » : 148 px de trop).
// La fonction de dda9a9a est gardée : sans accords, « infi - nie » se lit « infinie ».

/** Accords dont le centre n'est pas au-dessus du haut des paroles de leur rangée. */
function accordsAuNiveauDesParoles(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const boite = (el: Element) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect();
    };
    const out: string[] = [];
    for (const ligne of Array.from(document.querySelectorAll<HTMLElement>("[data-copy-line]"))) {
      // ZhLine : colonnes alignées en haut ; ChordLine : alignées en bas.
      const zh = ligne.classList.contains("items-start");
      // ChordLine : une colonne par morceau, regroupées par mot depuis le 02/10/2026.
      const colonnes = Array.from(ligne.querySelectorAll<HTMLElement>(zh ? "span[style*='column']" : "span.flex-col"));
      const cases = colonnes.map((c) => {
        const enfants = Array.from(c.children) as HTMLElement[];
        const bande = c.querySelector<HTMLElement>("[data-accord]"); // ZhLine : absente d'une rangée sans accord (R2)
        const accord = zh
          ? bande && getComputedStyle(bande).visibility === "visible" ? bande : undefined
          : enfants.find((e) => e.classList.contains("font-chord"));
        const parole = enfants[enfants.length - 1];
        return { c, accord, parole: parole !== accord && (parole?.textContent ?? "").trim() ? parole : undefined };
      });
      const rangees = new Map<number, typeof cases>();
      for (const k of cases) {
        const r = k.c.getBoundingClientRect();
        const cle = Math.round((zh ? r.top : r.bottom) / 6);
        rangees.set(cle, [...(rangees.get(cle) ?? []), k]);
      }
      for (const rangee of rangees.values()) {
        const hautParoles = Math.min(...rangee.filter((k) => k.parole).map((k) => boite(k.parole!).top));
        if (!Number.isFinite(hautParoles)) continue;
        for (const k of rangee) {
          if (!k.accord) continue;
          const b = boite(k.accord);
          const centre = (b.top + b.bottom) / 2;
          if (centre > hautParoles) out.push(`« ${k.accord.textContent} » ${(centre - hautParoles).toFixed(1)} px sous le haut des paroles — ${ligne.textContent?.slice(0, 50)}`);
        }
      }
    }
    return out;
  });
}

async function ouvrir(page: Page, slug: string) {
  // Un chant à scan s'ouvre sur son scan : on mesure ici ses paroles.
  await page.addInitScript(() => localStorage.setItem("jianpu-sheet-pref", "never"));
  await page.goto(`/songs/${encodeURIComponent(slug)}`);
  await page.locator("[data-copy-line]").first().waitFor();
  // Les lignes arrivent avec le HTML du serveur : un clic sur la barre avant l'hydratation
  // ne fait rien (vu sur tablette, 18/10/2026). On attend que React tienne le bouton Accords.
  await page.waitForFunction(() => {
    const b = document.querySelector("[data-testid='barre-outils'] button[aria-label='Accords']");
    return !!b && Object.keys(b).some((k) => k.startsWith("__reactProps"));
  });
  await page.evaluate(() => document.fonts.ready);
}

// abba-pere : « pou[A]ssière,[E] » ; grace-infinie : « pl[B/D#]uie,[ ][C#] ».
// Les deux chinois (ZhLine, non touché) servent de témoins.
for (const slug of ["abba-pere", "grace-infinie", "一切歌颂赞美", "一切都更新"]) {
  test(`${slug} — un accord de fin de ligne reste au-dessus des paroles`, async ({ page }) => {
    await ouvrir(page, slug);
    expect(await accordsAuNiveauDesParoles(page)).toEqual([]);
  });
}

// Couleurs par section coupées, comme sur l'iPhone de Timothée : les couplets
// n'ont alors pas de cadre pour rogner ce qui dépasse, et le contenu glisse.
for (const slug of ["tu-m-aimes", "abrite-moi", "abba-pere"]) {
  test(`${slug} — texte agrandi au maximum, rien ne dépasse sur les côtés`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("disposition", "classique"));
    // Taille maximale posée par la clé de l'appareil (le bouton A+ est dans la marge « Affichage » depuis RU-3).
    await page.addInitScript(() => localStorage.setItem("perf-font-scale", "1.5"));
    await ouvrir(page, slug);
    await page.waitForTimeout(300);
    const mesure = await page.evaluate(() => {
      const doc = document.documentElement;
      const zoom = document.querySelector<HTMLElement>(".song-zoom")!;
      const lignes = Array.from(document.querySelectorAll<HTMLElement>("[data-copy-line]"))
        .filter((l) => l.scrollWidth > l.clientWidth + 1)
        .map((l) => `${l.textContent?.slice(0, 40)} (${l.scrollWidth - l.clientWidth} px)`);
      return { page: doc.scrollWidth - doc.clientWidth, contenu: zoom.scrollWidth - zoom.clientWidth, lignes: lignes.slice(0, 5) };
    });
    expect(mesure).toEqual({ page: 0, contenu: 0, lignes: [] });
  });
}

test("grace-infinie — accords masqués, les syllabes se recollent", async ({ page }) => {
  await ouvrir(page, "grace-infinie");
  // Le bouton n'agit qu'une fois la page hydratée : on retouche jusqu'à ce qu'il soit éteint.
  const accords = page.locator("[data-testid='barre-outils'] button[aria-label='Accords']");
  await expect(async () => {
    if ((await accords.getAttribute("aria-pressed")) !== "false") await accords.click();
    await expect(accords).toHaveAttribute("aria-pressed", "false", { timeout: 1000 });
  }).toPass();
  // textContent et non innerText : innerText sépare chaque colonne flex (« sau vé »).
  const lignes = await page.locator("[data-copy-line]").evaluateAll((ls) => ls.map((l) => (l.textContent ?? "").replace(/\s+/g, " ").trim()));
  expect(lignes).toContain("Grâce infinie qui m'a sauvé,");
  expect(lignes.join("\n")).not.toMatch(/\s-\s/);
});

/** Mots coupés entre deux rangées : deux morceaux d'un même mot, séparés par un
 *  accord (« dou[A]leurs »), qui ne finissent pas sur la même rangée. */
function motsCoupes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const lignes = Array.from(document.querySelectorAll<HTMLElement>("[data-copy-line][data-coupe]"));
    if (!lignes.length) throw new Error("motsCoupes : aucune ligne française examinée");
    for (const ligne of lignes) {
      const morceaux = Array.from(ligne.querySelectorAll<HTMLElement>("span.flex-col"));
      for (let i = 1; i < morceaux.length; i++) {
        const avant = morceaux[i - 1].lastElementChild?.textContent ?? "";
        if (!avant.trim() || /\s$/.test(avant)) continue;
        const [a, b] = [morceaux[i - 1], morceaux[i]].map((m) => m.getBoundingClientRect().bottom);
        if (Math.abs(a - b) > 2) out.push(`${avant}|${morceaux[i].lastElementChild?.textContent}`);
      }
    }
    return out;
  });
}

// Retour de Timothée du 01/10/2026 (téléphone) : « mes dou » en fin de rangée,
// « [A]leurs, » au début de la suivante. Une ligne ne passe à la ligne qu'entre
// deux mots, à la taille de départ comme texte agrandi au maximum.
for (const slug of ["abba-pere", "tu-m-aimes"]) {
  test(`${slug} — un accord au milieu d'un mot ne le coupe jamais en deux rangées`, async ({ page }) => {
    await ouvrir(page, slug);
    expect(await motsCoupes(page), "taille de départ").toEqual([]);
    const dir = process.env.PW_CAPTURES;
    if (dir) await page.screenshot({ path: `${dir}/mots-${slug}-${test.info().project.name}.png` });
    // Taille maximale posée par la clé de l'appareil (le bouton A+ est dans la marge « Affichage » depuis RU-3).
    await page.evaluate(() => localStorage.setItem("perf-font-scale", "1.5"));
    await page.reload();
    await expect(page.locator("main.song-zoom [data-copy-line]").first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(await motsCoupes(page), "texte agrandi au maximum").toEqual([]);
  });
}


// dimanche-13 (téléphone) : une ligne ne se coupe qu'avant un accord. Un segment (un accord et ses paroles
// jusqu'à l'accord suivant) qui tient dans la ligne reste sur une seule rangée ; une rangée sans aucun accord
// n'existe que dans un segment plus large que la ligne (qui se coupe alors à l'intérieur, garde-fou).
async function segmentsCoupes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const ligne of Array.from(document.querySelectorAll<HTMLElement>("[data-copy-line]"))) {
      const zh = ligne.classList.contains("items-start");
      const colonnes = Array.from(ligne.querySelectorAll<HTMLElement>(zh ? "span[style*='column']" : "span.flex-col"));
      const aUnAccord = (c: HTMLElement) =>
        zh ? !!c.querySelector("[data-accord]") && getComputedStyle(c.querySelector("[data-accord]")!).visibility === "visible" && !!c.querySelector("[data-accord]")!.textContent?.trim() && c.querySelector("[data-accord]")!.textContent !== "x"
           : !!c.querySelector(".font-chord");
      if (!colonnes.some(aUnAccord)) continue;
      const largeur = ligne.getBoundingClientRect().width;
      const rangees = new Map<number, HTMLElement[]>();
      const large = new Set<HTMLElement>();
      for (const chunk of Array.from(ligne.children) as HTMLElement[]) {
        const tient = chunk.getBoundingClientRect().width < largeur - 1;
        const cols = colonnes.filter((c) => chunk.contains(c));
        if (tient) {
          const tops = new Set(cols.map((c) => Math.round(c.getBoundingClientRect().top / 6)));
          if (tops.size > 1) out.push(`segment coupé alors qu'il tient — ${chunk.textContent?.slice(0, 40)}`);
        } else cols.forEach((c) => large.add(c));
      }
      for (const c of colonnes) {
        const cle = Math.round(c.getBoundingClientRect().top / 6);
        rangees.set(cle, [...(rangees.get(cle) ?? []), c]);
      }
      // Les mots d'avant le premier accord peuvent former leurs propres rangées (la ligne se coupe entre eux).
      const avant = new Set(colonnes.slice(0, colonnes.findIndex(aUnAccord)));
      for (const cols of rangees.values()) {
        if (!cols.some(aUnAccord) && !cols.every((c) => large.has(c) || avant.has(c))) out.push(`rangée sans accord hors segment large — ${cols.map((c) => c.textContent).join("").slice(0, 40)}`);
      }
    }
    return out;
  });
}

for (const slug of ["abba-pere", "tu-m-aimes", "一切歌颂赞美"]) {
  test(`${slug} — téléphone : une ligne ne se coupe qu'avant un accord, aucune rangée d'accords vide`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "telephone", "propre au téléphone");
    await ouvrir(page, slug);
    expect(await segmentsCoupes(page)).toEqual([]);
  });
}

// dimanche-14 : une rangée d'accords sans paroles, suivie d'une ligne avec paroles, laisse l'écart normal
// entre deux lignes (>= 0,4 em) ; elle tenait à line-height 0 et touchait la ligne suivante.
test("hosanna — rangée d'accords sans paroles du Pont : écart >= 0,4 em avec la ligne suivante", async ({ page }) => {
  await ouvrir(page, "hosanna");
  const mesure = await page.evaluate(() => {
    const lignes = Array.from(document.querySelectorAll<HTMLElement>("main.song-zoom [data-copy-line]"));
    const i = lignes.findIndex((l) => l.textContent?.replace(/\s+/g, " ").trim() === "Bm7 D Em7 F#m7");
    if (i < 0) return null;
    const em = parseFloat(getComputedStyle(lignes[i]).fontSize);
    return { gap: lignes[i + 1].getBoundingClientRect().top - lignes[i].getBoundingClientRect().bottom, em };
  });
  expect(mesure, "rangée « Bm7 D Em7 F#m7 » trouvée").not.toBeNull();
  expect(mesure!.gap).toBeGreaterThanOrEqual(0.4 * mesure!.em);
});

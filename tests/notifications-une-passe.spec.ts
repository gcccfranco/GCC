import { expect, test, type Page } from "@playwright/test";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";

// Audit de performance (docs/audit-performance-2026-11-21.md, § 5 n° 4, § 7 P2) : la cloche lit la base en
// une seule passe au chargement, et cette passe attend le profil, donc la pastille ne prend pas de retard.

const CLEMENCE: FakeProfile = {
  uid: "uid-clemence", email: "clemence.fictive@example.com", firstName: "Clémence", lastName: "V.",
  serviceRoles: { "Groupe Paix": ["chanteur"] },
};
const BASILE: FakeProfile = {
  uid: "uid-basile", email: "basile.fictif@example.com", firstName: "Basile", lastName: "O.",
  serviceRoles: { "Culte Francophone": ["musicien"] },
};
const setlist = (title: string, category: string) => ({
  title, leader: "Présidence", category, date: "2026-12-06", language: "fr", notes: "", isDraft: false,
  isPrivate: false, ownerId: "uid-autre", createdAt: new Date(Date.now() - 3_600_000), items: [],
});
const DOCS = {
  "setlists/paix-fictive": setlist("Louange Paix fictive", "Groupe Paix"),
  "setlists/culte-fictif": setlist("Culte fictif", "Culte Francophone"),
};

/** Compte les runQuery de la cloche (notifications, setlists) pendant un chargement complet. */
function compter(page: Page) {
  const n = { notifications: 0, setlists: 0 };
  page.on("request", (r) => {
    if (!/documents:runQuery/.test(r.url())) return;
    const corps = r.postData() ?? "";
    if (/"collectionId":"notifications"/.test(corps)) n.notifications++;
    // Les deux requêtes de la cloche trient par createdAt / updatedAt sans autre filtre de page.
    if (/"collectionId":"setlists"/.test(corps) && /"orderBy":\[\{"field":\{"fieldPath":"(createdAt|updatedAt)"/.test(corps)) n.setlists++;
  });
  return n;
}

test("cloche : une seule passe au chargement (1 requête notifications, 2 setlists)", async ({ page }) => {
  await signInAs(page, CLEMENCE, DOCS, "/songs");
  await page.addInitScript(() => localStorage.setItem("notificationsLastSeen", "1"));
  const n = compter(page);
  await page.goto("/accords");
  await expect(page.getByRole("button", { name: "Notifications" }).first()).toContainText("1");
  await page.waitForTimeout(1500);
  expect(n).toEqual({ notifications: 1, setlists: 2 });
});

test("cloche : la pastille compte dès la première passe ce que le profil laisse voir, et un autre compte relit", async ({ page }) => {
  await signInAs(page, CLEMENCE, DOCS, "/songs");
  await page.evaluate(() => localStorage.setItem("notificationsLastSeen", "1"));
  await page.goto("/accords");
  const cloche = page.getByRole("button", { name: "Notifications" }).first();
  await expect(cloche, "la setlist du Groupe Paix, pas celle du Culte").toContainText("1");
  await cloche.click();
  await expect(page.getByRole("menu")).toContainText("Louange Paix fictive");
  await expect(page.getByRole("menu")).not.toContainText("Culte fictif");

  // Autre compte dans un contexte neuf : sa propre passe, filtrée sur son profil.
  const autre = await page.context().browser()!.newContext();
  const page2 = await autre.newPage();
  await signInAs(page2, BASILE, DOCS, "/songs");
  await page2.evaluate(() => localStorage.setItem("notificationsLastSeen", "1"));
  await page2.goto("/accords");
  await page2.getByRole("button", { name: "Notifications" }).first().click();
  await expect(page2.getByRole("menu")).toContainText("Culte fictif");
  await expect(page2.getByRole("menu")).not.toContainText("Louange Paix fictive");
  await autre.close();
});

// BUG-03 (lot AY, spec-navigation-2.md § 7) : une source de la cloche en échec ne doit pas faire avancer le curseur
// de lecture (`latestTs`) au-delà de ce qu'elle n'a pas rendu. Première passe : setlists en 500, une notification plus
// récente arrive ; passe suivante (10 min plus tard) : les setlists répondent et la setlist plus ancienne apparaît.
test("cloche : une lecture ratée des setlists ne fait pas perdre la setlist à la passe suivante (BUG-03)", async ({ page }) => {
  const maintenant = Date.now();
  const docs = {
    "setlists/paix-fictive": { ...setlist("Louange Paix fictive", "Groupe Paix"), createdAt: new Date(maintenant - 3_600_000) },
    "notifications/rappel-fictif": {
      title: "Rappel fictif", body: "", url: "/accueil", kind: "reminder", recipients: [], everyone: true,
      createdAt: new Date(maintenant - 600_000),
    },
  };
  await page.clock.install();
  await signInAs(page, CLEMENCE, docs, "/songs");
  await page.evaluate(() => localStorage.setItem("notificationsLastSeen", "1"));

  // Setlists : 500 tant que `panne`, puis Firestore réel (simulé), avec le filtre `> since` que le faux ignore.
  let panne = true;
  let echecs = 0;
  await page.route(/documents:runQuery/, (route) => {
    const corps = route.request().postData() ?? "";
    if (!/"collectionId":"setlists"/.test(corps) || !/"orderBy":\[\{"field":\{"fieldPath":"(createdAt|updatedAt)"/.test(corps)) return route.fallback();
    if (panne) {
      echecs++;
      return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { message: "panne simulée" } }) });
    }
    const depuis = /"timestampValue":"([^"]+)"/.exec(corps)?.[1];
    if (depuis && Date.parse(depuis) >= maintenant - 3_600_000) {
      return route.fulfill({ status: 200, contentType: "application/json", body: "[{\"readTime\":\"2026-01-01T00:00:00Z\"}]" });
    }
    return route.fallback();
  });

  await page.goto("/accords");
  const cloche = page.getByRole("button", { name: "Notifications" }).first();
  await expect.poll(() => echecs, { message: "la première passe a rencontré la panne" }).toBeGreaterThan(0);
  await page.waitForTimeout(500);

  panne = false;
  await page.clock.fastForward("11:00");
  await expect(cloche, "la setlist et le rappel").toContainText("2");
  await cloche.click();
  await expect(page.getByRole("menu")).toContainText("Louange Paix fictive");
  await expect(page.getByRole("menu")).toContainText("Rappel fictif");
});

// D1 (docs/spec-corrections-app-installee.md) : la cloche affichait « equipe:decoration », le code de l'audience.
test("cloche : un évènement d'équipe porte le nom de l'équipe, pas son code", async ({ page }) => {
  const evenement = {
    titre: "Atelier fictif", type: "loisir", pour: "equipe:decoration", date: "2099-12-19", heure: "13:00", heureFin: "", dateFin: "",
    lieu: "", description: "", organisateurUid: "uid-autre", organisateur: "Basile O.", createdAt: new Date(Date.now() - 3_600_000).toISOString(),
  };
  await signInAs(page, { ...CLEMENCE, dansEquipes: ["decoration"] }, { "evenements/atelier": evenement }, "/songs");
  await page.goto("/accords");
  await page.getByRole("button", { name: "Notifications" }).first().click();
  const menu = page.getByRole("menu");
  await expect(menu).toContainText("Atelier fictif");
  await expect(menu).toContainText("TEAM DÉCORATION");
  await expect(menu).not.toContainText("equipe:");
});

// Audit du 30/12/2026, point 3 : un envoi à beaucoup de monde crée une notification par personne ; les vingt dernières
// de l'église n'étaient alors plus les miennes.
const rappel = (recipients: string[], minutes: number, title: string) => ({
  title, body: "", url: "/accueil", kind: "reminder", recipients, everyone: recipients.length === 0, createdAt: new Date(Date.now() - minutes * 60_000),
});
const BEAUCOUP = {
  ...Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`notifications/autre-${i}`, rappel([`uid-autre-${i}`], 1 + i, "Rappel d'un autre")])),
  "notifications/le-mien": rappel([CLEMENCE.uid], 60, "Mon rappel fictif"),
  "notifications/a-tous": rappel([], 90, "Annonce fictive à tous"),
};

test("cloche : mon rappel reste, même après vingt-cinq rappels à d'autres", async ({ page }) => {
  await signInAs(page, CLEMENCE, BEAUCOUP, "/accords");
  await page.getByRole("button", { name: "Notifications" }).first().click();
  await expect(page.getByRole("menu")).toContainText("Mon rappel fictif");
  await expect(page.getByRole("menu")).toContainText("Annonce fictive à tous");
  await expect(page.getByRole("menu")).not.toContainText("Rappel d'un autre");
});

test("cloche : index pas encore créés, la lecture d'avant prend le relais", async ({ page }) => {
  let refus = 0;
  await signInAs(page, CLEMENCE, { "notifications/le-mien": rappel([CLEMENCE.uid], 60, "Mon rappel fictif"), "notifications/autre": rappel(["uid-autre"], 5, "Rappel d'un autre") }, "/songs");
  await page.route(/documents:runQuery/, (route) => {
    const corps = route.request().postData() ?? "";
    if (!/"collectionId":"notifications"/.test(corps) || !/"op":"OR"/.test(corps)) return route.fallback();
    refus++;
    return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify([{ error: { code: 400, message: "The query requires an index.", status: "FAILED_PRECONDITION" } }]) });
  });
  await page.goto("/accords");
  await page.getByRole("button", { name: "Notifications" }).first().click();
  await expect(page.getByRole("menu")).toContainText("Mon rappel fictif");
  await expect(page.getByRole("menu")).not.toContainText("Rappel d'un autre");
  expect(refus).toBe(1);
});

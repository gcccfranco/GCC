import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { BASE_URL_NAV2 } from "../playwright.config";
import { signInAs, type FakeProfile } from "./helpers/fakeSession";
import { icsEvenement, lienGoogle, nomDuFichier } from "../src/lib/calendrier/evenement";

// Lot AY, C1 (docs/spec-navigation-2.md § 6, § 8 C1) : « Ajouter à mon calendrier » d'un évènement. Le `.ics` se lit
// (DTSTART, DTEND, LOCATION, SUMMARY, fuseau Europe/Paris), le lien Google porte les mêmes champs. Noms inventés.
test.use({ baseURL: BASE_URL_NAV2 });

const KERMESSE = { id: "kermesse", titre: "Kermesse de Noël, à l'église", date: "2026-12-19", heure: "14:00", heureFin: "17:30", lieu: "Jardin; derrière", description: "Jeux\net goûter" };
const STAMP = new Date("2026-12-11T09:00:00Z");

test.describe("le fichier et le lien, sans navigateur", () => {
  test("un évènement à heures : DTSTART, DTEND en heure de Paris, SUMMARY et LOCATION échappés", () => {
    const ics = icsEvenement(KERMESSE, STAMP);
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("TZID:Europe/Paris");
    expect(ics).toContain("DTSTART;TZID=Europe/Paris:20261219T140000");
    expect(ics).toContain("DTEND;TZID=Europe/Paris:20261219T173000");
    expect(ics).toContain("SUMMARY:Kermesse de Noël\\, à l'église");
    expect(ics).toContain("LOCATION:Jardin\\; derrière");
    expect(ics).toContain("DESCRIPTION:Jeux\\net goûter");
    expect(ics).toContain("UID:kermesse@gcc-evenements");
    expect(ics).toContain("DTSTAMP:20261211T090000Z");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    // Aucune ligne de plus de 75 octets.
    for (const l of ics.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });

  test("sans heure de fin : une heure ; sans heure : toute la journée", () => {
    expect(icsEvenement({ ...KERMESSE, heureFin: "" }, STAMP)).toContain("DTEND;TZID=Europe/Paris:20261219T150000");
    const journee = icsEvenement({ ...KERMESSE, heure: "", heureFin: "" }, STAMP);
    expect(journee).toContain("DTSTART;VALUE=DATE:20261219");
    expect(journee).toContain("DTEND;VALUE=DATE:20261220");
    expect(journee).not.toContain("VTIMEZONE");
  });

  test("une fin après minuit tombe le lendemain, dans le fichier et dans le lien (audit du 30/12, n° 267)", () => {
    const veillee = { ...KERMESSE, date: "2026-12-31", heure: "20:00", heureFin: "01:00" };
    expect(icsEvenement(veillee, STAMP)).toContain("DTEND;TZID=Europe/Paris:20270101T010000");
    expect(new URL(lienGoogle(veillee)).searchParams.get("dates")).toBe("20261231T200000/20270101T010000");
    // Fin égale au début : pas vingt-quatre heures.
    expect(new URL(lienGoogle({ ...veillee, heureFin: "20:00" })).searchParams.get("dates")).toBe("20261231T200000/20261231T200000");
    // Une date de fin écrite n'est pas repoussée.
    expect(icsEvenement({ ...veillee, dateFin: "2027-01-01" }, STAMP)).toContain("DTEND;TZID=Europe/Paris:20270101T010000");
  });

  test("le lien Google porte les mêmes champs", () => {
    const url = new URL(lienGoogle(KERMESSE));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe(KERMESSE.titre);
    expect(url.searchParams.get("dates")).toBe("20261219T140000/20261219T173000");
    expect(url.searchParams.get("ctz")).toBe("Europe/Paris");
    expect(url.searchParams.get("location")).toBe(KERMESSE.lieu);
    expect(url.searchParams.get("details")).toBe(KERMESSE.description);
    expect(nomDuFichier(KERMESSE.titre)).toBe("kermesse-de-noel-a-l-eglise.ics");
  });
});

const MEMBRE: FakeProfile = { uid: "u-lison", email: "lison@example.com", firstName: "Lison", lastName: "R.", planningName: "Lison R." };
const EV = {
  titre: "Kermesse", type: "loisir", pour: "eglise", date: "2026-12-19", heure: "14:00", heureFin: "17:30", dateFin: "",
  lieu: "Jardin", description: "Jeux", liens: [], images: [], placesMax: null, inscriptions: "auto",
  sansCompte: false, lienExterne: "", contact: "", organisateurUid: "u-autre", organisateurNom: "Ruben K.", epingle: false, expiresAt: null,
  inscrits: 0, createdAt: "2026-11-20T10:00:00Z", updatedAt: "2026-11-20T10:00:00Z",
};

test("la fiche d'un évènement : Apple et Autre téléchargent le .ics, Google ouvre le lien", async ({ page }) => {
  await page.route(/docs\.google\.com\/spreadsheets/, (route) => route.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.clock.setFixedTime(new Date("2026-12-11T10:00:00"));
  await signInAs(page, MEMBRE, { "evenements/kermesse": EV }, "/evenements/kermesse");
  await page.getByTestId("ajouter-calendrier").filter({ visible: true }).click();
  const feuille = page.getByTestId("feuille-calendrier");
  await expect(feuille.getByRole("link", { name: "Google Agenda" })).toHaveAttribute("href", /calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=Kermesse&dates=20261219T140000%2F20261219T173000/);
  const [telechargement] = await Promise.all([page.waitForEvent("download"), feuille.getByRole("button", { name: "Apple Calendrier" }).click()]);
  expect(telechargement.suggestedFilename()).toBe("kermesse.ics");
  const ics = await readFile((await telechargement.path())!, "utf8");
  expect(ics).toContain("DTSTART;TZID=Europe/Paris:20261219T140000");
  expect(ics).toContain("LOCATION:Jardin");
});

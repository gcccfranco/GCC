import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, signInAs, type FakeProfile } from "./helpers/fakeSession";

// docs/spec-corrections-depot-30-12.md, point 11 : « à venir » se compte au jour de Paris, pas en heure universelle.

const NINA: FakeProfile = { uid: "uid-nina", email: ADMIN_EMAIL, planningName: "Nina O." };
const setlist = (title: string, date: string) => ({
  title, date, leader: "Nina O.", category: "Culte Francophone", ownerId: NINA.uid, isPrivate: false, isDraft: false,
  items: [], createdAt: new Date("2026-05-01T10:00:00Z"),
});

test("à 0 h 30 à Paris, la setlist de la veille n'est plus à venir", async ({ page }) => {
  await page.route(/docs\.google\.com\/spreadsheets/, (r) => r.fulfill({ status: 200, contentType: "text/csv", body: "" }));
  await page.clock.setFixedTime(new Date("2026-06-07T22:30:00Z")); // lundi 8 juin, 00:30 à Paris
  await signInAs(page, NINA, {
    "setlists/hier": setlist("Culte du 7 juin", "2026-06-07"),
    "setlists/demain": setlist("Culte du 14 juin", "2026-06-14"),
  }, "/setlists");
  await expect(page.getByText("Culte du 14 juin").first()).toBeVisible();
  await expect(page.getByText("Culte du 7 juin")).toHaveCount(0);
});

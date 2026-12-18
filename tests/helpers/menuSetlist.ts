import { expect, type Page } from "@playwright/test";

/** Une entrée du menu « ⋯ » de la page d'une setlist (dimanche-16 : lien de la présentation et export FreeShow y vivent). */
export async function cliquerMenuSetlist(page: Page, nom: string | RegExp) {
  await page.getByRole("button", { name: "Plus d'actions" }).first().click();
  await page.getByRole("menuitem", { name: nom }).click();
}

/** Le « Crayon » de la page d'une setlist, pour qui la règle (lot BC, BC-6 : il retouche pour tout le culte, sans
 *  question ; « Pour moi » est dans GCC Louange), dans la barre ou, quand la place manque (B7 : il se replie après
 *  Modifier), dans le menu « ⋯ ». Les anciens noms sont acceptés : ils visent le Crayon. */
export type NomMode = "Crayon" | "Adapter" | "Ma version";
/** Où est le Crayon : le bouton de la barre, ou l'entrée du ⋯ (replié). Attend que la barre soit posée. */
async function crayonDansLaBarre(page: Page) {
  const bouton = page.getByRole("button", { name: "Crayon", exact: true });
  await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().waitFor();
  return { bouton, dansLaBarre: await bouton.isVisible() };
}
export async function basculerMode(page: Page, _nom: NomMode = "Crayon") {
  void _nom;
  const { bouton, dansLaBarre } = await crayonDansLaBarre(page);
  if (dansLaBarre) {
    await bouton.click();
    return;
  }
  await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().click();
  await page.getByRole("menuitemcheckbox", { name: "Crayon" }).click();
}

/** Le Crayon est offert (et, avec `actif`, dans cet état) : le bouton de la barre, sinon l'entrée du menu « ⋯ », refermé ensuite. */
export async function verifierMode(page: Page, _nom: NomMode = "Crayon", actif?: boolean) {
  void _nom;
  const { bouton, dansLaBarre } = await crayonDansLaBarre(page);
  if (dansLaBarre) {
    await expect(bouton).toBeVisible();
    if (actif !== undefined) await expect(bouton).toHaveAttribute("aria-pressed", String(actif));
    return;
  }
  await page.getByRole("button", { name: "Plus d'actions" }).filter({ visible: true }).first().click();
  const entree = page.getByRole("menuitemcheckbox", { name: "Crayon" });
  await expect(entree).toBeVisible();
  if (actif !== undefined) await expect(entree).toHaveAttribute("aria-checked", String(actif));
  await page.keyboard.press("Escape");
}

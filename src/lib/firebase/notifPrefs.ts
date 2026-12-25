"use client";

// Préférences de notification par type, stockées dans gcc_import.notif_prefs.

import { checkPostgresApi, fetchPostgresApi } from "./api";
import { DEFAULT_NOTIF_PREFS, NOTIF_TYPES, type NotifLang, type NotifPrefs } from "@/types/user";

export async function getNotifPrefs(uid: string): Promise<NotifPrefs> {
  const res = await fetchPostgresApi(`/api_test/users/${encodeURIComponent(uid)}/notif-prefs`);
  await checkPostgresApi(res);
  const data = await res.json() as { prefs?: Record<string, unknown> };
  const out = { ...DEFAULT_NOTIF_PREFS };
  for (const key of NOTIF_TYPES) {
    const value = data.prefs?.[key];
    if (value !== undefined) out[key] = value !== false;
  }
  return out;
}

async function patchNotifPrefs(uid: string, fields: { prefs?: NotifPrefs; lang?: NotifLang }): Promise<void> {
  const res = await fetchPostgresApi(`/api_test/users/${encodeURIComponent(uid)}/notif-prefs`, {
    method: "PUT",
    body: JSON.stringify(fields),
  });
  await checkPostgresApi(res);
}

export async function saveNotifPrefs(uid: string, prefs: NotifPrefs): Promise<void> {
  await patchNotifPrefs(uid, { prefs });
}

/** Langue de l'interface, pour que les rappels du cron partent en français ou
 *  en 中文 (lue côté serveur par loadNotifLangs). */
export async function saveNotifLang(uid: string, lang: NotifLang): Promise<void> {
  await patchNotifPrefs(uid, { lang });
}

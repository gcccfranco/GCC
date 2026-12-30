"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Switch } from "@/components/ui/switch";
import { Bandeau } from "@/components/layout/Bandeau";
import { EchecLecture } from "@/components/layout/EchecLecture";
import { Card, CardContent } from "@/components/ui/card";
import { useProfile } from "@/lib/firebase/users";
import {
  isPushSupported,
  isStandalone,
  isIOS,
  isSubscribed,
  permissionState,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push/client";
import { compter } from "@/lib/usage";
import { getNotifPrefs, saveNotifPrefs } from "@/lib/firebase/notifPrefs";
import { BACK_OFFICE } from "@/lib/backOffice";
import {
  NOTIF_TYPES,
  NOTIF_TYPE_LABELS,
  type NotifPrefs,
  type NotifType,
} from "@/types/user";

// « Petit déj » (lot U3, PD4) n'a d'expéditeur qu'interrupteur ouvert : coupé, pas de bascule (Q14).
const TYPES_AFFICHES = NOTIF_TYPES.filter((type) => BACK_OFFICE || type !== "petitDej");

/** Réglage d'abonnement aux notifications push (rappels de service + setlist prête).
 *  Affiché sur la page profil. Gère la contrainte iOS (PWA installée requise). */
export function PushToggle() {
  const { t } = useTranslation();
  const { user } = useProfile();
  const uid = user?.uid;

  const [supported, setSupported] = useState(true);
  const [needsInstall, setNeedsInstall] = useState(false);
  // Le navigateur a bloqué les notifs pour ce site (permission « denied ») :
  // requestPermission() ne redemandera plus, il faut réautoriser à la main.
  const [denied, setDenied] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Préférences par type (chargées quand les notifs sont activées).
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const [prefsIllisibles, setPrefsIllisibles] = useState(false);
  const [prefBusy, setPrefBusy] = useState<NotifType | null>(null);

  useEffect(() => {
    const ok = isPushSupported();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lu du navigateur après le montage (pas d'écart d'hydratation)
    setSupported(ok);
    // Sur iOS, le push n'existe qu'en PWA installée sur l'écran d'accueil.
    setNeedsInstall(isIOS() && !isStandalone());
    if (ok) {
      setDenied(permissionState() === "denied");
      if (uid) isSubscribed(uid).then(setEnabled).catch(() => {});
    }
  }, [uid]);

  // Charge les préférences par type une fois les notifs activées.
  useEffect(() => {
    if (enabled && user && prefs === null && !prefsIllisibles) {
      getNotifPrefs(user.uid)
        .then(setPrefs)
        .catch(() => setPrefsIllisibles(true));
    }
  }, [enabled, user, prefs, prefsIllisibles]);

  if (!user) return null;

  async function toggle(next: boolean) {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      if (next) await subscribeToPush(user.uid);
      else await unsubscribeFromPush(user.uid);
      setEnabled(next);
    } catch (e) {
      // Si l'utilisateur vient de bloquer la pop-up, on bascule sur le message
      // « réautoriser » plutôt que l'erreur brute « Permission refusée ».
      const isDenied = permissionState() === "denied";
      setDenied(isDenied);
      if (!isDenied) {
        console.warn(e);
        setError(t("push.error"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function togglePref(type: NotifType, next: boolean) {
    if (!user || !prefs) return;
    setPrefs({ ...prefs, [type]: next }); // optimiste
    setPrefBusy(type);
    setError("");
    try {
      await saveNotifPrefs(user.uid, { [type]: next });
      compter("cmd.compte.notifPrefs");
    } catch {
      setPrefs((p) => (p ? { ...p, [type]: !next } : p)); // rollback
      setError(t("push.error"));
    } finally {
      setPrefBusy(null);
    }
  }

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <Bell className="h-5 w-5 text-foreground mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold text-sm text-foreground">
              {t("push.title", { defaultValue: "Notifications" })}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t("push.description", {
                defaultValue:
                  "Rappels avant un service (1 semaine puis 3 jours) et alerte quand une setlist est prête.",
              })}
            </p>
          </div>
          {supported && !needsInstall && !denied && (
            <Switch
              checked={enabled}
              disabled={busy}
              onCheckedChange={toggle}
              aria-label={t("push.title", { defaultValue: "Notifications" })}
            />
          )}
        </div>

        {supported && !needsInstall && !denied && enabled && prefs && (
          <div className="mt-4 pt-4 border-t border-border space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              {t("push.recevoir", { defaultValue: "Recevoir" })}
            </p>
            {TYPES_AFFICHES.map((type) => {
              const libelle = t(`push.types.${type}`, { defaultValue: NOTIF_TYPE_LABELS[type] });
              return (
                <div key={type} className="flex items-center justify-between gap-3">
                  <span className="text-sm text-foreground">{libelle}</span>
                  <Switch
                    checked={prefs[type]}
                    disabled={prefBusy === type}
                    onCheckedChange={(v) => togglePref(type, v)}
                    aria-label={libelle}
                  />
                </div>
              );
            })}
          </div>
        )}

        {supported && !needsInstall && !denied && enabled && !prefs && prefsIllisibles && (
          <EchecLecture reessayer={() => setPrefsIllisibles(false)} className="mt-3" />
        )}

        {!supported && (
          <p className="text-xs text-muted-foreground mt-3">
            {t("push.unsupported", {
              defaultValue: "Cet appareil ou ce navigateur ne supporte pas les notifications.",
            })}
          </p>
        )}

        {supported && needsInstall && (
          <Bandeau ton="alerte" role="status" icone={<BellOff className="h-4 w-4" aria-hidden />} className="mt-3">
            {t("push.iosInstall", {
              defaultValue:
                "Sur iPhone/iPad : ajoute d'abord le site à l'écran d'accueil (Partager, puis « Sur l'écran d'accueil »), puis ouvre-le depuis l'icône pour activer les notifications.",
            })}
          </Bandeau>
        )}

        {supported && !needsInstall && denied && (
          <Bandeau ton="alerte" role="status" icone={<BellOff className="h-4 w-4" aria-hidden />} className="mt-3">
            <p className="font-semibold">
              {t("push.blocked", { defaultValue: "Notifications bloquées dans ce navigateur" })}
            </p>
            <ol className="mt-1 list-decimal pl-5">
              {(t("push.blockedSteps", {
                returnObjects: true,
                defaultValue: ["Ouvre l'icône à gauche de l'adresse.", "Notifications, puis Autoriser.", "Recharge la page."],
              }) as string[]).map((etape) => (
                <li key={etape}>{etape}</li>
              ))}
            </ol>
          </Bandeau>
        )}

        {error && <p className="text-xs text-destructive mt-3">{error}</p>}
      </CardContent>
    </Card>
  );
}

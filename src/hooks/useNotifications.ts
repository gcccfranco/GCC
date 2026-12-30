import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { BACK_OFFICE } from "@/lib/backOffice";
import { getEvenementsSince } from "@/lib/firebase/evenements";
import { getSetlistsSince } from "@/lib/firebase/setlists";
import { getNotifsSince } from "@/lib/firebase/notifications";
import { ficheEvenement } from "@/lib/navigation";
import { useProfile } from "@/lib/firebase/users";
import { visibleCategories, isAdminUser, canSeeEvenement } from "@/lib/access";

// Notifications in-app par polling REST (jamais de listener WebChannel).
// Sources : évènements (toute l'église ou les sections du profil) + setlists
// des catégories du profil, ET les notifications
// push ponctuelles persistées (collection `notifications` : manuelles, rappels,
// diffusions — cf. src/lib/push/notifications.ts), filtrées sur le destinataire.
// Le « vu » est par appareil (localStorage), comme le badge annonces historique.
//
// Coût Firestore : chaque rafraîchissement est INCRÉMENTAL — il ne lit que ce
// qui est apparu depuis la dernière fois (`latestTs`), via getAnnoncesSince /
// getSetlistsSince (where createdAt/updatedAt > since + limit). Au premier
// chargement on lit un lot borné (limit), ensuite ~0 lecture quand rien de neuf.
// Le polling est espacé (cf. POLL_INTERVAL_MS) + rafraîchi au retour de focus.
// Lot LF (LF4) : focus/visibilité ne relancent pas une passe de moins de 60 s
// après la précédente (ECART_MIN_MS) ; `focus` + `visibilitychange` = une seule passe.
//
// N.B. ciblage volontairement différent du push : la cloche montre tout ce que
// le membre PEUT voir (catégories de son profil), tandis que le push « setlist
// prête » ne vise QUE l'équipe planifiée ce jour-là (résolue par nom de
// planning, cf. notify-setlist). Deux populations distinctes, par conception.

const NOTIFICATIONS_LAST_SEEN_KEY = "notificationsLastSeen";

// Espacé volontairement : le polling toutes les minutes rescannait les
// collections entières et faisait exploser les lectures Firestore. Le retour de
// focus/visibilité rafraîchit en plus, donc une nouveauté reste vite visible.
const POLL_INTERVAL_MS = 10 * 60_000; // 10 min
// Écart minimal entre deux passes déclenchées par focus/visibilité (lot LF, LF4) :
// ces deux évènements arrivent souvent ensemble et chaque passe coûte au moins
// une lecture par requête. Ni le montage de l'effet ni l'intervalle ne sont bridés.
const ECART_MIN_MS = 60_000;
const MAX_ITEMS = 20;

export interface NotificationItem {
  id: string;
  kind: "annonce" | "setlist-created" | "setlist-updated" | "manual" | "reminder" | "broadcast" | "presentation" | "scene" | "evenement" | "tache" | "salles";
  title: string;
  /** Catégorie d'origine (annonce/setlist) ; vide pour les push ponctuels. */
  category: string;
  date: number; // millis
  href: string;
}

function readLastSeen(): number {
  try {
    return Number(localStorage.getItem(NOTIFICATIONS_LAST_SEEN_KEY) ?? 0);
  } catch {
    return 0;
  }
}

export function useNotifications() {
  const { user, profile, loading } = useProfile();
  // Audit perf P2 (n° 4) : une seule passe au chargement. La passe attend le profil (sans lui, les catégories
  // sont vides et une seconde passe partait à son arrivée) et ne se relance que si son contenu change, pas à
  // chaque nouvel objet `profile`.
  const cleProfil = useMemo(() => (profile ? JSON.stringify(profile) : ""), [profile]);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  // Plus grande date déjà chargée : les requêtes suivantes ne lisent que l'après.
  const latestTsRef = useRef(0);
  // Miroir des items courants, pour fusionner sans dépendre du cycle de rendu.
  const itemsRef = useRef<NotificationItem[]>([]);
  // Heure de la dernière passe réellement lancée (0 = aucune).
  const derniereRef = useRef(0);

  // Le compte affiché : une relève partie avant un changement de compte ne doit rien poser après.
  const uidRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user || document.visibilityState !== "visible") return;
    derniereRef.current = Date.now();
    try {
      const since = latestTsRef.current;
      const [evenements, setlists, notifs] = await Promise.all([
        // Back-office coupé (lot 18) : la section Évènements n'est pas en ligne.
        BACK_OFFICE ? getEvenementsSince(since, MAX_ITEMS) : Promise.resolve([]),
        getSetlistsSince(since, MAX_ITEMS),
        getNotifsSince(user.uid, since, MAX_ITEMS),
      ]);
      if (uidRef.current !== user.uid) return;

      const admin = isAdminUser(user);
      const cats = profile ? visibleCategories(profile) : [];

      // Nouveautés depuis `since` (mêmes filtres qu'avant : pas soi-même, et
      // seulement les sections/catégories où le membre sert — admins : tout).
      const fresh: NotificationItem[] = [];

      for (const e of evenements) {
        if (e.organisateurUid === user.uid) continue;
        // Même règle que la fiche : section du profil, réunion de son équipe
        // (`equipe:x`, lot 7), coordination, admins. Avant le 19/09/2026 le filtre
        // ne connaissait que les catégories de service : aucune réunion
        // d'équipe n'atteignait la cloche.
        if (!canSeeEvenement(user, profile, e)) continue;
        const ts = Date.parse(e.createdAt) || 0;
        if (!ts) continue;
        fresh.push({
          id: `evenement-${e.id}`,
          kind: "evenement",
          title: e.titre,
          category: e.pour === "eglise" ? "" : e.pour,
          date: ts,
          // Lot G (G2) : une réunion mène à sa fiche de Back-Office › Réunions.
          href: ficheEvenement(e),
        });
      }

      for (const s of setlists) {
        if (s.ownerId === user.uid) continue;
        // Une setlist de fête n'annonce rien : chaque saisie en ferait une ligne aux admins (CF15).
        if (s.fete) continue;
        if (!admin && !cats.includes(s.category)) continue;
        const created = s.createdAt?.getTime() ?? 0;
        const updated = s.updatedAt?.getTime() ?? 0;
        const ts = Math.max(created, updated);
        if (!ts) continue;
        fresh.push({
          id: `setlist-${s.id}`,
          kind: updated > created ? "setlist-updated" : "setlist-created",
          title: s.title,
          category: s.category,
          date: ts,
          href: `/setlists/${s.id}`,
        });
      }

      // Push ponctuels (manuels / rappels / diffusions) : ceux qui me visent ou diffusés à tous. La requête le fait
      // déjà, sauf dans son repli sans index (`getNotifsSince`).
      for (const n of notifs) {
        if (!n.everyone && !n.recipients.includes(user.uid)) continue;
        const ts = n.createdAt?.getTime() ?? 0;
        if (!ts) continue;
        fresh.push({
          id: `push-${n.id}`,
          kind: n.kind,
          title: n.title,
          category: "",
          date: ts,
          href: n.url,
        });
      }

      // Fusion : items existants + nouveautés ; une setlist mise à jour écrase
      // son ancienne entrée (même id). Tri décroissant, on garde le top.
      const byId = new Map<string, NotificationItem>();
      for (const it of [...itemsRef.current, ...fresh]) byId.set(it.id, it);
      const merged = [...byId.values()].sort((a, b) => b.date - a.date).slice(0, MAX_ITEMS);

      itemsRef.current = merged;
      latestTsRef.current = merged.reduce((m, i) => Math.max(m, i.date), latestTsRef.current);

      const lastSeen = readLastSeen();
      setItems(merged);
      setUnreadCount(merged.filter((i) => i.date > lastSeen).length);
    } catch {
      /* réseau indisponible ou lecture refusée (les sources lèvent, BUG-03) : ni items ni curseur ne bougent, on
         retentera au prochain tick */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `cleProfil` relance la passe quand le profil change vraiment
  }, [user, cleProfil]);

  useEffect(() => {
    const uid = user?.uid ?? null;
    if (uidRef.current !== uid) {
      uidRef.current = uid;
      itemsRef.current = [];
      latestTsRef.current = 0;
      derniereRef.current = 0;
      // Compte quitté ou changé : tout se vide.
      setItems([]);
      setUnreadCount(0);
    }
    if (!user) return;
    if (loading) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la relève démarre ici
    refresh();
    const interval = setInterval(refresh, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - derniereRef.current >= ECART_MIN_MS) refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [user, loading, refresh]);

  // « Vu » jusqu'à la plus récente des notifications chargées : celle arrivée depuis reste à lire.
  const markAllSeen = useCallback(() => {
    try {
      localStorage.setItem(NOTIFICATIONS_LAST_SEEN_KEY, String(Math.max(readLastSeen(), latestTsRef.current)));
    } catch {
      /* stockage indisponible */
    }
    setUnreadCount(0);
  }, []);

  return { items, unreadCount, markAllSeen };
}

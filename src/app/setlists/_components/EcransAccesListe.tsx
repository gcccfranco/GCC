import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Lock, LogIn, UserPen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Bandeau } from "@/components/layout/Bandeau";
import { GROUPE } from "@/components/ui/group";
import { SetlistCard } from "@/components/setlists/SetlistCard";
import { listerCopies } from "@/lib/setlist/copieHorsLigne";
import { trierSetlists } from "@/lib/setlist/liste";
import { todayIso } from "@/lib/scene/dimanches";
import type { FSSetlist } from "@/types/setList";

/** Non connecté : les setlists sont réservées aux membres. */
export function EcranConnexionRequise() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="text-center space-y-4 max-w-sm">
        <Lock className="h-8 w-8 mx-auto text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{t("setlists.list.loginRequired")}</p>
        <div className="flex flex-col gap-2">
          <Link
            href="/login?from=/setlists"
            className="flex items-center justify-center gap-2 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <LogIn className="h-4 w-4" />
            {t("common.header.login")}
          </Link>
          <Link
            href="/signup"
            className="flex items-center justify-center gap-2 py-2.5 rounded-lg border border-border text-foreground text-sm font-semibold hover:bg-muted/50 transition-colors"
          >
            {t("common.header.signup")}
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Les setlists gardées sur l'appareil par ce compte, quand la base ne répond pas ; `sinon` s'il n'y en a aucune. */
export function SetlistsGardees({ uid, onReessayer, sinon }: { uid: string; onReessayer: () => void; sinon: ReactNode }) {
  const { t } = useTranslation();
  const [copies, setCopies] = useState<FSSetlist[]>([]);
  useEffect(() => {
    let vivant = true;
    listerCopies(uid).then((c) => vivant && setCopies(trierSetlists(c.map((x) => x.setlist), true, todayIso(), () => 0)), () => {});
    return () => { vivant = false; };
  }, [uid]);
  if (copies.length === 0) return sinon;
  return (
    <div data-testid="setlists-gardees">
      <Bandeau ton="info">
        <p>{t("setlists.list.copiesTitre")}</p>
        <button type="button" onClick={onReessayer} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{t("common.retry")}</button>
      </Bandeau>
      <ul className={`${GROUPE} mt-4 px-4 py-1`}>
        {copies.map((s) => <li key={s.id} className="group-row relative"><SetlistCard setlist={s} /></li>)}
      </ul>
    </div>
  );
}

/** Connecté mais profil illisible (réseau, quota ou base indisponible) : ≠ profil absent. */
export function EcranProfilIllisible({ onReessayer }: { onReessayer: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="text-center space-y-4 max-w-sm">
        <UserPen className="h-8 w-8 mx-auto text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{t("setlists.list.profileUnreadable")}</p>
        <button
          type="button"
          onClick={onReessayer}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          {t("common.retry")}
        </button>
      </div>
    </div>
  );
}

/** Connecté mais profil incomplet (les admins passent quand même). */
export function EcranProfilRequis() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="text-center space-y-4 max-w-sm">
        <UserPen className="h-8 w-8 mx-auto text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{t("setlists.list.profileRequired")}</p>
        <Link
          href="/profil?from=/setlists"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          {t("common.header.profile")}
        </Link>
      </div>
    </div>
  );
}

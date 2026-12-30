"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, resetPassword, useAuth } from "@/lib/firebase/auth";
import { getProfile } from "@/lib/firebase/users";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EcranMarque } from "@/components/auth/EcranMarque";
import { Retour } from "@/components/layout/EnTetePage";
import { NAVIGATION_2 } from "@/lib/navigation2";

/** Le chemin de `from` s'il reste sur le site, sinon `null`. On laisse le navigateur lire l'adresse comme il la
 *  suivra : il retire les tabulations et les retours à la ligne et lit `\` comme `/`, si bien que « //ailleurs »,
 *  « /\ailleurs » et « /<tab>/ailleurs » mènent tous à une autre origine. */
function cheminDuSite(demande: string | null): string | null {
  if (!demande?.startsWith("/")) return null;
  const ICI = "https://site.invalid";
  try {
    const adresse = new URL(demande, ICI);
    return adresse.origin === ICI ? adresse.pathname + adresse.search + adresse.hash : null;
  } catch {
    return null;
  }
}

/** Le formulaire de connexion : celui de `/login`, repris par l'app Musiciens sous `/musiciens/connexion`
 *  (docs/spec-corrections-app-installee.md, B2 : `/login` est hors de la portée de son manifeste, et s'ouvrait dans une
 *  fenêtre de navigateur). `app` : sans le retour vers les chants du site, et l'app pour destination par défaut.
 *  À placer sous un `Suspense` (`useSearchParams`). */
export function FormulaireConnexion({ app = false }: { app?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useSearchParams();
  // Navigation 2.0 : l'Accueil par défaut. `from` ne garde qu'une adresse du site.
  const from = cheminDuSite(params.get("from")) ?? (app ? "/musiciens/" : NAVIGATION_2 ? "/accueil" : "/setlists");
  // Une personne déjà connectée ne reste pas ici (C3 : le geste de retour y ramenait, connecté) ; pendant l'envoi du
  // formulaire, c'est `handleSubmit` qui choisit la destination (profil à compléter).
  const { user, loading: lectureCompte } = useAuth();
  const envoi = useRef(false);
  useEffect(() => {
    if (!lectureCompte && user && !envoi.current) router.replace(from);
  }, [lectureCompte, user, from, router]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  /** Ce qui manque, sous son champ, dans la langue de l'app (les bulles du navigateur suivent celle du téléphone). */
  const [manque, setManque] = useState<{ email?: string; password?: string }>({});
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    const vide = {
      email: !email.trim() ? t("signup.errorEmail") : !/^\S+@\S+$/.test(email.trim()) ? t("signup.errorEmailInvalid") : undefined,
      password: !password ? t("login.errorPassword") : undefined,
    };
    setManque(vide);
    if (vide.email || vide.password) {
      document.getElementById(vide.email ? "login-email" : "login-password")?.focus();
      return;
    }
    setLoading(true);
    envoi.current = true;
    try {
      const user = await signIn(email, password);
      // Comptes existants : profil à compléter à la connexion
      // Lecture en échec (undefined) : on va à `from`, pas à /profil.
      const profile = await getProfile(user.uid).catch(() => undefined);
      // `replace` : la page Connexion ne reste pas dans l'historique d'une personne connectée.
      router.replace(profile === null ? "/profil" : from);
    } catch (err) {
      envoi.current = false;
      // Erreur réseau ≠ identifiants invalides : ne pas accuser l'utilisateur à tort
      const code = (err as { code?: string })?.code;
      setError(t(
        code === "auth/network-request-failed" ? "login.errorNetwork"
        : code === "auth/too-many-requests" ? "login.errorTooMany"
        : code === "auth/user-disabled" ? "login.errorDisabled"
        : "login.errorInvalid"
      ));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError("");
    setInfo("");
    if (!email.trim()) {
      setError(t("login.resetNeedEmail"));
      return;
    }
    try {
      await resetPassword(email.trim());
      setInfo(t("login.resetSent"));
    } catch {
      setError(t("login.resetError"));
    }
  }

  return (
    // Lot U4 bis, B5 (Q13) : titre « Connexion » (l'app s'ouvre à toute l'église), la marque à côté
    // en grand, au-dessus ailleurs.
    <EcranMarque>
      {/* Navigation 2.0 : plus de visiteur, plus de retour vers les chants publics (§ 2.5). */}
      {!NAVIGATION_2 && !app && <Retour href="/setlists">{t("common.header.songs")}</Retour>}
      <h1 className="mb-5 text-2xl font-bold text-foreground">{t("login.heading")}</h1>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">{t("login.emailLabel")}</Label>
          <Input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setManque((m) => ({ ...m, email: undefined })); }}
            required
            aria-invalid={!!manque.email}
            aria-describedby={manque.email ? "login-email-manque" : undefined}
            autoComplete="email"
            className="h-11"
            placeholder={t("login.emailPlaceholder")}
          />
          {manque.email && <p id="login-email-manque" role="alert" className="text-sm text-destructive">{manque.email}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="login-password">{t("login.passwordLabel")}</Label>
          <Input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setManque((m) => ({ ...m, password: undefined })); }}
            required
            aria-invalid={!!manque.password}
            aria-describedby={manque.password ? "login-password-manque" : undefined}
            autoComplete="current-password"
            className="h-11"
            placeholder={t("login.passwordPlaceholder")}
          />
          {manque.password && <p id="login-password-manque" role="alert" className="text-sm text-destructive">{manque.password}</p>}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleForgotPassword}
              className="inline-flex min-h-11 cursor-pointer items-center text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              {t("login.forgotPassword")}
            </button>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {info && (
          <Alert>
            <AlertDescription>{info}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={loading} className="w-full h-11">
          {loading ? t("login.submitLoading") : t("login.submit")}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        {t("login.signupQuestion")}{" "}
        <Link
          href="/signup"
          className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-2"
        >
          {t("login.signupAction")}
        </Link>
      </p>
    </EcranMarque>
  );
}

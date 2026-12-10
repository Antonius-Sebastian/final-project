"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const { login, register, completeTotp } = useAuth();
  const { t, language } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const registerMode = mode === "register";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    if (challenge) {
      const message = await completeTotp(challenge, code);
      if (!message) {
        router.replace("/");
        return;
      }
      setError(message);
      setPending(false);
      return;
    }
    if (registerMode) {
      const message = await register(email, password, { language });
      if (!message) {
        router.replace("/");
        return;
      }
      setError(message);
      setPending(false);
      return;
    }
    const result = await login(email, password);
    if (result.challenge) {
      setChallenge(result.challenge);
      setPending(false);
      return;
    }
    if (!result.error) {
      router.replace("/");
      return;
    }
    setError(result.error);
    setPending(false);
  }

  return (
    <div className="grid items-start gap-10 md:grid-cols-[minmax(0,1.1fr)_minmax(18rem,24rem)] md:gap-16">
      <div className="flex max-w-xl flex-col gap-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          {registerMode ? t("auth.registerTitle") : t("auth.loginTitle")}
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          {registerMode ? t("auth.registerLead") : t("auth.loginLead")}
        </p>
      </div>
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        {challenge ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="account-totp">{t("auth.totpLabel")}</Label>
            <Input
              id="account-totp"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              disabled={pending}
              onChange={(event) => setCode(event.target.value)}
              aria-describedby="totp-hint"
            />
            <p id="totp-hint" className="text-sm text-muted-foreground">
              {t("auth.totpHint")}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-email">{t("auth.email")}</Label>
              <Input
                id="account-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                disabled={pending}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="account-password">{t("auth.password")}</Label>
              <Input
                id="account-password"
                type="password"
                autoComplete={registerMode ? "new-password" : "current-password"}
                required
                minLength={8}
                maxLength={128}
                value={password}
                disabled={pending}
                onChange={(event) => setPassword(event.target.value)}
                aria-describedby={registerMode ? "password-hint" : undefined}
              />
              {registerMode ? (
                <p id="password-hint" className="text-sm text-muted-foreground">
                  {t("auth.passwordHint")}
                </p>
              ) : null}
            </div>
          </>
        )}
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <Button type="submit" disabled={pending} className="w-full sm:w-fit">
          {pending
            ? t("auth.pending")
            : challenge
              ? t("auth.totpSubmit")
              : registerMode
                ? t("auth.submitRegister")
                : t("auth.submitLogin")}
        </Button>
        <p className="text-sm text-muted-foreground">
          {mode === "login" ? (
            <>
              {t("auth.needAccount")}{" "}
              <Link
                href="/register"
                className="font-medium text-primary-ink no-underline transition-colors duration-150 hover:text-foreground"
              >
                {t("auth.register")}
              </Link>
            </>
          ) : (
            <>
              {t("auth.haveAccount")}{" "}
              <Link
                href="/login"
                className="font-medium text-primary-ink no-underline transition-colors duration-150 hover:text-foreground"
              >
                {t("auth.login")}
              </Link>
            </>
          )}
        </p>
      </form>
    </div>
  );
}

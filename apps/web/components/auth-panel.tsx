"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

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
    if (mode === "register") {
      const message = await register(email, password, {
        username,
        language,
      });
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
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{mode === "register" ? t("auth.registerTitle") : t("auth.loginTitle")}</CardTitle>
        <CardDescription>{t("auth.blurb")}</CardDescription>
      </CardHeader>
      <CardContent>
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
              {mode === "register" ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="account-username">{t("auth.username")}</Label>
                  <Input
                    id="account-username"
                    autoComplete="nickname"
                    minLength={3}
                    maxLength={32}
                    value={username}
                    disabled={pending}
                    onChange={(event) => setUsername(event.target.value)}
                    aria-describedby="username-hint"
                  />
                  <p id="username-hint" className="text-sm text-muted-foreground">
                    {t("auth.usernameHint")}
                  </p>
                </div>
              ) : null}
              <div className="flex flex-col gap-2">
                <Label htmlFor="account-password">{t("auth.password")}</Label>
                <Input
                  id="account-password"
                  type="password"
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  disabled={pending}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-describedby={mode === "register" ? "password-hint" : undefined}
                />
                {mode === "register" ? (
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
          <Button type="submit" disabled={pending} className="w-full">
            {pending
              ? t("auth.pending")
              : challenge
                ? t("auth.totpSubmit")
                : mode === "register"
                  ? t("auth.submitRegister")
                  : t("auth.submitLogin")}
          </Button>
        </form>
        <p className="mt-4 text-sm text-muted-foreground">
          {mode === "login" ? (
            <>
              {t("auth.needAccount")}{" "}
              <Link
                href="/register"
                className="font-medium text-primary no-underline transition-colors duration-150 hover:text-foreground"
              >
                {t("auth.register")}
              </Link>
            </>
          ) : (
            <>
              {t("auth.haveAccount")}{" "}
              <Link
                href="/login"
                className="font-medium text-primary no-underline transition-colors duration-150 hover:text-foreground"
              >
                {t("auth.login")}
              </Link>
            </>
          )}
        </p>
        {mode === "login" && !challenge ? (
          <p className="mt-2 text-sm">
            <Link
              href="/forgot-password"
              className="font-medium text-primary no-underline transition-colors duration-150 hover:text-foreground"
            >
              {t("auth.forgot")}
            </Link>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

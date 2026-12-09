"use client";

import Link from "next/link";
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
import { useI18n } from "@/lib/i18n";

export function ForgotPasswordForm() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMissing(false);
    setCode(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = (await response.json()) as { detail?: string; reset_code?: string | null };
      if (!response.ok) {
        setError(body.detail || t("auth.pending"));
        setPending(false);
        return;
      }
      if (body.reset_code) {
        setCode(body.reset_code);
      } else {
        setMissing(true);
      }
    } catch {
      setError(t("auth.pending"));
    }
    setPending(false);
  }

  const resetHref = code
    ? `/reset-password?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`
    : "/reset-password";

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{t("forgot.title")}</CardTitle>
        <CardDescription>{t("forgot.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reset-email">{t("forgot.email")}</Label>
            <Input
              id="reset-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              disabled={pending}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? t("forgot.pending") : t("forgot.submit")}
          </Button>
        </form>
        {code ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">{t("forgot.issued")}</p>
            <p className="text-sm font-medium">{t("forgot.code")}</p>
            <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm break-all">
              {code}
            </p>
            <Button nativeButton={false} render={<Link href={resetHref} />}>
              {t("forgot.continue")}
            </Button>
          </div>
        ) : null}
        {missing ? <p className="text-sm text-muted-foreground">{t("forgot.missing")}</p> : null}
        <Link
          href="/login"
          className="text-sm font-medium text-primary no-underline transition-colors duration-150 hover:text-foreground"
        >
          {t("forgot.back")}
        </Link>
      </CardContent>
    </Card>
  );
}

export function ResetPasswordForm({
  initialEmail = "",
  initialCode = "",
}: {
  initialEmail?: string;
  initialCode?: string;
}) {
  const { t } = useI18n();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState(initialCode);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          reset_code: code,
          new_password: password,
        }),
      });
      if (!response.ok) {
        let detail = t("reset.pending");
        try {
          const body = (await response.json()) as { detail?: string };
          if (body.detail) {
            detail = body.detail;
          }
        } catch {
          detail = t("reset.pending");
        }
        setError(detail);
        setPending(false);
        return;
      }
      setDone(true);
    } catch {
      setError(t("reset.pending"));
    }
    setPending(false);
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{t("reset.title")}</CardTitle>
        <CardDescription>{t("reset.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {done ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm" role="status">
              {t("reset.done")}
            </p>
            <Button nativeButton={false} render={<Link href="/login" />}>
              {t("reset.login")}
            </Button>
          </div>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-email">{t("reset.email")}</Label>
              <Input
                id="new-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                disabled={pending}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-code">{t("reset.code")}</Label>
              <Input
                id="new-code"
                required
                value={code}
                disabled={pending}
                onChange={(event) => setCode(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-password">{t("reset.password")}</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={password}
                disabled={pending}
                onChange={(event) => setPassword(event.target.value)}
                aria-describedby="reset-password-hint"
              />
              <p id="reset-password-hint" className="text-sm text-muted-foreground">
                {t("auth.passwordHint")}
              </p>
            </div>
            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <Button type="submit" disabled={pending}>
              {pending ? t("reset.pending") : t("reset.submit")}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

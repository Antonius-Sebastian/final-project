"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { LanguageSelect } from "@/components/language-select";
import { PageFrame } from "@/components/page-frame";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, type SessionUser } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

async function readDetail(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    return body.detail || fallback;
  } catch {
    return fallback;
  }
}

export function SettingsScreen() {
  const { user, changePassword, replaceUser } = useAuth();
  const { t } = useI18n();

  return (
    <PageFrame
      title={t("settings.title")}
      description={t("settings.description")}
      action={
        <Button nativeButton={false} variant="outline" render={<Link href="/" />}>
          {t("settings.dashboard")}
        </Button>
      }
    >
      <section className="flex flex-col gap-2" aria-labelledby="email-heading">
        <h2 id="email-heading" className="font-heading text-lg font-semibold">
          {t("settings.email")}
        </h2>
        <p className="text-base text-foreground">{user?.email ?? "—"}</p>
      </section>
      <UsernameForm user={user} onUser={replaceUser} />
      <section className="flex max-w-md flex-col gap-2" aria-labelledby="language-heading">
        <h2 id="language-heading" className="font-heading text-lg font-semibold">
          {t("settings.language")}
        </h2>
        <p id="language-note" className="text-sm text-muted-foreground">
          {t("settings.languageHint")}
        </p>
        <LanguageSelect />
      </section>
      <PasswordForm changePassword={changePassword} />
      <ByokForm user={user} onUser={replaceUser} />
      <TotpForm user={user} onUser={replaceUser} />
    </PageFrame>
  );
}

function UsernameForm({
  user,
  onUser,
}: {
  user: SessionUser | null;
  onUser: (next: SessionUser | null) => void;
}) {
  const { t } = useI18n();
  const [username, setUsername] = useState(user?.username ?? "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      if (!response.ok) {
        setError(await readDetail(response, t("settings.username")));
        setPending(false);
        return;
      }
      onUser((await response.json()) as SessionUser);
      setSaved(true);
    } catch {
      setError(t("settings.username"));
    }
    setPending(false);
  }

  return (
    <section className="flex max-w-md flex-col gap-4" aria-labelledby="username-heading">
      <div className="flex flex-col gap-1">
        <h2 id="username-heading" className="font-heading text-lg font-semibold">
          {t("settings.username")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("settings.usernameHint")}</p>
      </div>
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <Input
          id="username"
          minLength={3}
          maxLength={32}
          value={username}
          disabled={pending}
          onChange={(event) => setUsername(event.target.value)}
          aria-labelledby="username-heading"
        />
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {saved ? (
          <p className="text-sm" role="status">
            {t("settings.usernameSaved")}
          </p>
        ) : null}
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("settings.changing") : t("settings.saveUsername")}
        </Button>
      </form>
    </section>
  );
}

function PasswordForm({
  changePassword,
}: {
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
}) {
  const { t } = useI18n();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setSaved(false);
    const message = await changePassword(currentPassword, newPassword);
    if (message) {
      setError(message);
      setPending(false);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setSaved(true);
    setPending(false);
  }

  return (
    <section className="flex max-w-md flex-col gap-4" aria-labelledby="password-heading">
      <div className="flex flex-col gap-1">
        <h2 id="password-heading" className="font-heading text-lg font-semibold">
          {t("settings.password")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("settings.passwordHint")}</p>
      </div>
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="current-password">{t("settings.current")}</Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            disabled={pending}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-password">{t("settings.new")}</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={newPassword}
            disabled={pending}
            onChange={(event) => setNewPassword(event.target.value)}
          />
        </div>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {saved ? (
          <p className="text-sm text-foreground" role="status">
            {t("settings.changed")}
          </p>
        ) : null}
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("settings.changing") : t("settings.change")}
        </Button>
      </form>
    </section>
  );
}

function ByokForm({
  user,
  onUser,
}: {
  user: SessionUser | null;
  onUser: (next: SessionUser | null) => void;
}) {
  const { t } = useI18n();
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const allowed = user?.byok_allowed !== false;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/auth/byok", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: apiKey }),
      });
      if (!response.ok) {
        setError(await readDetail(response, t("settings.byok")));
        setPending(false);
        return;
      }
      onUser((await response.json()) as SessionUser);
      setApiKey("");
      setNotice(t("settings.byokSaved"));
    } catch {
      setError(t("settings.byok"));
    }
    setPending(false);
  }

  async function clearKey() {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/auth/byok", { method: "DELETE" });
      if (!response.ok) {
        setError(await readDetail(response, t("settings.byok")));
        setPending(false);
        return;
      }
      if (user) {
        onUser({ ...user, byok_last4: null });
      }
      setNotice(t("settings.byokCleared"));
    } catch {
      setError(t("settings.byok"));
    }
    setPending(false);
  }

  return (
    <section className="flex max-w-md flex-col gap-4" aria-labelledby="byok-heading">
      <div className="flex flex-col gap-1">
        <h2 id="byok-heading" className="font-heading text-lg font-semibold">
          {t("settings.byok")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("settings.byokHint")}</p>
        {user?.byok_last4 ? (
          <p className="text-sm text-foreground">····{user.byok_last4}</p>
        ) : null}
      </div>
      {allowed ? (
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="byok">{t("settings.byokLabel")}</Label>
            <Input
              id="byok"
              type="password"
              autoComplete="off"
              value={apiKey}
              disabled={pending}
              onChange={(event) => setApiKey(event.target.value)}
            />
          </div>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {notice ? (
            <p className="text-sm" role="status">
              {notice}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending || apiKey.trim().length < 8}>
              {pending ? t("settings.changing") : t("settings.byokSave")}
            </Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => void clearKey()}>
              {t("settings.byokClear")}
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">{t("settings.byokOff")}</p>
      )}
    </section>
  );
}

function TotpForm({
  user,
  onUser,
}: {
  user: SessionUser | null;
  onUser: (next: SessionUser | null) => void;
}) {
  const { t } = useI18n();
  const [secret, setSecret] = useState("");
  const [otpauth, setOtpauth] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [recovery, setRecovery] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  async function start() {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/auth/totp/setup", { method: "POST" });
      if (!response.ok) {
        setError(await readDetail(response, t("settings.totp")));
        setPending(false);
        return;
      }
      const body = (await response.json()) as { secret: string; otpauth_url: string };
      setSecret(body.secret);
      setOtpauth(body.otpauth_url);
    } catch {
      setError(t("settings.totp"));
    }
    setPending(false);
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/totp/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!response.ok) {
        setError(await readDetail(response, t("settings.totp")));
        setPending(false);
        return;
      }
      const body = (await response.json()) as { recovery_codes: string[] };
      setRecovery(body.recovery_codes);
      setSecret("");
      setOtpauth("");
      setCode("");
      setNotice(t("settings.totpOn"));
      if (user) {
        onUser({ ...user, totp_enabled: true });
      }
    } catch {
      setError(t("settings.totp"));
    }
    setPending(false);
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/auth/totp/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, code }),
      });
      if (!response.ok) {
        setError(await readDetail(response, t("settings.totp")));
        setPending(false);
        return;
      }
      setPassword("");
      setCode("");
      setRecovery([]);
      setNotice(t("settings.totpOff"));
      if (user) {
        onUser({ ...user, totp_enabled: false });
      }
    } catch {
      setError(t("settings.totp"));
    }
    setPending(false);
  }

  return (
    <section className="flex max-w-md flex-col gap-4" aria-labelledby="totp-heading">
      <div className="flex flex-col gap-1">
        <h2 id="totp-heading" className="font-heading text-lg font-semibold">
          {t("settings.totp")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("settings.totpHint")}</p>
      </div>
      {user?.totp_enabled ? (
        <form className="flex flex-col gap-4" onSubmit={disable}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="totp-password">{t("settings.totpPassword")}</Label>
            <Input
              id="totp-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              disabled={pending}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="totp-off-code">{t("settings.totpCode")}</Label>
            <Input
              id="totp-off-code"
              required
              value={code}
              disabled={pending}
              onChange={(event) => setCode(event.target.value)}
            />
          </div>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {notice ? (
            <p className="text-sm" role="status">
              {notice}
            </p>
          ) : null}
          <Button type="submit" variant="outline" disabled={pending} className="self-start">
            {t("settings.totpDisable")}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <Button type="button" variant="outline" disabled={pending} className="self-start" onClick={() => void start()}>
            {t("settings.totpStart")}
          </Button>
          {secret ? (
            <form className="flex flex-col gap-4" onSubmit={confirm}>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">{t("settings.totpSecret")}</p>
                <p className="text-sm break-all">{secret}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">{t("settings.totpUri")}</p>
                <p className="text-sm break-all text-muted-foreground">{otpauth}</p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="totp-code">{t("settings.totpCode")}</Label>
                <Input
                  id="totp-code"
                  inputMode="numeric"
                  required
                  value={code}
                  disabled={pending}
                  onChange={(event) => setCode(event.target.value)}
                />
              </div>
              <Button type="submit" disabled={pending} className="self-start">
                {t("settings.totpConfirm")}
              </Button>
            </form>
          ) : null}
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {notice ? (
            <p className="text-sm" role="status">
              {notice}
            </p>
          ) : null}
          {recovery.length ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{t("settings.recovery")}</p>
              <ul className="grid grid-cols-2 gap-2 text-sm">
                {recovery.map((item) => (
                  <li key={item} className="rounded-lg border border-border px-2 py-1">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

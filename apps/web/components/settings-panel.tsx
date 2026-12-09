"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { PageFrame } from "@/components/page-frame";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";

export function SettingsScreen() {
  const { user, changePassword } = useAuth();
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
    <PageFrame
      title="Settings"
      description="The email on this login, and a way to change the password. You need the current password."
      action={
        <Button nativeButton={false} variant="outline" render={<Link href="/" />}>
          Open the dashboard
        </Button>
      }
    >
      <section className="flex flex-col gap-2" aria-labelledby="email-heading">
        <h2 id="email-heading" className="font-heading text-lg font-semibold">
          Email
        </h2>
        <p className="text-base text-foreground">{user?.email ?? "—"}</p>
      </section>

      <section className="flex max-w-md flex-col gap-4" aria-labelledby="password-heading">
        <div className="flex flex-col gap-1">
          <h2 id="password-heading" className="font-heading text-lg font-semibold">
            Password
          </h2>
          <p className="text-sm text-muted-foreground">
            Enter the current password and a new one.
          </p>
        </div>
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="current-password">Current password</Label>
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
            <Label htmlFor="new-password">New password</Label>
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
              Password changed.
            </p>
          ) : null}
          <Button type="submit" disabled={pending} className="self-start">
            {pending ? "Saving…" : "Change password"}
          </Button>
        </form>
      </section>

      <section className="flex max-w-md flex-col gap-4" aria-labelledby="later-heading">
        <div className="flex flex-col gap-1">
          <h2 id="later-heading" className="font-heading text-lg font-semibold">
            Not live
          </h2>
          <p className="text-sm text-muted-foreground">
            Placeholders only. These controls do not save anything.
          </p>
        </div>
        <fieldset disabled className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="byok">Bring your own key</Label>
            <Input id="byok" placeholder="Not live" aria-describedby="byok-note" />
            <p id="byok-note" className="text-sm text-muted-foreground">
              Not live. A key for your own model is not available yet.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="language">Language</Label>
            <Input id="language" placeholder="Not live" aria-describedby="language-note" />
            <p id="language-note" className="text-sm text-muted-foreground">
              Not live. Language choice is not available yet.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="preferences">Preferences</Label>
            <Input
              id="preferences"
              placeholder="Not live"
              aria-describedby="preferences-note"
            />
            <p id="preferences-note" className="text-sm text-muted-foreground">
              Not live. Preferences are not available yet.
            </p>
          </div>
        </fieldset>
      </section>
    </PageFrame>
  );
}

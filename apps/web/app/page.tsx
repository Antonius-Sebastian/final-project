"use client";

import { Dashboard } from "@/components/board/dashboard";
import { Landing } from "@/components/landing";
import { useAuth } from "@/lib/auth-context";

export default function Home() {
  const { ready, user } = useAuth();

  if (!ready) {
    return <p className="text-sm text-muted-foreground">Checking your session…</p>;
  }
  if (!user) {
    return <Landing />;
  }
  return <Dashboard />;
}

"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { AuthPanel } from "@/components/auth-panel";
import { ColorModeToggle } from "@/components/color-mode-toggle";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

const NAV = [
  {
    href: "/",
    label: "Dashboard",
    current: (pathname: string) => pathname === "/" || pathname.startsWith("/assets"),
  },
  {
    href: "/journal",
    label: "Journal",
    current: (pathname: string) => pathname.startsWith("/journal"),
  },
  {
    href: "/account",
    label: "Paper account",
    current: (pathname: string) => pathname.startsWith("/account"),
  },
  {
    href: "/help",
    label: "Help",
    current: (pathname: string) => pathname === "/help",
  },
] as const;

function Atmosphere() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_45%_at_10%_-10%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent_55%),radial-gradient(ellipse_50%_40%_at_95%_0%,color-mix(in_oklch,var(--bullish)_12%,transparent),transparent_50%)]"
    />
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-svh">
      <Atmosphere />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
        <header className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <Link
                href="/"
                className="font-heading text-2xl font-semibold tracking-tight text-foreground no-underline md:text-3xl"
              >
                Analysis Room
              </Link>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                Preview a tracked asset, then open it for the brief, the debate,
                and the paper trade. Simulation only.
              </p>
            </div>
            <p className="max-w-xs rounded-lg border border-border bg-card/70 px-3 py-2 text-xs text-muted-foreground">
              Decision-support and education. No live orders, no real funds, no
              financial advice.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Suspense fallback={<AppNav pathname="" />}>
              <AppNavPath />
            </Suspense>
            <SignedInControls />
            <ColorModeToggle />
          </div>
        </header>
        <Separator />
        <main>
          <Suspense fallback={<p className="text-sm text-muted-foreground">Checking your session…</p>}>
            <SignedInMain>{children}</SignedInMain>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function AppNavPath() {
  const pathname = usePathname();
  return <AppNav pathname={pathname} />;
}

function SignedInControls() {
  const { user, logout } = useAuth();
  if (!user) {
    return null;
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      <p className="hidden max-w-40 truncate text-xs text-muted-foreground sm:block">
        {user.email}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={() => void logout()}>
        Log out
      </Button>
    </div>
  );
}

function SignedInMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { ready, user } = useAuth();
  if (!ready) {
    return <p className="text-sm text-muted-foreground">Checking your session…</p>;
  }
  if (!user && pathname !== "/help") {
    return <AuthPanel />;
  }
  return children;
}

function AppNav({ pathname }: { pathname: string }) {
  const reduceMotion = useReducedMotion();

  return (
    <nav aria-label="App" className="min-w-0 flex-1">
      <ul className="flex w-full flex-wrap gap-1 rounded-xl border border-border bg-card/80 p-1">
        {NAV.map((item) => {
          const active = item.current(pathname);
          return (
            <li key={item.href} className="relative min-w-fit flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative z-10 flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium no-underline",
                  active
                    ? "text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
              {active ? (
                <motion.span
                  layoutId={reduceMotion ? undefined : "app-nav-pill"}
                  className="absolute inset-0 rounded-lg bg-primary"
                  transition={{ type: "spring", stiffness: 380, damping: 34 }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

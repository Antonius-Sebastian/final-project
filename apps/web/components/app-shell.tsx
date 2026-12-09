"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { JourneyNav } from "@/components/journey-nav";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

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
    <Suspense fallback={<AtmosphereShell>{children}</AtmosphereShell>}>
      <AppShellSwitch>{children}</AppShellSwitch>
    </Suspense>
  );
}

function AtmosphereShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-svh">
      <Atmosphere />
      {children}
    </div>
  );
}

function AppShellSwitch({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname.startsWith("/prototype")) {
    return <AtmosphereShell>{children}</AtmosphereShell>;
  }

  return (
    <div className="relative min-h-svh">
      <Atmosphere />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <Link
              href="/watchlist"
              className="font-heading text-2xl font-semibold tracking-tight text-foreground no-underline md:text-3xl"
            >
              Analysis Room
            </Link>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Follow one asset from watchlist to brief, debate, paper trade,
              journal, and backtest — simulation only.
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-3 sm:items-end">
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link href="/prototype" />}
              >
                Layout prototypes
              </Button>
              <ThemePicker />
            </div>
            <p className="max-w-xs rounded-lg border border-border bg-card/70 px-3 py-2 text-xs text-muted-foreground">
              Decision-support and education. No live orders, no real funds, no
              financial advice.
            </p>
          </div>
        </header>

        <JourneyNav />
        <Separator />
        <main>{children}</main>
      </div>
    </div>
  );
}

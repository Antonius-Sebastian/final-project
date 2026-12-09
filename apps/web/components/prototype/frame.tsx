"use client";

import { Columns2Icon, LayoutGridIcon, Table2Icon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode } from "react";

import { PrototypeProvider, usePrototype } from "@/components/prototype/prototype-context";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { VARIANTS, type VariantId } from "@/lib/prototype-data";
import { cn } from "@/lib/utils";

const ICONS: Record<VariantId, ComponentType<{ className?: string }>> = {
  ledger: Table2Icon,
  desk: LayoutGridIcon,
  split: Columns2Icon,
};

export function PrototypeFrame({ children }: { children: ReactNode }) {
  return (
    <PrototypeProvider>
      <PrototypeChrome>{children}</PrototypeChrome>
    </PrototypeProvider>
  );
}

function PrototypeChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { variant, setVariant, href } = usePrototype();
  const reduceMotion = useReducedMotion();
  const accountSection =
    pathname.startsWith("/prototype/journal") ||
    pathname.startsWith("/prototype/account");
  const active = VARIANTS.find((item) => item.id === variant) ?? VARIANTS[0];
  const blurb = accountSection
    ? "Journal and the paper account are account-wide. They stay put while you compare layouts. The picker changes the dashboard and the asset page."
    : active.blurb;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            href={href("/prototype")}
            className="font-heading text-2xl font-semibold tracking-tight text-foreground no-underline md:text-3xl"
          >
            Analysis Room
          </Link>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Layout prototypes. The current journey is unchanged.
          </p>
          <p className="mt-2 max-w-xl text-xs text-muted-foreground">
            Educational decision-support only. Not financial advice. No live
            orders and no real funds.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/help" />}
          >
            Help
          </Button>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/watchlist" />}
          >
            Current journey
          </Button>
          <ThemePicker />
        </div>
      </header>

      <nav aria-label="Prototype sections" className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <SectionLink href={href("/prototype")} active={sectionActive(pathname, "dashboard")}>
          Dashboard
        </SectionLink>
        <SectionLink
          href={href("/prototype/journal")}
          active={sectionActive(pathname, "journal")}
        >
          Journal
        </SectionLink>
        <SectionLink
          href={href("/prototype/account")}
          active={sectionActive(pathname, "account")}
        >
          Paper account
        </SectionLink>
      </nav>

      <div className="flex flex-col gap-3">
        <div
          role="group"
          aria-label="Choose a layout"
          className="flex flex-wrap gap-1 rounded-xl border border-border bg-card/80 p-1"
        >
          {VARIANTS.map((item) => {
            const Icon = ICONS[item.id];
            const pressed = item.id === variant;
            return (
              <div key={item.id} className="relative min-w-[8rem] flex-1">
                <button
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => setVariant(item.id)}
                  className={cn(
                    "relative z-10 flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
                    pressed
                      ? "text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" />
                  {item.label}
                </button>
                {pressed ? (
                  <motion.span
                    layoutId={reduceMotion ? undefined : "prototype-variant"}
                    className="absolute inset-0 rounded-lg bg-primary"
                    transition={{ type: "spring", stiffness: 380, damping: 34 }}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground">{blurb}</p>
      </div>

      {children}
    </div>
  );
}

function SectionLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "font-medium no-underline",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

function sectionActive(
  pathname: string,
  id: "dashboard" | "journal" | "account",
): boolean {
  if (id === "journal") {
    return pathname.startsWith("/prototype/journal");
  }
  if (id === "account") {
    return pathname.startsWith("/prototype/account");
  }
  return (
    !pathname.startsWith("/prototype/journal") &&
    !pathname.startsWith("/prototype/account")
  );
}

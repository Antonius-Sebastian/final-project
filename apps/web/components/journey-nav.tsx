"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { JOURNEY, journeyIndex } from "@/lib/journey";
import { cn } from "@/lib/utils";

export function JourneyNav() {
  const pathname = usePathname();
  const active = journeyIndex(pathname);
  const reduceMotion = useReducedMotion();

  const helpActive = pathname === "/help";

  return (
    <nav
      aria-label="Product journey"
      className="flex w-full flex-wrap items-center gap-2"
    >
      <ol className="flex w-full min-w-0 flex-wrap gap-1 rounded-xl border border-border bg-card/80 p-1 lg:w-auto lg:flex-1">
        {JOURNEY.map((step, index) => {
          const isActive = index === active;
          const isPast = active >= 0 && index < active;
          return (
            <li key={step.href} className="relative min-w-0 flex-1">
              <Link
                href={step.href}
                className={cn(
                  "relative z-10 flex items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium no-underline transition-colors",
                  isActive
                    ? "text-primary-foreground"
                    : isPast
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <span
                  className={cn(
                    "inline-flex size-5 items-center justify-center rounded-full text-[0.7rem]",
                    isActive
                      ? "bg-primary-foreground/20"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {step.short}
                </span>
                <span className="truncate">{step.label}</span>
              </Link>
              {isActive ? (
                <motion.span
                  layoutId={reduceMotion ? undefined : "journey-pill"}
                  className="absolute inset-0 rounded-lg bg-primary"
                  transition={{ type: "spring", stiffness: 380, damping: 34 }}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <Link
        href="/help"
        aria-current={helpActive ? "page" : undefined}
        className={cn(
          "ml-auto inline-flex shrink-0 items-center justify-center rounded-lg border px-2.5 py-2 text-sm font-medium no-underline lg:ml-0",
          helpActive
            ? "border-transparent bg-primary text-primary-foreground"
            : "border-border bg-card/80 text-muted-foreground hover:text-foreground",
        )}
      >
        Help
      </Link>
    </nav>
  );
}

"use client";

import { motion, useReducedMotion } from "motion/react";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";

import { ColorModeToggle } from "@/components/color-mode-toggle";
import { LanguageSelect } from "@/components/language-select";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth-context";
import { guestRedirect } from "@/lib/guest-access";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import { cn } from "@/lib/utils";

const NAV: {
  href: string;
  label: MessageKey;
  tour: string;
  current: (pathname: string) => boolean;
  admin?: boolean;
}[] = [
  {
    href: "/",
    label: "shell.dashboard",
    tour: "dashboard",
    current: (pathname) => pathname === "/" || pathname.startsWith("/assets"),
  },
  {
    href: "/journal",
    label: "shell.journal",
    tour: "journal",
    current: (pathname) => pathname.startsWith("/journal"),
  },
  {
    href: "/account",
    label: "shell.account",
    tour: "account",
    current: (pathname) => pathname.startsWith("/account"),
  },
  {
    href: "/settings",
    label: "shell.settings",
    tour: "settings",
    current: (pathname) => pathname.startsWith("/settings"),
  },
  {
    href: "/help",
    label: "shell.help",
    tour: "help",
    current: (pathname) => pathname === "/help",
  },
  {
    href: "/docs",
    label: "shell.docs",
    tour: "docs",
    current: (pathname) => pathname.startsWith("/docs"),
  },
  {
    href: "/admin",
    label: "shell.admin",
    tour: "admin",
    admin: true,
    current: (pathname) => pathname.startsWith("/admin"),
  },
];

const AUTH_ROUTES = new Set(["/login", "/register", "/forgot-password", "/reset-password"]);

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PublicFrame>{children}</PublicFrame>}>
      <ShellBody>{children}</ShellBody>
    </Suspense>
  );
}

function ShellBody({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { ready, user } = useAuth();
  const authRoute = AUTH_ROUTES.has(pathname);

  if (authRoute) {
    if (ready && user) {
      return <Replace href="/" />;
    }
    return <PublicFrame narrow>{children}</PublicFrame>;
  }

  if (!ready) {
    if (pathname === "/") {
      return <PublicFrame>{children}</PublicFrame>;
    }
    return (
      <PublicFrame>
        <SessionLine k="shell.checking" />
      </PublicFrame>
    );
  }

  if (!user) {
    if (guestRedirect(pathname)) {
      return <Replace href="/login" />;
    }
    return <PublicFrame>{children}</PublicFrame>;
  }

  return <WorkspaceFrame>{children}</WorkspaceFrame>;
}

function Replace({ href }: { href: string }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(href);
  }, [href, router]);

  return (
    <PublicFrame narrow={href === "/login"}>
      <SessionLine k={href === "/login" ? "shell.openingLogin" : "shell.openingDashboard"} />
    </PublicFrame>
  );
}

function PublicFrame({
  children,
  narrow = false,
}: {
  children: ReactNode;
  narrow?: boolean;
}) {
  return (
    <div className="relative min-h-svh">
      <div
        className={cn(
          "mx-auto flex w-full flex-col px-4 py-8 md:px-6 md:py-12",
          narrow ? "min-h-svh max-w-md justify-center gap-8" : "max-w-3xl gap-14",
        )}
      >
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <Link
              href="/"
              className="font-heading text-2xl font-semibold tracking-tight text-foreground no-underline transition-colors duration-150 hover:text-primary"
            >
              Analysis Room
            </Link>
            <p className="mt-1 text-xs text-muted-foreground">
              <SimulationLine />
            </p>
          </div>
          <div className="flex items-end gap-2">
            <LanguageSelect id="public-language" compact />
            <ColorModeToggle />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

function WorkspaceFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="px-4 pt-5 pb-4">
          <Link
            href="/"
            className="font-heading text-xl font-semibold tracking-tight text-sidebar-foreground no-underline transition-colors duration-150 hover:text-primary"
          >
            Analysis Room
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">
            <SimulationLine />
          </p>
        </div>
        <div className="flex-1 overflow-y-auto px-3">
          <AppNav pathname={pathname} />
        </div>
        <div className="border-t border-sidebar-border px-4 py-4">
          <AccountControls />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background px-4 py-3 md:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              render={
                <MenuButton />
              }
            >
              <MenuIcon />
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-72 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
            >
              <SheetHeader className="border-b border-sidebar-border pr-10">
                <SheetTitle>Analysis Room</SheetTitle>
                <SheetDescription>
                  <SimulationLine />
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-3 py-3">
                <AppNav pathname={pathname} onNavigate={() => setMenuOpen(false)} />
              </div>
              <div className="mt-auto border-t border-sidebar-border px-4 py-4">
                <AccountControls />
              </div>
            </SheetContent>
          </Sheet>
          <Link
            href="/"
            className="font-heading text-lg font-semibold tracking-tight text-foreground no-underline"
          >
            Analysis Room
          </Link>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function AccountControls() {
  const { user, logout } = useAuth();
  const router = useRouter();

  if (!user) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="truncate text-xs text-muted-foreground" title={user.email}>
        {user.username || user.email}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => {
            void logout().then(() => {
              router.replace("/login");
            });
          }}
        >
          <LogoutLabel />
        </Button>
        <ColorModeToggle />
      </div>
    </div>
  );
}

function SimulationLine() {
  const { t } = useI18n();
  return t("shell.simulation");
}

function SessionLine({ k }: { k: MessageKey }) {
  const { t } = useI18n();
  return <p className="text-sm text-muted-foreground">{t(k)}</p>;
}

function MenuButton() {
  const { t } = useI18n();
  return <Button variant="outline" size="icon" aria-label={t("shell.menu")} />;
}

function LogoutLabel() {
  const { t } = useI18n();
  return t("shell.logout");
}

function AppNav({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const { user } = useAuth();
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const items = NAV.filter((item) => !item.admin || user?.is_superuser);

  return (
    <nav aria-label={t("shell.nav")}>
      <ul className="flex flex-col gap-1">
        {items.map((item) => {
          const active = item.current(pathname);
          return (
            <li key={item.href} className="relative">
              <Link
                href={item.href}
                data-tour={item.tour}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "relative z-10 flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium no-underline outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "text-primary-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                {t(item.label)}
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

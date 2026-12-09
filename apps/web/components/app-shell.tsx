"use client";

import { motion, useReducedMotion } from "motion/react";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";

import { ColorModeToggle } from "@/components/color-mode-toggle";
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

const AUTH_ROUTES = new Set(["/login", "/register"]);

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <QuietFrame>
          <p className="text-sm text-muted-foreground">Checking your session…</p>
        </QuietFrame>
      }
    >
      <ShellBody>{children}</ShellBody>
    </Suspense>
  );
}

function ShellBody({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { ready, user } = useAuth();
  const authRoute = AUTH_ROUTES.has(pathname);

  const action = quietAction(pathname);

  if (authRoute) {
    if (ready && user) {
      return <Replace href="/" />;
    }
    return (
      <QuietFrame narrow action={action}>
        {children}
      </QuietFrame>
    );
  }

  if (!ready) {
    return (
      <QuietFrame action={action}>
        <p className="text-sm text-muted-foreground">Checking your session…</p>
      </QuietFrame>
    );
  }

  if (!user) {
    if (pathname === "/help") {
      return <QuietFrame action={action}>{children}</QuietFrame>;
    }
    return <Replace href="/login" />;
  }

  return <WorkspaceFrame>{children}</WorkspaceFrame>;
}

function Replace({ href }: { href: string }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(href);
  }, [href, router]);

  return (
    <QuietFrame action={quietAction(href)}>
      <p className="text-sm text-muted-foreground">
        {href === "/login" ? "Opening log in…" : "Opening the dashboard…"}
      </p>
    </QuietFrame>
  );
}

function QuietFrame({
  children,
  narrow = false,
  action,
}: {
  children: ReactNode;
  narrow?: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="relative min-h-svh">
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-8 px-4 py-8 md:py-12",
          narrow ? "min-h-svh max-w-md justify-center" : "max-w-3xl",
        )}
      >
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-heading text-2xl font-semibold tracking-tight text-foreground">
              Analysis Room
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Simulation only.</p>
          </div>
          <div className="flex items-center gap-3">
            {action}
            <ColorModeToggle />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

function quietAction(pathname: string) {
  const className =
    "text-sm font-medium text-muted-foreground no-underline transition-colors duration-150 hover:text-primary";
  if (pathname === "/help") {
    return (
      <Link href="/login" className={className}>
        Log in
      </Link>
    );
  }
  return (
    <Link href="/help" className={className}>
      Help
    </Link>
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
          <p className="mt-1 text-xs text-muted-foreground">Simulation only.</p>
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
                <Button variant="outline" size="icon" aria-label="Open menu" />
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
                <SheetDescription>Simulation only.</SheetDescription>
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
        {user.email}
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
          Log out
        </Button>
        <ColorModeToggle />
      </div>
    </div>
  );
}

function AppNav({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <nav aria-label="App">
      <ul className="flex flex-col gap-1">
        {NAV.map((item) => {
          const active = item.current(pathname);
          return (
            <li key={item.href} className="relative">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "relative z-10 flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium no-underline outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "text-primary-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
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

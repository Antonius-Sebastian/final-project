"use client";

import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { WorkspaceProvider } from "@/lib/workspace-context";

function SessionWorkspace({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return (
    <WorkspaceProvider key={user ? String(user.id) : "signed-out"}>
      {children}
    </WorkspaceProvider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SessionWorkspace>
          <AppShell>{children}</AppShell>
        </SessionWorkspace>
      </AuthProvider>
    </ThemeProvider>
  );
}

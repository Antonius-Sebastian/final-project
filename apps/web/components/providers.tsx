"use client";

import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { TourProvider } from "@/components/help-tour";
import { SidebarProvider } from "@/components/sidebar-context";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { I18nProvider } from "@/lib/i18n";
import type { Language } from "@/lib/messages";
import { WorkspaceProvider } from "@/lib/workspace-context";

function SessionWorkspace({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return (
    <WorkspaceProvider key={user ? String(user.id) : "signed-out"}>
      {children}
    </WorkspaceProvider>
  );
}

export function Providers({
  initialLanguage,
  children,
}: {
  initialLanguage: Language;
  children: ReactNode;
}) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <I18nProvider initialLanguage={initialLanguage}>
          <SessionWorkspace>
            <SidebarProvider>
              <TourProvider>
                <AppShell>{children}</AppShell>
              </TourProvider>
            </SidebarProvider>
          </SessionWorkspace>
        </I18nProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

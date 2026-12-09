import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";

import { Providers } from "@/components/providers";
import { isLanguage, type Language } from "@/lib/messages";

import "./globals.css";

export const metadata: Metadata = {
  title: "Analysis Room",
  description:
    "Dashboard of tracked assets, with a brief, multi-agent debate, paper trade, journal, and backtest for the one you open. Educational simulation only.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="graphite-night" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('analysis-room-theme');var light=t==='light'||t==='graphite-day';var root=document.documentElement;root.dataset.theme=light?'graphite-day':'graphite-night';root.classList.toggle('dark',!light);root.style.colorScheme=light?'light':'dark';if(localStorage.getItem('analysis-room-sidebar')==='closed'){root.dataset.sidebar='closed';}var m=document.cookie.match(/(?:^|; )analysis-room-language=(en|id|ms)/);if(m){root.lang=m[1];}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <Suspense fallback={<BootShell />}>
          <CookiedProviders>{children}</CookiedProviders>
        </Suspense>
      </body>
    </html>
  );
}

function BootShell() {
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-3xl flex-col gap-3 px-4 py-8">
      <p className="font-heading text-2xl font-semibold tracking-tight">Analysis Room</p>
      <p className="text-sm text-muted-foreground">Checking your session…</p>
    </div>
  );
}

async function CookiedProviders({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const stored = jar.get("analysis-room-language")?.value;
  const language: Language = isLanguage(stored) ? stored : "en";
  return <Providers initialLanguage={language}>{children}</Providers>;
}

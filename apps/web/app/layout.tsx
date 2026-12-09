import type { Metadata } from "next";

import { Providers } from "@/components/providers";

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
            __html: `(function(){try{var k='analysis-room-theme';var t=localStorage.getItem(k)||'graphite-night';var dark=['graphite-night','contrast-ledger'];document.documentElement.dataset.theme=t;document.documentElement.classList.toggle('dark',dark.indexOf(t)>=0);document.documentElement.style.colorScheme=dark.indexOf(t)>=0?'dark':'light';}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

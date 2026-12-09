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
            __html: `(function(){try{var t=localStorage.getItem('analysis-room-theme');var light=t==='light'||t==='graphite-day';var root=document.documentElement;root.dataset.theme=light?'graphite-day':'graphite-night';root.classList.toggle('dark',!light);root.style.colorScheme=light?'light':'dark';}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

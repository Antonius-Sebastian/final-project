"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";

import { PageFrame } from "@/components/page-frame";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const FLOW = [
  "Register or log in. Your watchlist, journal, and paper account stay on that login.",
  "Add an asset on the dashboard. Choosing it loads the live price, sentiment, and headlines in the preview.",
  "Open the asset page for the brief, including on-chain activity, then the debate.",
  "Run the four-agent debate: bullish, bearish, trader, then risk-management.",
  "Record a paper trade if you want a simulated execution of the recommendation.",
  "Review the journal and the paper account.",
  "Run a backtest against buy-and-hold for the same asset and window.",
] as const;

const PAGES: { href: string | null; label: string; summary: string }[] = [
  {
    href: "/",
    label: "Dashboard",
    summary:
      "Add and remove assets. The list stays on screen with a preview: price, 24-hour change, a 7-day line, sentiment, the latest recommendation, paper position, and a headline teaser.",
  },
  {
    href: null,
    label: "Asset detail",
    summary:
      "Open an asset from the dashboard. The page holds the brief (price, sentiment, news, and on-chain), the debate, the paper trade, journal entries for that asset, and the backtest. The address is /assets/ followed by the symbol. A failed price, news, sentiment, on-chain, or debate stays in that section.",
  },
  {
    href: "/journal",
    label: "Journal",
    summary: "Past analyses and recommendations across every asset.",
  },
  {
    href: "/account",
    label: "Paper account",
    summary:
      "Virtual cash, open paper positions, and simulated executions. Nothing here places a live order.",
  },
  {
    href: "/settings",
    label: "Settings",
    summary:
      "The email on this login, and a form to change the password. Bring-your-own-key, language, and preferences are marked not live.",
  },
  {
    href: "/help",
    label: "Help",
    summary: "What this app is, and the order to follow for one asset.",
  },
];

function Settle({ index, children }: { index: number; children: ReactNode }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 6, filter: "blur(3px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{
        delay: Math.min(index * 0.04, 0.2),
        duration: 0.28,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

export function HelpSection() {
  return (
    <PageFrame
      title="Help"
      description="Paper trading only. This is decision support and education, not financial advice."
      action={
        <Button nativeButton={false} render={<Link href="/" />}>
          Open the dashboard
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Settle index={0}>
          <Card>
            <CardHeader>
              <CardTitle>What this is</CardTitle>
              <CardDescription>
                A workspace for the assets you track. One selected asset drives
                the live brief, the debate, and the paper trade.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              No live orders, no real funds, and no financial advice. You keep
              the final decision. Sign in so the watchlist and the paper
              account stay yours. Older addresses such as /watchlist, /brief,
              /analysis, /paper, and /backtest open the dashboard or the
              selected asset.
            </CardContent>
          </Card>
        </Settle>

        <Settle index={1}>
          <Card>
            <CardHeader>
              <CardTitle>Suggested flow</CardTitle>
              <CardDescription>
                Follow one asset in this order. Dashboard, Journal, Paper
                account, Settings, and Help stay in the sidebar.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="flex flex-col gap-2 text-sm">
                {FLOW.map((step, index) => (
                  <li key={step} className="flex items-start gap-2">
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[0.7rem] text-muted-foreground">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </Settle>

        <Settle index={2}>
          <Card>
            <CardHeader>
              <CardTitle>Pages</CardTitle>
              <CardDescription>
                The dashboard is home. The asset page holds the work for one
                symbol.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-3">
                {PAGES.map((page) => (
                  <li key={page.label} className="text-sm">
                    {page.href ? (
                      <Link
                        href={page.href}
                        className="font-medium text-foreground no-underline transition-colors duration-150 hover:text-primary"
                      >
                        {page.label}
                      </Link>
                    ) : (
                      <p className="font-medium text-foreground">{page.label}</p>
                    )}
                    <p className="text-muted-foreground">{page.summary}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </Settle>
      </div>
    </PageFrame>
  );
}

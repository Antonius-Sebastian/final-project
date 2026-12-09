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
import { JOURNEY } from "@/lib/journey";

const PAGE_SUMMARY: Record<string, string> = {
  "/watchlist": "Add the assets you care about, then select one.",
  "/brief":
    "Read the selected asset’s market snapshot, sentiment, and headlines.",
  "/analysis":
    "Run the four-agent debate (bullish, bearish, trader, risk-management), then read the recommendation, risk constraints, and transcript.",
  "/paper":
    "Simulate the latest recommendation with virtual cash. This never places a live order.",
  "/journal": "Review past analyses, recommendations, and paper trades.",
  "/backtest":
    "Replay recorded paper trades against daily closes, compared with buy-and-hold for the same asset and period.",
};

const FLOW = [
  "Add an asset to the watchlist and select it.",
  "Read its brief.",
  "Run the four-agent analysis.",
  "Paper trade the recommendation.",
  "Review the journal.",
  "Backtest against buy-and-hold.",
] as const;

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
        <Button nativeButton={false} render={<Link href="/watchlist" />}>
          Start at watchlist
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Settle index={0}>
          <Card>
            <CardHeader>
              <CardTitle>What this is</CardTitle>
              <CardDescription>
                A workspace for one selected asset. It records a simulated
                paper trade and a backtest.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              No live orders, no real funds, and no financial advice. You keep
              the final decision.
            </CardContent>
          </Card>
        </Settle>

        <Settle index={1}>
          <Card>
            <CardHeader>
              <CardTitle>Suggested flow</CardTitle>
              <CardDescription>
                Follow one asset in this order. The journey rail can open any
                step.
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
                Each step has one job. Help sits beside that journey.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-3">
                {JOURNEY.map((step) => (
                  <li key={step.href} className="flex items-start gap-2 text-sm">
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[0.7rem] text-muted-foreground">
                      {step.short}
                    </span>
                    <div>
                      <Link
                        href={step.href}
                        className="font-medium text-foreground no-underline hover:text-primary"
                      >
                        {step.label}
                      </Link>
                      <p className="text-muted-foreground">
                        {PAGE_SUMMARY[step.href]}
                      </p>
                    </div>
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

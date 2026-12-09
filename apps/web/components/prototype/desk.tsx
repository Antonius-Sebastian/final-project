"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { usePrototype } from "@/components/prototype/prototype-context";
import {
  ActionBadge,
  AnalysisPanel,
  AssetActions,
  AssetHeader,
  BacktestPanel,
  BoardNote,
  BriefPanel,
  changeClass,
  Enter,
  JournalPanel,
  PaperPanel,
  positionLabel,
  SentimentBar,
  Sparkline,
  SourceBadge,
  useDetailWindow,
} from "@/components/prototype/shared";
import { usePrototypeData } from "@/components/prototype/use-prototype-data";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatChange, formatPercent, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "brief", label: "Brief" },
  { id: "analysis", label: "Analysis" },
  { id: "paper", label: "Paper trade" },
  { id: "journal", label: "Journal" },
  { id: "backtest", label: "Backtest" },
] as const;

export function DeskDashboard() {
  const data = usePrototypeData();
  const { href } = usePrototype();
  const reduceMotion = useReducedMotion();

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          Assets
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground">
          A card for each asset, with the price, the vote, the latest
          recommendation, and the paper position. Open a card to read the rest.
        </p>
        <BoardNote status={data.status} />
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.rows.map((row, index) => {
          const selected = data.selectedSymbol === row.symbol;
          return (
            <motion.li
              key={row.symbol}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: Math.min(index * 0.04, 0.24),
                duration: 0.28,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              <Link
                href={href(`/prototype/${row.symbol.toLowerCase()}`)}
                aria-label={`Open ${row.name}`}
                className="group block h-full rounded-xl no-underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Card
                  className={cn(
                    "h-full transition-colors group-hover:bg-muted/30",
                    selected && "ring-primary",
                  )}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="font-heading text-xl font-semibold tracking-tight">
                          {row.symbol}
                        </CardTitle>
                        <CardDescription>{row.name}</CardDescription>
                      </div>
                      <SourceBadge sample={row.sample} />
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    {row.quoteLoading ? (
                      <Skeleton className="h-10 w-32" />
                    ) : row.quote ? (
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <p className="font-heading text-3xl font-semibold tracking-tight">
                            {formatUsd(row.quote.priceUsd)}
                          </p>
                          <p
                            className={cn(
                              "text-sm font-medium",
                              changeClass(row.quote.change24hPercent),
                            )}
                          >
                            24h {formatChange(row.quote.change24hPercent)}
                          </p>
                        </div>
                        {row.sparkline ? (
                          <Sparkline
                            values={row.sparkline}
                            width={88}
                            height={36}
                            sample={!row.sample && row.sparklineSample}
                          />
                        ) : null}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No price yet</p>
                    )}
                    {row.sentiment ? (
                      <div className="flex flex-col gap-1.5">
                        <SentimentBar
                          up={row.sentiment.upPercent}
                          down={row.sentiment.downPercent}
                        />
                        <p className="text-xs text-muted-foreground">
                          {formatPercent(row.sentiment.upPercent)} up ·{" "}
                          {formatPercent(row.sentiment.downPercent)} down
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No sentiment yet</p>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      {row.recommendation ? (
                        <ActionBadge action={row.recommendation.action} />
                      ) : (
                        <span className="text-sm text-muted-foreground">None yet</span>
                      )}
                      <span className="text-right text-xs text-muted-foreground">
                        {row.positionLoading
                          ? "Position…"
                          : positionLabel(row.positionQuantity, row.symbol)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </Enter>
  );
}

export function DeskDetail({ symbol }: { symbol: string }) {
  const { snapshotFor } = usePrototypeData();
  const snapshot = snapshotFor(symbol);
  const { days, setDays } = useDetailWindow(snapshot.backtest?.days);

  return (
    <Enter className="flex flex-col gap-8 pb-24">
      <AssetHeader snapshot={snapshot} />
      <nav aria-label="Asset sections" className="flex flex-wrap gap-x-4 gap-y-2">
        {SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="text-sm font-medium text-muted-foreground no-underline hover:text-foreground"
          >
            {section.label}
          </a>
        ))}
      </nav>
      <section id="brief" className="scroll-mt-6 flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Brief</h2>
        <BriefPanel snapshot={snapshot} />
      </section>
      <section id="analysis" className="scroll-mt-6 flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Analysis</h2>
        <AnalysisPanel snapshot={snapshot} />
      </section>
      <section id="paper" className="scroll-mt-6 flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight">
          Paper trade
        </h2>
        <PaperPanel snapshot={snapshot} />
      </section>
      <section id="journal" className="scroll-mt-6 flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Journal</h2>
        <JournalPanel snapshot={snapshot} />
      </section>
      <section id="backtest" className="scroll-mt-6 flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Backtest</h2>
        <BacktestPanel snapshot={snapshot} days={days} onDays={setDays} />
      </section>
      <div className="sticky bottom-4 z-20">
        <div className="rounded-xl bg-card/95 px-4 py-3 ring-1 ring-foreground/10 backdrop-blur-sm">
          <AssetActions
            symbol={snapshot.symbol}
            days={days}
            showDebate
            showPaper
            showBacktest
          />
        </div>
      </div>
    </Enter>
  );
}

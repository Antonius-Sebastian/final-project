"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { usePrototype } from "@/components/prototype/prototype-context";
import {
  ActionBadge,
  AnalysisPanel,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatChange, formatPercent, formatUsd } from "@/lib/format";
import type { AssetSnapshot } from "@/lib/prototype-data";

const ROW =
  "grid grid-cols-[minmax(8.5rem,1.35fr)_6.75rem_4.75rem_4.75rem_9rem_7.5rem_minmax(6.5rem,0.9fr)] items-center gap-3 px-4";

export function LedgerDashboard() {
  const data = usePrototypeData();
  const { href } = usePrototype();
  const reduceMotion = useReducedMotion();
  const openPositions = data.account.positions.length;

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          Assets
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground">
          Every tracked asset in one table. Open a row for the brief, the
          debate, and the paper trade.
        </p>
        <BoardNote status={data.status} />
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Virtual cash</CardDescription>
            <CardTitle className="font-heading text-2xl font-semibold tracking-tight">
              {data.account.cashUsd === null ? "—" : formatUsd(data.account.cashUsd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data.account.sample ? "Sample paper account" : "Paper account"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Assets</CardDescription>
            <CardTitle className="font-heading text-2xl font-semibold tracking-tight">
              {data.rows.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data.status === "watchlist" ? "On your watchlist" : "Sample board"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Paper positions</CardDescription>
            <CardTitle className="font-heading text-2xl font-semibold tracking-tight">
              {openPositions}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Quantity above zero
          </CardContent>
        </Card>
      </div>

      <div className="overflow-x-auto rounded-xl bg-card ring-1 ring-foreground/10">
        <div className="min-w-[920px]" role="table" aria-label="Assets">
          <div
            role="row"
            className={`${ROW} border-b border-border py-2 text-xs text-muted-foreground`}
          >
            <span role="columnheader">Asset</span>
            <span role="columnheader" className="text-right">
              Price
            </span>
            <span role="columnheader" className="text-right">
              24h
            </span>
            <span role="columnheader" className="text-right">
              7d
            </span>
            <span role="columnheader">Sentiment</span>
            <span role="columnheader">Recommendation</span>
            <span role="columnheader" className="text-right">
              Paper position
            </span>
          </div>
          {data.rows.map((row, index) => (
            <motion.div
              key={row.symbol}
              role="row"
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: Math.min(index * 0.04, 0.24),
                duration: 0.28,
                ease: [0.16, 1, 0.3, 1],
              }}
              className={`${ROW} relative border-b border-border py-3 last:border-b-0 hover:bg-muted/40`}
            >
              <Link
                href={href(`/prototype/${row.symbol.toLowerCase()}`)}
                className="absolute inset-0 z-10 rounded-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                aria-label={`Open ${row.name}`}
              />
              <div role="cell" className="pointer-events-none relative z-20 flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {row.symbol}
                  <SourceBadge sample={row.sample} />
                </span>
                <span className="text-xs text-muted-foreground">{row.name}</span>
              </div>
              <div role="cell" className="pointer-events-none relative z-20 text-right font-medium">
                <PriceCell row={row} />
              </div>
              <div
                role="cell"
                className={`pointer-events-none relative z-20 text-right text-sm font-medium ${changeClass(row.quote?.change24hPercent)}`}
              >
                {row.quote ? formatChange(row.quote.change24hPercent) : "—"}
              </div>
              <div role="cell" className="pointer-events-none relative z-20 flex justify-end">
                <SparkCell row={row} />
              </div>
              <div role="cell" className="pointer-events-none relative z-20 flex flex-col gap-1">
                {row.sentiment ? (
                  <>
                    <SentimentBar
                      up={row.sentiment.upPercent}
                      down={row.sentiment.downPercent}
                    />
                    <span className="text-xs text-muted-foreground">
                      {formatPercent(row.sentiment.upPercent)} up
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">—</span>
                )}
              </div>
              <div role="cell" className="pointer-events-none relative z-20">
                {row.recommendation ? (
                  <ActionBadge action={row.recommendation.action} />
                ) : (
                  <span className="text-sm text-muted-foreground">None yet</span>
                )}
              </div>
              <div role="cell" className="pointer-events-none relative z-20 text-right text-sm">
                {row.positionLoading ? (
                  <Skeleton className="ml-auto h-4 w-16" />
                ) : (
                  positionLabel(row.positionQuantity, row.symbol)
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </Enter>
  );
}

function SparkCell({ row }: { row: AssetSnapshot }) {
  if (row.quoteLoading) {
    return <Skeleton className="h-6 w-14" />;
  }
  if (!row.sparkline) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }
  return (
    <Sparkline
      values={row.sparkline}
      sample={!row.sample && row.sparklineSample}
    />
  );
}

function PriceCell({ row }: { row: AssetSnapshot }) {
  if (row.quoteLoading) {
    return <Skeleton className="ml-auto h-4 w-20" />;
  }
  if (!row.quote) {
    return <span className="text-muted-foreground">—</span>;
  }
  return formatUsd(row.quote.priceUsd);
}

export function LedgerDetail({ symbol }: { symbol: string }) {
  const { snapshotFor } = usePrototypeData();
  const snapshot = snapshotFor(symbol);
  const { days, setDays } = useDetailWindow(snapshot.backtest?.days);

  return (
    <Enter className="flex flex-col gap-6">
      <AssetHeader snapshot={snapshot} />
      <Tabs defaultValue="brief">
        <TabsList className="h-auto w-full flex-wrap">
          <TabsTrigger value="brief">Brief</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="paper">Paper trade</TabsTrigger>
          <TabsTrigger value="journal">Journal</TabsTrigger>
          <TabsTrigger value="backtest">Backtest</TabsTrigger>
        </TabsList>
        <TabsContent value="brief" className="pt-2">
          <BriefPanel snapshot={snapshot} />
        </TabsContent>
        <TabsContent value="analysis" className="pt-2">
          <AnalysisPanel snapshot={snapshot} showRun />
        </TabsContent>
        <TabsContent value="paper" className="pt-2">
          <PaperPanel snapshot={snapshot} showRun />
        </TabsContent>
        <TabsContent value="journal" className="pt-2">
          <JournalPanel snapshot={snapshot} />
        </TabsContent>
        <TabsContent value="backtest" className="pt-2">
          <BacktestPanel
            snapshot={snapshot}
            days={days}
            onDays={setDays}
            showRun
          />
        </TabsContent>
      </Tabs>
    </Enter>
  );
}

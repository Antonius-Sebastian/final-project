"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

import { usePrototype } from "@/components/prototype/prototype-context";
import {
  AnalysisPanel,
  actionLabel,
  AssetActions,
  AssetHeader,
  BacktestPanel,
  BoardNote,
  BriefPanel,
  changeClass,
  Enter,
  HeadlineList,
  JournalPanel,
  PaperPanel,
  positionLabel,
  RecommendationSummary,
  SentimentBar,
  SourceBadge,
  Sparkline,
  useDetailWindow,
} from "@/components/prototype/shared";
import { usePrototypeData } from "@/components/prototype/use-prototype-data";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatChange, formatPercent, formatUsd } from "@/lib/format";
import type { AssetSnapshot } from "@/lib/prototype-data";
import { cn } from "@/lib/utils";

export function SplitDashboard() {
  const data = usePrototypeData();
  const { href, focusSymbol, setFocusSymbol } = usePrototype();
  const previewRef = useRef<HTMLDivElement>(null);
  const picked = useRef(false);
  const focus =
    data.rows.find((row) => row.symbol === focusSymbol) ?? data.rows[0] ?? null;

  useEffect(() => {
    if (!picked.current || !previewRef.current) {
      return;
    }
    const narrow = window.matchMedia("(max-width: 1023px)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (narrow) {
      previewRef.current.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
    }
  }, [focus?.symbol]);

  function choose(symbol: string) {
    picked.current = true;
    setFocusSymbol(symbol);
  }

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          Assets
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground">
          Keep the list in view. Preview an asset beside it, then open the full
          page for the debate, the paper trade, and the backtest.
        </p>
        <BoardNote status={data.status} />
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <ul className="flex flex-col gap-2" aria-label="Assets">
          {data.rows.map((row) => {
            const active = focus?.symbol === row.symbol;
            return (
              <li key={row.symbol}>
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2.5",
                    active
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => choose(row.symbol)}
                    aria-pressed={active}
                    className="min-w-0 flex-1 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-medium">{row.symbol}</span>
                      <span className="flex items-center gap-2">
                        {row.sparkline ? (
                          <Sparkline values={row.sparkline} width={52} height={18} />
                        ) : null}
                        <span
                          className={cn(
                            "text-xs font-medium",
                            changeClass(row.quote?.change24hPercent),
                          )}
                        >
                          {row.quote ? formatChange(row.quote.change24hPercent) : "—"}
                        </span>
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{row.name}</span>
                      <span>
                        {row.recommendation
                          ? actionLabel(row.recommendation.action)
                          : "None yet"}
                      </span>
                    </span>
                  </button>
                  <Link
                    href={href(`/prototype/${row.symbol.toLowerCase()}`)}
                    className="shrink-0 text-sm font-medium text-primary no-underline"
                  >
                    Open
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>

        <div ref={previewRef} className="scroll-mt-6">
          {focus ? (
            <Preview snapshot={focus} href={href(`/prototype/${focus.symbol.toLowerCase()}`)} />
          ) : (
            <p className="text-sm text-muted-foreground">No assets to preview.</p>
          )}
        </div>
      </div>
    </Enter>
  );
}

function Preview({ snapshot, href }: { snapshot: AssetSnapshot; href: string }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="font-heading text-2xl font-semibold tracking-tight">
              {snapshot.symbol}
            </CardTitle>
            <CardDescription>{snapshot.name}</CardDescription>
          </div>
          <SourceBadge sample={snapshot.sample} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            {snapshot.quoteLoading ? (
              <Skeleton className="h-10 w-36" />
            ) : snapshot.quote ? (
              <>
                <p className="font-heading text-3xl font-semibold tracking-tight">
                  {formatUsd(snapshot.quote.priceUsd)}
                </p>
                <p
                  className={cn(
                    "text-sm font-medium",
                    changeClass(snapshot.quote.change24hPercent),
                  )}
                >
                  24h {formatChange(snapshot.quote.change24hPercent)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {snapshot.quote.asOfLabel}
                </p>
                {snapshot.sparkline ? (
                  <div className="mt-3">
                    <Sparkline
                      values={snapshot.sparkline}
                      width={120}
                      height={36}
                      sample={!snapshot.sample && snapshot.sparklineSample}
                    />
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No price yet</p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">Paper position</p>
            <p className="font-medium">
              {snapshot.positionLoading
                ? "Loading…"
                : positionLabel(snapshot.positionQuantity, snapshot.symbol)}
            </p>
            {snapshot.sentiment ? (
              <>
                <SentimentBar
                  up={snapshot.sentiment.upPercent}
                  down={snapshot.sentiment.downPercent}
                />
                <p className="text-xs text-muted-foreground">
                  {formatPercent(snapshot.sentiment.upPercent)} up
                </p>
              </>
            ) : null}
          </div>
        </div>

        <RecommendationSummary snapshot={snapshot} />

        <div className="flex flex-col gap-2">
          <h2 className="font-heading text-sm font-medium">Headlines</h2>
          <HeadlineList snapshot={snapshot} limit={2} />
        </div>

        <Button nativeButton={false} render={<Link href={href} />}>
          Open full detail
        </Button>
      </CardContent>
    </Card>
  );
}

export function SplitDetail({ symbol }: { symbol: string }) {
  const { snapshotFor } = usePrototypeData();
  const snapshot = snapshotFor(symbol);
  const { days, setDays } = useDetailWindow(snapshot.backtest?.days);

  return (
    <Enter className="flex flex-col gap-6">
      <AssetHeader snapshot={snapshot} />
      <AssetActions symbol={snapshot.symbol} showDebate showPaper />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <BriefPanel snapshot={snapshot} stacked />
        <AnalysisPanel snapshot={snapshot} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PaperPanel snapshot={snapshot} stacked />
        <BacktestPanel snapshot={snapshot} days={days} onDays={setDays} showRun />
      </div>
      <JournalPanel snapshot={snapshot} />
    </Enter>
  );
}

"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { usePrototype } from "@/components/prototype/prototype-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatChange,
  formatPercent,
  formatSharpe,
  formatUsd,
  turnRoleTone,
} from "@/lib/format";
import {
  boardStatusCopy,
  type AssetSnapshot,
  type BoardStatus,
  type MetricView,
  type RecommendationView,
} from "@/lib/prototype-data";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace-context";

export const WINDOWS = [7, 30, 90] as const;
export type WindowDays = (typeof WINDOWS)[number];

export function isWindow(value: number | undefined): value is WindowDays {
  return WINDOWS.some((window) => window === value);
}

export function Enter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 10, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function SourceBadge({ sample }: { sample: boolean }) {
  return (
    <Badge
      variant="outline"
      className={sample ? "text-muted-foreground" : "text-primary"}
    >
      {sample ? "Sample" : "Live"}
    </Badge>
  );
}

export function BoardNote({ status }: { status: BoardStatus }) {
  return (
    <p className="max-w-3xl text-sm text-muted-foreground">{boardStatusCopy(status)}</p>
  );
}

export function changeClass(value: number | null | undefined): string {
  if (value == null || value === 0) {
    return "text-muted-foreground";
  }
  return value > 0 ? "text-bullish" : "text-bearish";
}

export function formatQuantity(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: value >= 1 ? 4 : 6,
  }).format(value);
}

export function positionLabel(
  quantity: number | null,
  symbol: string,
  empty = "—",
): string {
  if (quantity === null) {
    return "—";
  }
  if (quantity <= 0) {
    return empty;
  }
  return `${formatQuantity(quantity)} ${symbol}`;
}

export function Sparkline({
  values,
  width = 72,
  height = 28,
  sample = false,
}: {
  values: number[];
  width?: number;
  height?: number;
  sample?: boolean;
}) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(Math.abs(max) * 0.01, 0.01);
  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? 0;
  const tone =
    last > first ? "text-bullish" : last < first ? "text-bearish" : "text-muted-foreground";
  const direction = last > first ? "higher" : last < first ? "lower" : "flat";
  const label = `7-day price path, ending ${direction}${sample ? ", sample series" : ""}`;
  const commands = values
    .map((value, index) => {
      const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
      const y = height - 2 - ((value - min) / span) * (height - 4);
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        className={tone}
      >
        <path
          d={commands}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      {sample ? (
        <span className="text-[0.65rem] font-medium text-muted-foreground">Sample</span>
      ) : null}
    </span>
  );
}

export function actionLabel(action: string): string {
  const value = action.toLowerCase();
  if (value === "buy" || value === "sell" || value === "hold") {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
  return action;
}

export function roleLabel(role: string): string {
  const key = role.toLowerCase();
  if (key.includes("bull")) {
    return "Bullish agent";
  }
  if (key.includes("bear")) {
    return "Bearish agent";
  }
  if (key.includes("risk")) {
    return "Risk-management agent";
  }
  if (key.includes("trader")) {
    return "Trader agent";
  }
  return role;
}

export function SentimentBar({ up, down }: { up: number; down: number }) {
  const upWidth = Math.max(0, Math.min(100, up));
  const downWidth = Math.max(0, Math.min(100, down));
  return (
    <div className="flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
      <span className="bg-bullish" style={{ width: `${upWidth}%` }} />
      <span className="bg-bearish" style={{ width: `${downWidth}%` }} />
    </div>
  );
}

export function ActionBadge({ action }: { action: string }) {
  return <Badge variant="secondary">{actionLabel(action)}</Badge>;
}

function QuoteFigure({ snapshot, align }: { snapshot: AssetSnapshot; align: "start" | "end" }) {
  if (snapshot.quoteLoading) {
    return (
      <div className={cn("flex flex-col gap-2", align === "end" && "items-end")}>
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-4 w-20" />
      </div>
    );
  }
  if (snapshot.quoteError) {
    return <p className="text-sm text-destructive">Price unavailable</p>;
  }
  if (!snapshot.quote) {
    return <p className="text-sm text-muted-foreground">No price yet</p>;
  }
  return (
    <div className={cn(align === "end" && "text-right")}>
      <p className="font-heading text-3xl font-semibold tracking-tight">
        {formatUsd(snapshot.quote.priceUsd)}
      </p>
      <p className={cn("text-sm font-medium", changeClass(snapshot.quote.change24hPercent))}>
        24h {formatChange(snapshot.quote.change24hPercent)}
      </p>
    </div>
  );
}

export function AssetHeader({ snapshot }: { snapshot: AssetSnapshot }) {
  const { href } = usePrototype();
  return (
    <header className="flex flex-col gap-4">
      <Link
        href={href("/prototype")}
        className="w-fit text-sm font-medium text-primary no-underline"
      >
        All assets
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              {snapshot.symbol}
            </h1>
            <SourceBadge sample={snapshot.sample} />
          </div>
          <p className="text-base text-muted-foreground">{snapshot.name}</p>
        </div>
        <QuoteFigure snapshot={snapshot} align="end" />
      </div>
      <RecommendationSummary snapshot={snapshot} />
    </header>
  );
}

export function RecommendationSummary({ snapshot }: { snapshot: AssetSnapshot }) {
  if (snapshot.recommendationLoading) {
    return <Skeleton className="h-12 w-full max-w-xl" />;
  }
  if (snapshot.recommendationError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{snapshot.recommendationError}</AlertDescription>
      </Alert>
    );
  }
  if (!snapshot.recommendation) {
    return (
      <p className="text-sm text-muted-foreground">
        No recommendation yet for {snapshot.symbol}.
      </p>
    );
  }
  return (
    <div className="flex max-w-3xl flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <ActionBadge action={snapshot.recommendation.action} />
        <span className="text-xs text-muted-foreground">Latest recommendation</span>
      </div>
      <p className="text-sm leading-relaxed">{snapshot.recommendation.rationale}</p>
    </div>
  );
}

export function AssetActions({
  symbol,
  days = 30,
  showDebate = false,
  showPaper = false,
  showBacktest = false,
}: {
  symbol: string;
  days?: WindowDays;
  showDebate?: boolean;
  showPaper?: boolean;
  showBacktest?: boolean;
}) {
  const {
    assets,
    selected,
    analysis,
    analysisPending,
    analysisError,
    paperPending,
    paperError,
    backtestPending,
    backtestError,
    runDebate,
    runPaperTrade,
    runBacktest,
    selectAsset,
  } = useWorkspace();
  const asset = assets.find(
    (item) => item.symbol.toUpperCase() === symbol.toUpperCase(),
  );
  const isSelected = selected?.symbol.toUpperCase() === symbol.toUpperCase();
  const note = !asset
    ? `${symbol} is sample data on this board. Add it on the watchlist, then select it, to run the agents.`
    : !isSelected
      ? "Select this asset to load its live brief and run the debate."
      : showPaper && !analysis
        ? "Run the debate before recording a paper trade."
        : null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {asset && !isSelected ? (
          <Button type="button" onClick={() => void selectAsset(asset.id)}>
            Select {symbol}
          </Button>
        ) : null}
        {showDebate ? (
          <Button
            type="button"
            disabled={!isSelected || analysisPending}
            onClick={() => void runDebate()}
          >
            {isSelected && analysisPending ? "Running debate…" : "Run debate"}
          </Button>
        ) : null}
        {showPaper ? (
          <Button
            type="button"
            variant="outline"
            disabled={!isSelected || !analysis || paperPending}
            onClick={() => void runPaperTrade()}
          >
            {isSelected && paperPending ? "Recording…" : "Record paper trade"}
          </Button>
        ) : null}
        {showBacktest ? (
          <Button
            type="button"
            variant="outline"
            disabled={!isSelected || backtestPending}
            onClick={() => void runBacktest(days)}
          >
            {isSelected && backtestPending ? "Running…" : `Run ${days}-day backtest`}
          </Button>
        ) : null}
      </div>
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
      {isSelected && showDebate && analysisError ? (
        <Alert variant="destructive">
          <AlertDescription>{analysisError}</AlertDescription>
        </Alert>
      ) : null}
      {isSelected && showPaper && paperError ? (
        <Alert variant="destructive">
          <AlertDescription>{paperError}</AlertDescription>
        </Alert>
      ) : null}
      {isSelected && showBacktest && backtestError ? (
        <Alert variant="destructive">
          <AlertDescription>{backtestError}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

export function BriefPanel({
  snapshot,
  stacked = false,
}: {
  snapshot: AssetSnapshot;
  stacked?: boolean;
}) {
  return (
    <div className={cn("grid gap-4", !stacked && "lg:grid-cols-2")}>
      <Card>
        <CardHeader>
          <CardTitle>Market</CardTitle>
          <CardDescription>
            Spot price for {snapshot.symbol}
            {snapshot.quote ? ` · ${snapshot.quote.asOfLabel}` : ""}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {snapshot.quoteError ? (
            <Alert variant="destructive">
              <AlertDescription>{snapshot.quoteError}</AlertDescription>
            </Alert>
          ) : (
            <QuoteFigure snapshot={snapshot} align="start" />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Sentiment</CardTitle>
          <CardDescription>Community vote split.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {snapshot.sentimentError ? (
            <Alert variant="destructive">
              <AlertDescription>{snapshot.sentimentError}</AlertDescription>
            </Alert>
          ) : snapshot.sentimentLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : snapshot.sentiment ? (
            <>
              <div className="flex gap-2">
                <Badge variant="secondary" className="text-bullish">
                  Up {formatPercent(snapshot.sentiment.upPercent)}
                </Badge>
                <Badge variant="secondary" className="text-bearish">
                  Down {formatPercent(snapshot.sentiment.downPercent)}
                </Badge>
              </div>
              <SentimentBar
                up={snapshot.sentiment.upPercent}
                down={snapshot.sentiment.downPercent}
              />
              {snapshot.sentiment.asOfLabel ? (
                <p className="text-xs text-muted-foreground">
                  As of {snapshot.sentiment.asOfLabel}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No sentiment yet.</p>
          )}
        </CardContent>
      </Card>
      <Card className={cn(!stacked && "lg:col-span-2")}>
        <CardHeader>
          <CardTitle>News</CardTitle>
          <CardDescription>Headlines used as context for the debate.</CardDescription>
        </CardHeader>
        <CardContent>
          <HeadlineList snapshot={snapshot} />
        </CardContent>
      </Card>
    </div>
  );
}

export function HeadlineList({
  snapshot,
  limit,
}: {
  snapshot: AssetSnapshot;
  limit?: number;
}) {
  if (snapshot.headlinesError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{snapshot.headlinesError}</AlertDescription>
      </Alert>
    );
  }
  if (snapshot.headlinesLoading || snapshot.headlines === null) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-5/6" />
      </div>
    );
  }
  const items = limit ? snapshot.headlines.slice(0, limit) : snapshot.headlines;
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No recent headlines for {snapshot.symbol}.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={`${item.title}-${item.when}`} className="flex flex-col gap-1">
          {item.href ? (
            <a
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              {item.title}
            </a>
          ) : (
            <p className="font-medium">{item.title}</p>
          )}
          <span className="text-xs text-muted-foreground">
            {item.source}
            {item.when ? ` · ${item.when}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AnalysisPanel({
  snapshot,
  showRun = false,
}: {
  snapshot: AssetSnapshot;
  showRun?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Debate for {snapshot.symbol}</CardTitle>
        <CardDescription>
          One round: bullish case, bearish case, rebuttals, trader synthesis,
          risk-management review.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {showRun ? <AssetActions symbol={snapshot.symbol} showDebate /> : null}
        {snapshot.recommendationLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : null}
        {!snapshot.recommendation && !snapshot.recommendationLoading ? (
          <p className="text-sm text-muted-foreground">
            No debate yet for {snapshot.symbol}. Run the debate to see the
            recommendation and transcript.
          </p>
        ) : null}
        {snapshot.recommendation ? (
          <RecommendationBody recommendation={snapshot.recommendation} />
        ) : null}
      </CardContent>
    </Card>
  );
}

function RecommendationBody({ recommendation }: { recommendation: RecommendationView }) {
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Constraint
          label="Position"
          value={
            recommendation.positionSizePercent === null
              ? "n/a"
              : `${recommendation.positionSizePercent}%`
          }
        />
        <Constraint
          label="Stop"
          value={
            recommendation.stopLossPercent === null
              ? "n/a"
              : `${recommendation.stopLossPercent}%`
          }
        />
        <Constraint
          label="Take profit"
          value={
            recommendation.takeProfitPercent === null
              ? "n/a"
              : `${recommendation.takeProfitPercent}%`
          }
        />
        <Constraint
          label="Risk / reward"
          value={
            recommendation.riskToReward === null
              ? "n/a"
              : `${recommendation.riskToReward}`
          }
        />
      </div>
      {recommendation.riskNotes ? (
        <p className="text-sm text-muted-foreground">
          Risk notes: {recommendation.riskNotes}
        </p>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        <PointBlock title="Bullish points" tone="bullish" points={recommendation.bullishPoints} />
        <PointBlock title="Bearish points" tone="bearish" points={recommendation.bearishPoints} />
      </div>
      <p className="text-xs text-muted-foreground">{recommendation.disclaimer}</p>
      <div className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-medium">Transcript</h2>
        <ol className="flex flex-col gap-3">
          {recommendation.transcript.map((turn, index) => {
            const tone = turnRoleTone(turn.role);
            return (
              <li
                key={`${turn.role}-${turn.kind}-${index}`}
                className="rounded-xl border border-border bg-muted/30 p-3"
              >
                <div
                  className={cn(
                    "mb-2 flex flex-wrap gap-2 text-xs font-medium",
                    tone === "bullish" && "text-bullish",
                    tone === "bearish" && "text-bearish",
                  )}
                >
                  <span>{roleLabel(turn.role)}</span>
                  <span className="text-muted-foreground">
                    · {turn.kind} · round {turn.round}
                  </span>
                </div>
                <pre className="m-0 whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
                  {turn.content}
                </pre>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

function Constraint({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}

function PointBlock({
  title,
  points,
  tone,
}: {
  title: string;
  points: string[];
  tone: "bullish" | "bearish";
}) {
  return (
    <div
      className={cn(
        "rounded-xl border p-3",
        tone === "bullish"
          ? "border-bullish/30 bg-bullish/5"
          : "border-bearish/30 bg-bearish/5",
      )}
    >
      <h3
        className={cn(
          "mb-2 font-heading text-sm font-medium",
          tone === "bullish" ? "text-bullish" : "text-bearish",
        )}
      >
        {title}
      </h3>
      {points.length ? (
        <ul className="flex list-disc flex-col gap-1 pl-4 text-sm">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">None recorded.</p>
      )}
    </div>
  );
}

export function PaperPanel({
  snapshot,
  showRun = false,
  stacked = false,
}: {
  snapshot: AssetSnapshot;
  showRun?: boolean;
  stacked?: boolean;
}) {
  const notional =
    snapshot.positionQuantity && snapshot.quote
      ? snapshot.positionQuantity * snapshot.quote.priceUsd
      : null;
  return (
    <div className={cn("grid gap-4", !stacked && "lg:grid-cols-[1.1fr_0.9fr]")}>
      <Card>
        <CardHeader>
          <CardTitle>Paper position</CardTitle>
          <CardDescription>
            Simulated quantity for {snapshot.symbol}. No live order.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {showRun ? <AssetActions symbol={snapshot.symbol} showPaper /> : null}
          {snapshot.positionLoading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <>
              <p className="font-heading text-3xl font-semibold tracking-tight">
                {positionLabel(snapshot.positionQuantity, snapshot.symbol, "No position")}
              </p>
              {notional !== null && notional > 0 ? (
                <p className="text-sm text-muted-foreground">
                  About {formatUsd(notional)} at the price above.
                </p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Virtual cash</CardTitle>
          <CardDescription>
            {snapshot.cashSample ? "Sample paper account." : "Paper account balance."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {snapshot.cashUsd === null ? (
            <p className="text-sm text-muted-foreground">Cash not loaded.</p>
          ) : (
            <p className="font-heading text-3xl font-semibold tracking-tight">
              {formatUsd(snapshot.cashUsd)}
            </p>
          )}
        </CardContent>
      </Card>
      <Card className={cn(!stacked && "lg:col-span-2")}>
        <CardHeader>
          <CardTitle>Paper trades for {snapshot.symbol}</CardTitle>
          <CardDescription>Simulated executions tied to a recommendation.</CardDescription>
        </CardHeader>
        <CardContent>
          {snapshot.fills.length === 0 ? (
            <p className="text-sm text-muted-foreground">No paper trades yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {snapshot.fills.map((fill) => (
                <li
                  key={fill.id}
                  className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2"
                >
                  <strong>
                    {fill.symbol} · {actionLabel(fill.action)}
                  </strong>
                  <span className="text-sm">
                    {formatQuantity(fill.quantity)} @ {formatUsd(fill.priceUsd)} (
                    {formatUsd(fill.notionalUsd)}) · {fill.status}
                  </span>
                  <span className="text-xs text-muted-foreground">{fill.when}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function JournalPanel({ snapshot }: { snapshot: AssetSnapshot }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Journal entries</CardTitle>
        <CardDescription>
          Past analyses and recommendations for {snapshot.symbol}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {snapshot.journal.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No journal entries for {snapshot.symbol} yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {snapshot.journal.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-2 rounded-xl border border-border p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <strong>
                    {entry.symbol} · {actionLabel(entry.action)}
                  </strong>
                  <span className="text-xs text-muted-foreground">{entry.when}</span>
                </div>
                <p className="text-sm leading-relaxed">{entry.rationale}</p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function MetricGrid({ metrics }: { metrics: MetricView }) {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div>
        <dt className="text-muted-foreground">Return</dt>
        <dd className="font-medium">{formatChange(metrics.returnPercent)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Win rate</dt>
        <dd className="font-medium">{formatPercent(metrics.winRatePercent)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Maximum drawdown</dt>
        <dd className="font-medium">{formatPercent(metrics.maxDrawdownPercent)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Approximate Sharpe</dt>
        <dd className="font-medium">{formatSharpe(metrics.sharpeRatio)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Trade count</dt>
        <dd className="font-medium">{metrics.tradeCount}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Ending equity</dt>
        <dd className="font-medium">{formatUsd(metrics.endingEquityUsd)}</dd>
      </div>
    </dl>
  );
}

export function BacktestPanel({
  snapshot,
  days,
  onDays,
  showRun = false,
}: {
  snapshot: AssetSnapshot;
  days: WindowDays;
  onDays: (days: WindowDays) => void;
  showRun?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Historical window</CardTitle>
          <CardDescription>
            Compares recorded paper trades with buy-and-hold for {snapshot.symbol}.
            A fresh $10,000 virtual book. The paper account is left unchanged.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {WINDOWS.map((window) => (
              <Button
                key={window}
                type="button"
                variant={days === window ? "default" : "outline"}
                onClick={() => onDays(window)}
              >
                {window} days
              </Button>
            ))}
          </div>
          {showRun ? (
            <AssetActions symbol={snapshot.symbol} days={days} showBacktest />
          ) : null}
          {snapshot.backtestError ? (
            <Alert variant="destructive">
              <AlertDescription>{snapshot.backtestError}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>
      {snapshot.backtestLoading ? (
        <p className="text-sm text-muted-foreground">Loading backtest…</p>
      ) : null}
      {snapshot.backtest ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                {snapshot.symbol} · {snapshot.backtest.days} days
              </CardTitle>
              <CardDescription>
                {snapshot.backtest.periodLabel}.{" "}
                {snapshot.backtest.decisionsInPeriod === 0
                  ? "No paper-trade decisions fell in this period. The strategy stays in virtual cash and is still compared with buy-and-hold."
                  : `${snapshot.backtest.decisionsInPeriod} paper-trade decisions in this period.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                {snapshot.backtest.disclaimer}
              </p>
            </CardContent>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Recorded decisions</CardTitle>
                <CardDescription>
                  Replay of buy and sell paper trades for {snapshot.symbol}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MetricGrid metrics={snapshot.backtest.strategy} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Buy-and-hold</CardTitle>
                <CardDescription>
                  Full virtual cash at the first close, held to the last close.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MetricGrid metrics={snapshot.backtest.buyAndHold} />
              </CardContent>
            </Card>
          </div>
        </>
      ) : !snapshot.backtestLoading && !snapshot.backtestError ? (
        <p className="text-sm text-muted-foreground">
          No backtest yet for {snapshot.symbol}. Choose a window and run one.
        </p>
      ) : null}
    </div>
  );
}

export function useDetailWindow(backtestDays?: number): {
  days: WindowDays;
  setDays: (days: WindowDays) => void;
} {
  const initial = isWindow(backtestDays) ? backtestDays : 30;
  const [days, setDays] = useState<WindowDays>(initial);
  return { days, setDays };
}

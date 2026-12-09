"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatChange,
  formatCount,
  formatPercent,
  formatSharpe,
  formatUsd,
  turnRoleTone,
} from "@/lib/format";
import {
  type AssetSnapshot,
  type BoardStatus,
  type MetricView,
  type RecommendationView,
} from "@/lib/board";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { fill, type MessageKey } from "@/lib/messages";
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
  const { t } = useI18n();
  return (
    <Badge
      variant="outline"
      className={sample ? "text-muted-foreground" : "text-primary"}
    >
      {sample ? t("common.sample") : t("common.live")}
    </Badge>
  );
}

export function BoardNote({ status }: { status: BoardStatus }) {
  const { t } = useI18n();
  const key =
    status === "watchlist"
      ? "dash.noteWatch"
      : status === "unavailable"
        ? "dash.noteDown"
        : status === "empty"
          ? "dash.noteEmpty"
          : "dash.notePending";
  return <p className="max-w-3xl text-sm text-muted-foreground">{t(key)}</p>;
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
  const { t } = useI18n();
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
        <span className="text-[0.65rem] font-medium text-muted-foreground">
          {t("common.sample")}
        </span>
      ) : null}
    </span>
  );
}

type Translate = (key: MessageKey) => string;

export function actionLabel(action: string, t: Translate): string {
  const value = action.toLowerCase();
  if (value === "buy") {
    return t("common.buy");
  }
  if (value === "sell") {
    return t("common.sell");
  }
  if (value === "hold") {
    return t("common.hold");
  }
  return action;
}

export function roleLabel(role: string, t: Translate): string {
  const key = role.toLowerCase();
  if (key.includes("bull")) {
    return t("common.bull");
  }
  if (key.includes("bear")) {
    return t("common.bear");
  }
  if (key.includes("risk")) {
    return t("common.risk");
  }
  if (key.includes("trader")) {
    return t("common.trader");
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
  const { t } = useI18n();
  return <Badge variant="secondary">{actionLabel(action, t)}</Badge>;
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
    return <p className="max-w-xs text-sm text-destructive">{snapshot.quoteError}</p>;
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
  return (
    <header className="flex flex-col gap-4">
      <Link
        href="/"
        className="w-fit text-sm font-medium text-primary no-underline transition-colors duration-150 hover:text-foreground"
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
  select = true,
  showNote = true,
}: {
  symbol: string;
  days?: WindowDays;
  showDebate?: boolean;
  showPaper?: boolean;
  showBacktest?: boolean;
  select?: boolean;
  showNote?: boolean;
}) {
  const { t } = useI18n();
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
    ? fill(t("common.sampleNote"), { symbol })
    : !isSelected
      ? t("common.selectFirst")
      : showPaper && !analysis
        ? t("common.debateFirst")
        : null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {select && asset && !isSelected ? (
          <Button type="button" onClick={() => void selectAsset(asset.id)}>
            {fill(t("common.select"), { symbol })}
          </Button>
        ) : null}
        {showDebate ? (
          <Button
            type="button"
            disabled={!isSelected || analysisPending}
            onClick={() => void runDebate()}
          >
            {isSelected && analysisPending
              ? t("common.runningDebate")
              : t("common.runDebate")}
          </Button>
        ) : null}
        {showPaper ? (
          <Button
            type="button"
            variant="outline"
            disabled={!isSelected || !analysis || paperPending}
            onClick={() => void runPaperTrade()}
          >
            {isSelected && paperPending
              ? t("common.recording")
              : t("common.record")}
          </Button>
        ) : null}
        {showBacktest ? (
          <Button
            type="button"
            variant="outline"
            disabled={!isSelected || backtestPending}
            onClick={() => void runBacktest(days)}
          >
            {isSelected && backtestPending
              ? t("common.running")
              : fill(t("common.backtest"), { days: String(days) })}
          </Button>
        ) : null}
      </div>
      {showNote && note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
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

export function BriefPanel({ snapshot }: { snapshot: AssetSnapshot }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="grid md:grid-cols-2">
        <div className="flex flex-col gap-3 p-4 md:border-r md:border-border">
          <div>
            <h3 className="font-heading text-sm font-semibold">Market</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Spot price for {snapshot.symbol}
              {snapshot.quote ? ` · ${snapshot.quote.asOfLabel}` : ""}.
            </p>
          </div>
          {snapshot.quoteError ? (
            <Alert variant="destructive">
              <AlertDescription>{snapshot.quoteError}</AlertDescription>
            </Alert>
          ) : (
            <QuoteFigure snapshot={snapshot} align="start" />
          )}
        </div>
        <div className="flex flex-col gap-3 border-t border-border p-4 md:border-t-0">
          <div>
            <h3 className="font-heading text-sm font-semibold">Sentiment</h3>
            <p className="mt-1 text-sm text-muted-foreground">Community vote split.</p>
          </div>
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
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <div>
          <h3 className="font-heading text-sm font-semibold">News</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Headlines used as context for the debate.
          </p>
        </div>
        <HeadlineList snapshot={snapshot} />
      </div>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <div>
          <h3 className="font-heading text-sm font-semibold">On-chain</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Daily activity for {snapshot.symbol}. Coin Metrics community data.
          </p>
        </div>
        {snapshot.onchainError ? (
          <Alert variant="destructive">
            <AlertDescription>{snapshot.onchainError}</AlertDescription>
          </Alert>
        ) : snapshot.onchainLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : snapshot.onchain ? (
          <>
            <dl className="grid gap-4 sm:grid-cols-3">
              {snapshot.onchain.metrics.map((metric) => (
                <div key={metric.label} className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">{metric.label}</dt>
                  <dd className="font-heading text-2xl font-semibold tabular-nums tracking-tight">
                    {formatCount(metric.value)}
                  </dd>
                </div>
              ))}
            </dl>
            {snapshot.onchain.asOfLabel ? (
              <p className="text-xs text-muted-foreground">
                As of {snapshot.onchain.asOfLabel}
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No on-chain data yet.</p>
        )}
      </div>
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
              className="font-medium text-foreground no-underline underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline"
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
    <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 md:p-5">
      <p className="max-w-2xl text-sm text-muted-foreground">
        One round: bullish case, bearish case, rebuttals, trader synthesis,
        risk-management review.
      </p>
      {showRun ? <AssetActions symbol={snapshot.symbol} showDebate /> : null}
      {snapshot.recommendationLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : null}
      {!snapshot.recommendation &&
      !snapshot.recommendationLoading &&
      !snapshot.recommendationError ? (
        <p className="text-sm text-muted-foreground">
          No debate yet for {snapshot.symbol}. Run the debate to see the
          recommendation and transcript.
        </p>
      ) : null}
      {snapshot.recommendation ? (
        <RecommendationBody recommendation={snapshot.recommendation} />
      ) : null}
    </div>
  );
}

function RecommendationBody({ recommendation }: { recommendation: RecommendationView }) {
  const { t } = useI18n();
  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ActionBadge action={recommendation.action} />
          <span className="text-xs text-muted-foreground">Latest recommendation</span>
        </div>
        <p className="max-w-3xl text-base leading-relaxed">{recommendation.rationale}</p>
      </div>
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
      <div className="grid overflow-hidden rounded-lg border border-border md:grid-cols-2">
        <div className="bg-bullish/5 p-3 md:border-r md:border-border">
          <PointBlock title="Bullish points" tone="bullish" points={recommendation.bullishPoints} />
        </div>
        <div className="border-t border-border bg-bearish/5 p-3 md:border-t-0">
          <PointBlock title="Bearish points" tone="bearish" points={recommendation.bearishPoints} />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{recommendation.disclaimer}</p>
      <div className="flex flex-col gap-3">
        <h3 className="font-heading text-base font-medium">Transcript</h3>
        <ol className="divide-y divide-border border-t border-border">
          {recommendation.transcript.map((turn, index) => {
            const tone = turnRoleTone(turn.role);
            return (
              <li key={`${turn.role}-${turn.kind}-${index}`} className="py-3">
                <div
                  className={cn(
                    "mb-2 flex flex-wrap gap-2 text-xs font-medium",
                    tone === "bullish" && "text-bullish",
                    tone === "bearish" && "text-bearish",
                  )}
                >
                  <span>{roleLabel(turn.role, t)}</span>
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
    <div>
      <h3
        className={cn(
          "mb-2 font-heading text-sm font-semibold",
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
}: {
  snapshot: AssetSnapshot;
  showRun?: boolean;
}) {
  const { t } = useI18n();
  const notional =
    snapshot.positionQuantity && snapshot.quote
      ? snapshot.positionQuantity * snapshot.quote.priceUsd
      : null;
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      {showRun ? (
        <div className="border-b border-border px-4 py-3">
          <AssetActions
            symbol={snapshot.symbol}
            showPaper
            select={false}
            showNote={false}
          />
        </div>
      ) : null}
      <div className="grid md:grid-cols-2">
        <div className="flex flex-col gap-1 p-4 md:border-r md:border-border">
          <p className="text-sm text-muted-foreground">
            Paper position · simulated, no live order
          </p>
          {snapshot.positionLoading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <>
              <p className="font-heading text-2xl font-semibold tracking-tight">
                {positionLabel(snapshot.positionQuantity, snapshot.symbol, "No position")}
              </p>
              {notional !== null && notional > 0 ? (
                <p className="text-sm text-muted-foreground">
                  About {formatUsd(notional)} at the latest price.
                </p>
              ) : null}
            </>
          )}
        </div>
        <div className="flex flex-col gap-1 border-t border-border p-4 md:border-t-0">
          <p className="text-sm text-muted-foreground">
            {snapshot.cashSample ? "Sample paper account" : "Virtual cash"}
          </p>
          {snapshot.cashUsd === null ? (
            <p className="text-sm text-muted-foreground">Cash not loaded.</p>
          ) : (
            <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums">
              {formatUsd(snapshot.cashUsd)}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <div>
          <h3 className="font-heading text-sm font-semibold">
            Trades for {snapshot.symbol}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Simulated executions tied to a recommendation.
          </p>
        </div>
        {snapshot.fills.length === 0 ? (
          <p className="text-sm text-muted-foreground">No paper trades yet.</p>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {snapshot.fills.map((fill) => (
              <li key={fill.id} className="flex flex-col gap-1 py-3">
                <strong>
                  {fill.symbol} · {actionLabel(fill.action, t)}
                </strong>
                <span className="text-sm tabular-nums">
                  {formatQuantity(fill.quantity)} @ {formatUsd(fill.priceUsd)} (
                  {formatUsd(fill.notionalUsd)}) · {fill.status}
                </span>
                <span className="text-xs text-muted-foreground">{fill.when}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function JournalPanel({ snapshot }: { snapshot: AssetSnapshot }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-2xl text-sm text-muted-foreground">
        Past analyses and recommendations for {snapshot.symbol}.
      </p>
      {snapshot.journal.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No journal entries for {snapshot.symbol} yet.
        </p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/50">
          {snapshot.journal.map((entry) => (
            <li key={entry.id} className="flex flex-col gap-2 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <strong>
                  {entry.symbol} · {actionLabel(entry.action, t)}
                </strong>
                <span className="text-xs text-muted-foreground">{entry.when}</span>
              </div>
              <p className="text-sm leading-relaxed">{entry.rationale}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MetricGrid({ metrics }: { metrics: MetricView }) {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div>
        <dt className="text-muted-foreground">Return</dt>
        <dd className="font-medium tabular-nums">{formatChange(metrics.returnPercent)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Win rate</dt>
        <dd className="font-medium tabular-nums">{formatPercent(metrics.winRatePercent)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Maximum drawdown</dt>
        <dd className="font-medium tabular-nums">{formatPercent(metrics.maxDrawdownPercent)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Approximate Sharpe</dt>
        <dd className="font-medium tabular-nums">{formatSharpe(metrics.sharpeRatio)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Trade count</dt>
        <dd className="font-medium tabular-nums">{metrics.tradeCount}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Ending equity</dt>
        <dd className="font-medium tabular-nums">{formatUsd(metrics.endingEquityUsd)}</dd>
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
      <div className="flex flex-col gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Compares recorded paper trades with buy-and-hold for {snapshot.symbol}. A
          fresh $10,000 virtual book. The paper account is left unchanged.
        </p>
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
          <AssetActions
            symbol={snapshot.symbol}
            days={days}
            showBacktest
            select={false}
            showNote={false}
          />
        ) : null}
        {snapshot.backtestError ? (
          <Alert variant="destructive">
            <AlertDescription>{snapshot.backtestError}</AlertDescription>
          </Alert>
        ) : null}
      </div>
      {snapshot.backtestLoading ? (
        <p className="text-sm text-muted-foreground">Loading backtest…</p>
      ) : null}
      {snapshot.backtest ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-col gap-2 p-4">
            <h3 className="font-heading text-lg font-semibold tracking-tight">
              {snapshot.symbol} · {snapshot.backtest.days} days
            </h3>
            <p className="text-sm text-muted-foreground">
              {snapshot.backtest.periodLabel}.{" "}
              {snapshot.backtest.decisionsInPeriod === 0
                ? "No paper-trade decisions fell in this period. The strategy stays in virtual cash and is still compared with buy-and-hold."
                : `${snapshot.backtest.decisionsInPeriod} paper-trade decisions in this period.`}
            </p>
            <p className="text-xs text-muted-foreground">{snapshot.backtest.disclaimer}</p>
          </div>
          <div className="grid border-t border-border md:grid-cols-2">
            <div className="flex flex-col gap-3 p-4 md:border-r md:border-border">
              <div>
                <h3 className="font-heading text-sm font-semibold">Recorded decisions</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Replay of buy and sell paper trades for {snapshot.symbol}.
                </p>
              </div>
              <MetricGrid metrics={snapshot.backtest.strategy} />
            </div>
            <div className="flex flex-col gap-3 border-t border-border p-4 md:border-t-0">
              <div>
                <h3 className="font-heading text-sm font-semibold">Buy-and-hold</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Full virtual cash at the first close, held to the last close.
                </p>
              </div>
              <MetricGrid metrics={snapshot.backtest.buyAndHold} />
            </div>
          </div>
        </div>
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

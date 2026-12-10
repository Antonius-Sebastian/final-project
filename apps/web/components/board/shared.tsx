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
  formatQuantity,
  formatSharpe,
  formatUsd,
  numberLocale,
  turnRoleTone,
} from "@/lib/format";
import {
  type AssetSnapshot,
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

export function changeClass(value: number | null | undefined): string {
  if (value == null || value === 0) {
    return "text-muted-foreground";
  }
  return value > 0 ? "text-bullish" : "text-bearish";
}

export function positionLabel(
  quantity: number | null,
  symbol: string,
  empty = "—",
  locale = "en-US",
): string {
  if (quantity === null) {
    return "—";
  }
  if (quantity <= 0) {
    return empty;
  }
  return `${formatQuantity(quantity, locale)} ${symbol}`;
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

function kindLabel(kind: string, t: Translate): string {
  const key = kind.toLowerCase();
  if (key === "opening") {
    return t("asset.kindOpening");
  }
  if (key === "rebuttal") {
    return t("asset.kindRebuttal");
  }
  if (key === "synthesis") {
    return t("asset.kindSynthesis");
  }
  if (key === "review") {
    return t("asset.kindReview");
  }
  return kind;
}

function metricLabel(label: string, t: Translate): string {
  if (label === "Active addresses") {
    return t("asset.metricAddresses");
  }
  if (label === "Transactions") {
    return t("asset.metricTransactions");
  }
  if (label === "Transfers") {
    return t("asset.metricTransfers");
  }
  return label;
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
  const { t, language } = useI18n();
  const locale = numberLocale(language);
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
    return <p className="text-sm text-muted-foreground">{t("asset.noPrice")}</p>;
  }
  return (
    <div className={cn(align === "end" && "text-right")}>
      <p className="font-heading text-3xl font-semibold tracking-tight tabular-nums">
        {formatUsd(snapshot.quote.priceUsd, locale)}
      </p>
      <p className={cn("text-sm font-medium tabular-nums", changeClass(snapshot.quote.change24hPercent))}>
        {t("dash.day")} {na(formatChange(snapshot.quote.change24hPercent, locale), t)}
      </p>
    </div>
  );
}

function na(value: string, t: Translate): string {
  return value === "n/a" ? t("common.na") : value;
}

export function AssetHeader({ snapshot }: { snapshot: AssetSnapshot }) {
  const { t } = useI18n();
  return (
    <header className="flex flex-col gap-4">
      <Link
        href="/"
        className="w-fit text-sm font-medium text-primary-ink no-underline transition-colors duration-150 hover:text-foreground"
      >
        {t("asset.all")}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
            {snapshot.symbol}
          </h1>
          <p className="text-base text-muted-foreground">{snapshot.name}</p>
        </div>
        <QuoteFigure snapshot={snapshot} align="end" />
      </div>
    </header>
  );
}

export function RecommendationSummary({ snapshot }: { snapshot: AssetSnapshot }) {
  const { t } = useI18n();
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
        {fill(t("asset.noRecommendation"), { symbol: snapshot.symbol })}
      </p>
    );
  }
  return (
    <div className="flex max-w-3xl flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <ActionBadge action={snapshot.recommendation.action} />
        <span className="text-xs text-muted-foreground">{t("asset.latest")}</span>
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
  const { t, language } = useI18n();
  const locale = numberLocale(language);
  const [confirmSymbol, setConfirmSymbol] = useState<string | null>(null);
  const {
    assets,
    selected,
    analysis,
    analysisPending,
    analysisError,
    debateProgress,
    paperPending,
    paperError,
    backtestPending,
    backtestError,
    latestPaperTrade,
    runDebate,
    runPaperTrade,
    runBacktest,
    selectAsset,
  } = useWorkspace();
  const asset = assets.find(
    (item) => item.symbol.toUpperCase() === symbol.toUpperCase(),
  );
  const isSelected = selected?.symbol.toUpperCase() === symbol.toUpperCase();
  const attempt =
    debateProgress &&
    debateProgress.symbol.toUpperCase() === symbol.toUpperCase() &&
    debateProgress.status === "failed"
      ? debateProgress
      : null;
  const note = !isSelected
    ? t("common.selectFirst")
    : showPaper && !analysis
      ? t("common.debateFirst")
      : null;
  const recommendation = isSelected ? analysis?.recommendation : undefined;
  const actionName = recommendation ? actionLabel(recommendation.action, t) : "";
  const sizeLabel =
    recommendation?.position_size_percent != null
      ? formatPercent(recommendation.position_size_percent, locale)
      : null;
  const confirming =
    confirmSymbol?.toUpperCase() === symbol.toUpperCase() && Boolean(recommendation);
  const recordedHere =
    latestPaperTrade &&
    latestPaperTrade.symbol.toUpperCase() === symbol.toUpperCase()
      ? latestPaperTrade
      : null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {select && asset && !isSelected ? (
          <Button type="button" onClick={() => void selectAsset(asset.id)}>
            {fill(t("common.select"), { symbol })}
          </Button>
        ) : null}
        {showDebate && attempt ? (
          <>
            <Button
              type="button"
              disabled={!isSelected || analysisPending}
              onClick={() => void runDebate(false)}
            >
              {isSelected && analysisPending
                ? t("common.runningDebate")
                : t("common.continueDebate")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!isSelected || analysisPending}
              onClick={() => void runDebate(true)}
            >
              {t("common.startOver")}
            </Button>
          </>
        ) : null}
        {showDebate && !attempt ? (
          <Button
            type="button"
            disabled={!isSelected || analysisPending}
            onClick={() => void runDebate(false)}
          >
            {isSelected && analysisPending
              ? t("common.runningDebate")
              : t("common.runDebate")}
          </Button>
        ) : null}
        {showPaper && !confirming ? (
          <Button
            type="button"
            variant="outline"
            disabled={!isSelected || !analysis || paperPending}
            onClick={() => setConfirmSymbol(symbol)}
          >
            {t("common.record")}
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
      {showPaper && confirming && recommendation ? (
        <div className="flex max-w-xl flex-col gap-2">
          <p className="text-sm text-foreground">
            {fill(
              t(sizeLabel ? "common.recordConfirm" : "common.recordConfirmOpen"),
              { action: actionName, size: sizeLabel ?? "", symbol },
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={paperPending}
              onClick={() => {
                void runPaperTrade().finally(() => setConfirmSymbol(null));
              }}
            >
              {paperPending
                ? t("common.recording")
                : fill(t("common.recordDo"), { action: actionName })}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={paperPending}
              onClick={() => setConfirmSymbol(null)}
            >
              {t("common.recordCancel")}
            </Button>
          </div>
        </div>
      ) : null}
      {(showNote || showPaper) && note ? (
        <p className="text-xs text-muted-foreground">{note}</p>
      ) : null}
      {isSelected && showPaper && recordedHere && !paperPending && !confirming ? (
        <p role="status" className="max-w-xl text-sm text-foreground">
          {fill(t("common.recorded"), {
            action: actionLabel(recordedHere.action, t),
            quantity: formatQuantity(recordedHere.quantity, locale),
            symbol: recordedHere.symbol,
            price: formatUsd(recordedHere.entry_price_usd, locale),
            cash: formatUsd(recordedHere.cash_usd_after, locale),
          })}
        </p>
      ) : null}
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
  const { t, language } = useI18n();
  const locale = numberLocale(language);
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="grid md:grid-cols-2">
        <div className="flex flex-col gap-3 p-4 md:border-r md:border-border">
          <div>
            <h3 className="font-heading text-sm font-semibold">{t("asset.market")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {fill(t("asset.spot"), { symbol: snapshot.symbol })}
              {snapshot.quote?.asOfLabel
                ? ` · ${fill(t("asset.asOf"), { when: snapshot.quote.asOfLabel })}`
                : ""}
              .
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
            <h3 className="font-heading text-sm font-semibold">{t("asset.sentiment")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("asset.sentimentLead")}</p>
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
                  {t("asset.up")} {na(formatPercent(snapshot.sentiment.upPercent, locale), t)}
                </Badge>
                <Badge variant="secondary" className="text-bearish">
                  {t("asset.down")} {na(formatPercent(snapshot.sentiment.downPercent, locale), t)}
                </Badge>
              </div>
              <SentimentBar
                up={snapshot.sentiment.upPercent}
                down={snapshot.sentiment.downPercent}
              />
              {snapshot.sentiment.asOfLabel ? (
                <p className="text-xs text-muted-foreground">
                  {fill(t("asset.asOf"), { when: snapshot.sentiment.asOfLabel })}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t("asset.noSentiment")}</p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <div>
          <h3 className="font-heading text-sm font-semibold">{t("asset.technical")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("asset.technicalLead")}</p>
        </div>
        {snapshot.technicalError ? (
          <Alert variant="destructive">
            <AlertDescription>{snapshot.technicalError}</AlertDescription>
          </Alert>
        ) : snapshot.technicalLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TechStat
              label={t("asset.return7")}
              value={snapshot.technical?.return7 ?? null}
              locale={locale}
              empty={t("common.na")}
            />
            <TechStat
              label={t("asset.return30")}
              value={snapshot.technical?.return30 ?? null}
              locale={locale}
              empty={t("common.na")}
            />
            <TechStat
              label={t("asset.sma7")}
              value={snapshot.technical?.distance7 ?? null}
              locale={locale}
              empty={t("common.na")}
            />
            <TechStat
              label={t("asset.sma30")}
              value={snapshot.technical?.distance30 ?? null}
              locale={locale}
              empty={t("common.na")}
            />
          </dl>
        )}
      </div>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <div>
          <h3 className="font-heading text-sm font-semibold">{t("asset.news")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("asset.newsLead")}</p>
        </div>
        <HeadlineList snapshot={snapshot} />
      </div>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <div>
          <h3 className="font-heading text-sm font-semibold">{t("asset.onchain")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {fill(t("asset.onchainLead"), { symbol: snapshot.symbol })}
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
                  <dt className="text-xs text-muted-foreground">{metricLabel(metric.label, t)}</dt>
                  <dd className="font-heading text-2xl font-semibold tabular-nums tracking-tight">
                    {formatCount(metric.value, locale)}
                  </dd>
                </div>
              ))}
            </dl>
            {snapshot.onchain.asOfLabel ? (
              <p className="text-xs text-muted-foreground">
                {fill(t("asset.asOf"), { when: snapshot.onchain.asOfLabel })}
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("asset.noOnchain")}</p>
        )}
      </div>
    </div>
  );
}

function TechStat({
  label,
  value,
  locale,
  empty,
}: {
  label: string;
  value: number | null;
  locale: string;
  empty: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-xl font-semibold tabular-nums tracking-tight">
        {value === null ? empty : formatPercent(value, locale)}
      </dd>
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
  const { t } = useI18n();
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
        {fill(t("asset.noHeadlines"), { symbol: snapshot.symbol })}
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
              className="font-medium text-foreground no-underline underline-offset-4 transition-colors duration-150 hover:text-primary-ink hover:underline"
            >
              {item.title}
            </a>
          ) : (
            <p className="font-medium">{item.title}</p>
          )}
          <span className="text-xs text-muted-foreground">
            {item.source === "Source unknown" ? t("asset.sourceUnknown") : item.source}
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
  const { t } = useI18n();
  const { debateProgress } = useWorkspace();
  const attempt =
    debateProgress &&
    debateProgress.symbol.toUpperCase() === snapshot.symbol.toUpperCase() &&
    debateProgress.status !== "complete"
      ? debateProgress
      : null;
  return (
    <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 md:p-5">
      <p className="max-w-2xl text-sm text-muted-foreground">{t("asset.debateLead")}</p>
      {showRun ? <AssetActions symbol={snapshot.symbol} showDebate /> : null}
      {attempt?.error ? (
        <Alert variant="destructive">
          <AlertDescription>{attempt.error}</AlertDescription>
        </Alert>
      ) : null}
      {attempt && attempt.transcript.length > 0 ? (
        <ol className="divide-y divide-border border-t border-border">
          {attempt.transcript.map((turn, index) => (
            <li key={`${turn.role}-${turn.kind}-${index}`} className="py-3">
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                {roleLabel(turn.role, t)} · {kindLabel(turn.kind, t)}
              </p>
              <pre className="m-0 whitespace-pre-wrap font-sans text-sm leading-relaxed">
                {turn.content}
              </pre>
            </li>
          ))}
        </ol>
      ) : null}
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
          {fill(t("asset.noDebate"), { symbol: snapshot.symbol })}
        </p>
      ) : null}
      {snapshot.recommendation ? (
        <RecommendationBody recommendation={snapshot.recommendation} />
      ) : null}
    </div>
  );
}

function DebateContextBlock({
  context,
}: {
  context: RecommendationView["context"];
}) {
  const { t, language } = useI18n();
  const locale = numberLocale(language);
  if (!context) {
    return (
      <div className="flex flex-col gap-1">
        <h3 className="font-heading text-base font-medium">{t("asset.dataUsed")}</h3>
        <p className="text-sm text-muted-foreground">{t("asset.dataMissing")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <h3 className="font-heading text-base font-medium">{t("asset.dataUsed")}</h3>
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        <p>
          {context.price_usd === null
            ? context.market_error || t("common.na")
            : formatUsd(context.price_usd, locale)}
          {context.change_24h_percent === null
            ? ""
            : ` · ${formatChange(context.change_24h_percent, locale)}`}
        </p>
        {context.votes_up_percent !== null ? (
          <p>
            {t("asset.up")} {formatPercent(context.votes_up_percent, locale)}
            {" · "}
            {t("asset.down")} {formatPercent(context.votes_down_percent ?? 0, locale)}
          </p>
        ) : context.sentiment_error ? (
          <p>{context.sentiment_error}</p>
        ) : null}
        {context.headlines.map((item) => {
          const when = item.published_at
            ? new Date(item.published_at).toLocaleString(locale)
            : "";
          return (
            <p key={`${item.title}-${item.published_at ?? ""}`}>
              {item.title}
              {item.source ? ` (${item.source})` : ""}
              {when && !Number.isNaN(new Date(item.published_at ?? "").getTime())
                ? ` · ${when}`
                : ""}
            </p>
          );
        })}
        {context.news_error ? <p>{context.news_error}</p> : null}
        {context.onchain.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {context.onchain_error ? <p>{context.onchain_error}</p> : null}
        {context.technical?.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {context.technical_error && !context.technical?.length ? (
          <p>{context.technical_error}</p>
        ) : null}
      </div>
    </div>
  );
}

function RecommendationBody({ recommendation }: { recommendation: RecommendationView }) {
  const { t, language } = useI18n();
  const locale = numberLocale(language);
  const percent = (value: number | null) =>
    value === null ? t("common.na") : na(formatPercent(value, locale), t);
  return (
    <>
      {recommendation.traderAction ? (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">
            {fill(t("asset.traderProposed"), {
              action: actionLabel(recommendation.traderAction, t),
            })}
          </p>
          {recommendation.traderRationale ? (
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {recommendation.traderRationale}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <ActionBadge action={recommendation.action} />
          <span className="text-xs text-muted-foreground">{t("asset.riskReview")}</span>
        </div>
        <p className="max-w-3xl text-base leading-relaxed">{recommendation.rationale}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Constraint label={t("asset.position")} value={percent(recommendation.positionSizePercent)} />
        <Constraint label={t("asset.stop")} value={percent(recommendation.stopLossPercent)} />
        <Constraint label={t("asset.takeProfit")} value={percent(recommendation.takeProfitPercent)} />
        <Constraint
          label={t("asset.riskReward")}
          value={
            recommendation.riskToReward === null
              ? t("common.na")
              : new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
                  recommendation.riskToReward,
                )
          }
        />
      </div>
      <p className="text-xs text-muted-foreground">{t("asset.stopRecorded")}</p>
      {recommendation.riskNotes ? (
        <p className="text-sm text-muted-foreground">
          {t("asset.riskNotes")} {recommendation.riskNotes}
        </p>
      ) : null}
      <div className="grid overflow-hidden rounded-lg border border-border md:grid-cols-2">
        <div className="bg-bullish/5 p-3 md:border-r md:border-border">
          <PointBlock title={t("asset.bullPoints")} tone="bullish" points={recommendation.bullishPoints} empty={t("asset.noneRecorded")} />
        </div>
        <div className="border-t border-border bg-bearish/5 p-3 md:border-t-0">
          <PointBlock title={t("asset.bearPoints")} tone="bearish" points={recommendation.bearishPoints} empty={t("asset.noneRecorded")} />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{recommendation.disclaimer}</p>
      <DebateContextBlock context={recommendation.context} />
      <div className="flex flex-col gap-3">
        <h3 className="font-heading text-base font-medium">{t("asset.transcript")}</h3>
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
                    · {kindLabel(turn.kind, t)} · {fill(t("asset.round"), { round: String(turn.round) })}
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
  empty,
}: {
  title: string;
  points: string[];
  tone: "bullish" | "bearish";
  empty: string;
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
        <p className="text-sm text-muted-foreground">{empty}</p>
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
  const { t, language } = useI18n();
  const locale = numberLocale(language);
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
          <p className="text-sm text-muted-foreground">{t("asset.paperPosition")}</p>
          {snapshot.positionLoading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <>
              <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums">
                {positionLabel(
                  snapshot.positionQuantity,
                  snapshot.symbol,
                  t("asset.noPosition"),
                  locale,
                )}
              </p>
              {notional !== null && notional > 0 ? (
                <p className="text-sm text-muted-foreground">
                  {fill(t("asset.notional"), { amount: formatUsd(notional, locale) })}
                </p>
              ) : null}
            </>
          )}
        </div>
        <div className="flex flex-col gap-1 border-t border-border p-4 md:border-t-0">
          <p className="text-sm text-muted-foreground">{t("asset.virtualCash")}</p>
          {snapshot.cashUsd === null ? (
            <p className="text-sm text-muted-foreground">{t("asset.cashLoading")}</p>
          ) : (
            <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums">
              {formatUsd(snapshot.cashUsd, locale)}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <div>
          <h3 className="font-heading text-sm font-semibold">
            {fill(t("asset.tradesFor"), { symbol: snapshot.symbol })}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("asset.tradesLead")}</p>
        </div>
        {snapshot.fills.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("asset.noTrades")}</p>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {snapshot.fills.map((fillRow) => (
              <li key={fillRow.id} className="flex flex-col gap-1 py-3">
                <strong>
                  {fillRow.symbol} · {actionLabel(fillRow.action, t)}
                </strong>
                <span className="text-sm tabular-nums">
                  {formatQuantity(fillRow.quantity, locale)} @ {formatUsd(fillRow.priceUsd, locale)} (
                  {formatUsd(fillRow.notionalUsd, locale)}) · {fillRow.status}
                </span>
                <span className="text-xs text-muted-foreground">{fillRow.when}</span>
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
        {fill(t("asset.journalLead"), { symbol: snapshot.symbol })}
      </p>
      {snapshot.journal.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {fill(t("asset.noJournal"), { symbol: snapshot.symbol })}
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
              {snapshot.fills.some((fillRow) => fillRow.analysisId === entry.id) ? (
                <p className="text-xs text-muted-foreground">{t("asset.linkedTrade")}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MetricGrid({ metrics }: { metrics: MetricView }) {
  const { t, language } = useI18n();
  const locale = numberLocale(language);
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div>
        <dt className="text-muted-foreground">{t("asset.return")}</dt>
        <dd className="font-medium tabular-nums">{na(formatChange(metrics.returnPercent, locale), t)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">{t("asset.winRate")}</dt>
        <dd className="font-medium tabular-nums">{na(formatPercent(metrics.winRatePercent, locale), t)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">{t("asset.drawdown")}</dt>
        <dd className="font-medium tabular-nums">{na(formatPercent(metrics.maxDrawdownPercent, locale), t)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">{t("asset.sharpe")}</dt>
        <dd className="font-medium tabular-nums">{na(formatSharpe(metrics.sharpeRatio, locale), t)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">{t("asset.tradeCount")}</dt>
        <dd className="font-medium tabular-nums">{formatCount(metrics.tradeCount, locale)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">{t("asset.endingEquity")}</dt>
        <dd className="font-medium tabular-nums">{formatUsd(metrics.endingEquityUsd, locale)}</dd>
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
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          {fill(t("asset.backtestLead"), { symbol: snapshot.symbol })}
        </p>
        <div className="flex flex-wrap gap-2">
          {WINDOWS.map((window) => (
            <Button
              key={window}
              type="button"
              variant={days === window ? "default" : "outline"}
              onClick={() => onDays(window)}
            >
              {fill(t("asset.days"), { days: String(window) })}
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
        <p className="text-sm text-muted-foreground">{t("asset.backtestLoading")}</p>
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
                ? t("asset.noDecisions")
                : fill(t("asset.decisions"), {
                    count: String(snapshot.backtest.decisionsInPeriod),
                  })}
            </p>
            <p className="text-xs text-muted-foreground">{snapshot.backtest.disclaimer}</p>
          </div>
          <div className="grid border-t border-border md:grid-cols-2">
            <div className="flex flex-col gap-3 p-4 md:border-r md:border-border">
              <div>
                <h3 className="font-heading text-sm font-semibold">{t("asset.recorded")}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {fill(t("asset.recordedLead"), { symbol: snapshot.symbol })}
                </p>
              </div>
              <MetricGrid metrics={snapshot.backtest.strategy} />
            </div>
            <div className="flex flex-col gap-3 border-t border-border p-4 md:border-t-0">
              <div>
                <h3 className="font-heading text-sm font-semibold">{t("asset.hold")}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t("asset.holdLead")}</p>
              </div>
              <MetricGrid metrics={snapshot.backtest.buyAndHold} />
            </div>
          </div>
        </div>
      ) : !snapshot.backtestLoading && !snapshot.backtestError ? (
        <p className="text-sm text-muted-foreground">
          {fill(t("asset.noBacktest"), { symbol: snapshot.symbol })}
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

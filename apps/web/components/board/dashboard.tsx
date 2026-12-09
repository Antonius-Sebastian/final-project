"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { useBoard } from "@/components/board/use-board";
import { useI18n } from "@/lib/i18n";
import {
  actionLabel,
  BoardNote,
  changeClass,
  Enter,
  HeadlineList,
  positionLabel,
  RecommendationSummary,
  SentimentBar,
  SourceBadge,
  Sparkline,
} from "@/components/board/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { formatChange, formatPercent, formatUsd } from "@/lib/format";
import type { AssetSnapshot } from "@/lib/board";
import { useWorkspace } from "@/lib/workspace-context";
import { cn } from "@/lib/utils";

export function Dashboard() {
  const data = useBoard();
  const { t } = useI18n();
  const { assets, symbol, setSymbol, error, addAsset, selectAsset, removeAsset } =
    useWorkspace();
  const [focusSymbol, setFocusSymbol] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const previewRef = useRef<HTMLDivElement>(null);
  const picked = useRef(false);
  const selectAttempt = useRef<number | null>(null);
  const focus =
    data.rows.find((row) => row.symbol === (focusSymbol ?? data.selectedSymbol)) ??
    data.rows[0] ??
    null;

  useEffect(() => {
    if (data.status !== "watchlist") {
      return;
    }
    if (assets.some((asset) => asset.selected)) {
      return;
    }
    const first = assets[0];
    if (!first || selectAttempt.current === first.id) {
      return;
    }
    selectAttempt.current = first.id;
    void selectAsset(first.id);
  }, [assets, data.status, selectAsset]);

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

  function choose(next: string) {
    picked.current = true;
    setFocusSymbol(next);
    const asset = assets.find((item) => item.symbol.toUpperCase() === next);
    if (asset && !asset.selected) {
      void selectAsset(asset.id);
    }
  }

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          {t("dash.title")}
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground">{t("dash.description")}</p>
        <BoardNote status={data.status} />
      </header>

      <form className="flex flex-wrap items-end gap-3" onSubmit={addAsset}>
        <div className="flex w-32 flex-col gap-2">
          <Label htmlFor="symbol">{t("dash.symbol")}</Label>
          <Input
            id="symbol"
            name="symbol"
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
            autoComplete="off"
            placeholder="BTC"
            spellCheck={false}
          />
        </div>
        <Button type="submit">{t("dash.add")}</Button>
      </form>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {data.status === "pending" ? (
        <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <ul className="flex flex-col gap-2" aria-label={t("dash.assets")}>
            {data.rows.map((row) => {
              const active = focus?.symbol === row.symbol;
              const asset = assets.find(
                (item) => item.symbol.toUpperCase() === row.symbol,
              );
              return (
                <li key={row.symbol}>
                  <motion.div
                    whileHover={
                      reduceMotion
                        ? undefined
                        : {
                            backgroundColor: active
                              ? "color-mix(in oklab, var(--primary) 22%, var(--card))"
                              : "var(--accent)",
                          }
                    }
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    className={cn(
                      "flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2.5 transition-colors duration-150",
                      active
                        ? "border-primary bg-primary/10 hover:bg-primary/20"
                        : "border-border bg-card hover:border-primary/45 hover:bg-accent",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => choose(row.symbol)}
                      aria-pressed={active}
                      className="min-w-40 flex-1 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium">{row.symbol}</span>
                        <span className="flex items-center gap-2">
                          {row.sparkline ? (
                            <Sparkline
                              values={row.sparkline}
                              width={52}
                              height={18}
                              sample={!row.sample && row.sparklineSample}
                            />
                          ) : null}
                          <span
                            className={cn(
                              "text-xs font-medium",
                              changeClass(row.quote?.change24hPercent),
                            )}
                          >
                            {row.quote
                              ? formatChange(row.quote.change24hPercent)
                              : "—"}
                          </span>
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="truncate">{row.name}</span>
                        <span>
                          {row.recommendation
                            ? actionLabel(row.recommendation.action, t)
                            : t("dash.none")}
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      {asset ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => void removeAsset(asset.id)}
                        >
                          {t("dash.remove")}
                        </Button>
                      ) : null}
                    </div>
                  </motion.div>
                </li>
              );
            })}
          </ul>

          <div ref={previewRef} className="scroll-mt-6">
            {focus ? (
              <Preview snapshot={focus} />
            ) : (
              <p className="text-sm text-muted-foreground">{t("dash.empty")}</p>
            )}
          </div>
        </div>
      )}
    </Enter>
  );
}

function Preview({ snapshot }: { snapshot: AssetSnapshot }) {
  const { t } = useI18n();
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
                  {t("dash.day")} {formatChange(snapshot.quote.change24hPercent)}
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
              <p
                className={cn(
                  "text-sm",
                  snapshot.quoteError ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {snapshot.quoteError ?? t("dash.noPrice")}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">{t("dash.position")}</p>
            <p className="font-medium">
              {snapshot.positionLoading
                ? t("dash.loading")
                : positionLabel(snapshot.positionQuantity, snapshot.symbol)}
            </p>
            {snapshot.sentiment ? (
              <>
                <SentimentBar
                  up={snapshot.sentiment.upPercent}
                  down={snapshot.sentiment.downPercent}
                />
                <p className="text-xs text-muted-foreground">
                  {formatPercent(snapshot.sentiment.upPercent)} {t("dash.up")}
                </p>
              </>
            ) : (
              <p
                className={cn(
                  "text-xs",
                  snapshot.sentimentError
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
              >
                {snapshot.sentimentLoading
                  ? t("dash.loadingSentiment")
                  : (snapshot.sentimentError ?? t("dash.noSentiment"))}
              </p>
            )}
          </div>
        </div>

        <RecommendationSummary snapshot={snapshot} />

        <div className="flex flex-col gap-2">
          <h2 className="font-heading text-sm font-medium">{t("dash.headlines")}</h2>
          <HeadlineList snapshot={snapshot} limit={2} />
        </div>

        <Button
          nativeButton={false}
          className="self-start"
          render={<Link href={`/assets/${snapshot.symbol.toLowerCase()}`} />}
        >
          {t("dash.open")}
        </Button>
      </CardContent>
    </Card>
  );
}

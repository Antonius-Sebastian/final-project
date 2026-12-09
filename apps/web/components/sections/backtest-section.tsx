"use client";

import Link from "next/link";
import { useState } from "react";

import { PageFrame } from "@/components/page-frame";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatChange, formatPercent, formatSharpe, formatUsd } from "@/lib/format";
import type { BacktestMetrics } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace-context";

const WINDOWS = [7, 30, 90] as const;

function isWindow(value: number | undefined): value is (typeof WINDOWS)[number] {
  return WINDOWS.some((window) => window === value);
}

function MetricList({ metrics }: { metrics: BacktestMetrics }) {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div>
        <dt className="text-muted-foreground">Return</dt>
        <dd className="font-medium">{formatChange(metrics.return_percent)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Win rate</dt>
        <dd className="font-medium">{formatPercent(metrics.win_rate_percent)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Maximum drawdown</dt>
        <dd className="font-medium">
          {formatPercent(metrics.max_drawdown_percent)}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Approximate Sharpe</dt>
        <dd className="font-medium">{formatSharpe(metrics.sharpe_ratio)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Trade count</dt>
        <dd className="font-medium">{metrics.trade_count}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Ending equity</dt>
        <dd className="font-medium">{formatUsd(metrics.ending_equity_usd)}</dd>
      </div>
    </dl>
  );
}

export function BacktestSection() {
  const {
    selected,
    backtest,
    backtestError,
    backtestPending,
    backtestLoading,
    runBacktest,
  } = useWorkspace();
  const [picked, setPicked] = useState<(typeof WINDOWS)[number] | null>(null);
  const days =
    picked ?? (backtest && isWindow(backtest.days) ? backtest.days : 30);

  return (
    <PageFrame
      title="Backtest"
      description="Replay recorded paper trades against daily closes, compared with buy-and-hold for the same asset and period."
      action={
        <Button render={<Link href="/journal" />} variant="outline">
          Back to journal
        </Button>
      }
    >
      {!selected ? (
        <Alert>
          <AlertDescription>
            Select an asset on Watchlist before running a backtest.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Historical window</CardTitle>
          <CardDescription>
            Uses the selected asset and a fresh $10,000 virtual book. The paper
            account is left unchanged. Fees and slippage are zero.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {WINDOWS.map((window) => (
              <Button
                key={window}
                type="button"
                variant={days === window ? "default" : "outline"}
                disabled={backtestPending || !selected}
                onClick={() => setPicked(window)}
              >
                {window} days
              </Button>
            ))}
            <Button
              type="button"
              disabled={backtestPending || !selected}
              onClick={() => void runBacktest(days)}
            >
              {backtestPending ? "Running…" : "Run backtest"}
            </Button>
          </div>
          {backtestError ? (
            <Alert variant="destructive">
              <AlertDescription>{backtestError}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {backtestLoading && !backtest ? (
        <p className="text-sm text-muted-foreground">Loading backtest…</p>
      ) : null}

      {backtest ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                {backtest.symbol} · {backtest.days} days
              </CardTitle>
              <CardDescription>
                {new Date(backtest.period_start).toLocaleString()} –{" "}
                {new Date(backtest.period_end).toLocaleString()}.{" "}
                {backtest.decisions_in_period === 0
                  ? "No paper-trade decisions fell in this period. The strategy stays in virtual cash and is still compared with buy-and-hold."
                  : `${backtest.decisions_in_period} paper-trade decisions in this period.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Win rate counts closed sells above average entry cost.
                Buy-and-hold is closed at the last daily price. Approximate
                Sharpe uses a zero risk-free rate and 365-day scaling.{" "}
                {backtest.disclaimer}
              </p>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Recorded decisions</CardTitle>
                <CardDescription>
                  Replay of buy and sell paper trades for {backtest.symbol}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MetricList metrics={backtest.strategy} />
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
                <MetricList metrics={backtest.buy_and_hold} />
              </CardContent>
            </Card>
          </div>
        </>
      ) : !backtestLoading && selected && !backtestError ? (
        <p className="text-sm text-muted-foreground">
          No backtest yet for {selected.symbol}. Choose a window and run one.
        </p>
      ) : null}
    </PageFrame>
  );
}

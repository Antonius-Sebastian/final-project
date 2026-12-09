"use client";

import Link from "next/link";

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
import { formatUsd } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace-context";

export function PaperSection() {
  const {
    selected,
    analysis,
    paperCash,
    paperError,
    paperPending,
    paperTrades,
    latestPaperTrade,
    runPaperTrade,
  } = useWorkspace();

  return (
    <PageFrame
      title="Paper trade"
      description="Simulate the latest recommendation with virtual cash. This never places a live order."
      action={
        analysis ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => void runPaperTrade()}
              disabled={paperPending}
            >
              {paperPending ? "Recording…" : "Run paper trade"}
            </Button>
            <Button render={<Link href="/journal" />} variant="outline">
              Open journal
            </Button>
          </div>
        ) : (
          <Button render={<Link href="/analysis" />} variant="outline">
            Run an analysis first
          </Button>
        )
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Simulate recommendation</CardTitle>
            <CardDescription>
              Entry uses the selected asset’s spot price. Virtual account only.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {!selected ? (
              <Alert>
                <AlertDescription>
                  Select an asset on Watchlist before paper trading.
                </AlertDescription>
              </Alert>
            ) : !analysis ? (
              <Alert>
                <AlertDescription>
                  No recommendation yet for {selected.symbol}. Finish Analysis,
                  then return here.
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <p className="text-sm">
                  Latest decision:{" "}
                  <strong>{analysis.recommendation.action}</strong> for{" "}
                  {analysis.symbol}. Size{" "}
                  {analysis.recommendation.position_size_percent ?? "n/a"}%, stop{" "}
                  {analysis.recommendation.stop_loss_percent ?? "n/a"}%,
                  take-profit{" "}
                  {analysis.recommendation.take_profit_percent ?? "n/a"}%.
                </p>
                <p className="text-xs text-muted-foreground">
                  {analysis.recommendation.disclaimer}
                </p>
              </>
            )}
            {paperError ? (
              <Alert variant="destructive">
                <AlertDescription>{paperError}</AlertDescription>
              </Alert>
            ) : null}
            {latestPaperTrade ? (
              <Alert>
                <AlertDescription>
                  Recorded {latestPaperTrade.action} for {latestPaperTrade.symbol}:{" "}
                  {latestPaperTrade.quantity} units at{" "}
                  {formatUsd(latestPaperTrade.entry_price_usd)} (
                  {formatUsd(latestPaperTrade.notional_usd)} notional), status{" "}
                  {latestPaperTrade.status}. Virtual cash after:{" "}
                  {formatUsd(latestPaperTrade.cash_usd_after)}.
                </AlertDescription>
              </Alert>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Virtual cash</CardTitle>
            <CardDescription>Paper account balance.</CardDescription>
          </CardHeader>
          <CardContent>
            {paperCash === null ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : (
              <p className="font-heading text-3xl font-semibold tracking-tight">
                {formatUsd(paperCash)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent paper trades</CardTitle>
            <CardDescription>
              Full history also appears in Journal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {paperTrades.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No paper trades yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {paperTrades.slice(0, 8).map((trade) => (
                  <li
                    key={trade.id}
                    className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2"
                  >
                    <strong>
                      {trade.symbol} · {trade.action}
                    </strong>
                    <span className="text-sm">
                      {trade.quantity} @ {formatUsd(trade.entry_price_usd)} (
                      {formatUsd(trade.notional_usd)}) · {trade.status}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(trade.created_at).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </PageFrame>
  );
}

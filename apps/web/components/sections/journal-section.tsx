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
import { formatUsd, turnRoleTone } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace-context";
import { cn } from "@/lib/utils";

export function JournalSection() {
  const {
    journalAnalyses,
    paperTrades,
    paperCash,
    journalError,
    journalPending,
  } = useWorkspace();

  return (
    <PageFrame
      title="Journal"
      description="Review past analyses, recommendations, and paper trades."
      action={
        <div className="flex flex-wrap gap-2">
          <Button render={<Link href="/backtest" />}>Open backtest</Button>
          <Button render={<Link href="/watchlist" />} variant="outline">
            Back to watchlist
          </Button>
        </div>
      }
    >
      {journalError ? (
        <Alert variant="destructive">
          <AlertDescription>{journalError}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Account snapshot</CardTitle>
          <CardDescription>Virtual cash from the paper account.</CardDescription>
        </CardHeader>
        <CardContent>
          {paperCash === null || journalPending ? (
            <p className="text-sm text-muted-foreground">Loading journal…</p>
          ) : (
            <p className="font-heading text-3xl font-semibold tracking-tight">
              {formatUsd(paperCash)}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Analyses</CardTitle>
            <CardDescription>
              Stored debates and decisions for review.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {journalAnalyses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No analyses recorded yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {journalAnalyses.map((entry) => (
                  <li
                    key={entry.id ?? `${entry.symbol}-${entry.created_at}`}
                    className="flex flex-col gap-2 rounded-xl border border-border p-3"
                  >
                    <strong>
                      {entry.symbol} · {entry.recommendation.action}
                    </strong>
                    <span className="text-sm">
                      {entry.recommendation.rationale}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {entry.created_at
                        ? new Date(entry.created_at).toLocaleString()
                        : "—"}
                    </span>
                    <details className="text-sm">
                      <summary className="cursor-pointer font-medium">
                        Transcript and points
                      </summary>
                      <div className="mt-2 flex flex-col gap-2">
                        <p className="text-xs text-muted-foreground">
                          Size {entry.recommendation.position_size_percent ?? "n/a"}%
                          · stop{" "}
                          {entry.recommendation.stop_loss_percent ?? "n/a"}% ·
                          take-profit{" "}
                          {entry.recommendation.take_profit_percent ?? "n/a"}%
                        </p>
                        {entry.recommendation.bullish_points.length ? (
                          <ul className="list-disc pl-4 text-bullish">
                            {entry.recommendation.bullish_points.map((point) => (
                              <li key={point}>{point}</li>
                            ))}
                          </ul>
                        ) : null}
                        {entry.recommendation.bearish_points.length ? (
                          <ul className="list-disc pl-4 text-bearish">
                            {entry.recommendation.bearish_points.map((point) => (
                              <li key={point}>{point}</li>
                            ))}
                          </ul>
                        ) : null}
                        <ol className="flex flex-col gap-2">
                          {entry.transcript.map((turn, index) => {
                            const tone = turnRoleTone(turn.role);
                            return (
                              <li
                                key={`${turn.role}-${turn.kind}-${index}`}
                                className="rounded-lg bg-muted/40 p-2"
                              >
                                <div
                                  className={cn(
                                    "mb-1 text-xs font-medium",
                                    tone === "bullish" && "text-bullish",
                                    tone === "bearish" && "text-bearish",
                                  )}
                                >
                                  {turn.role} · {turn.kind}
                                </div>
                                <pre className="m-0 whitespace-pre-wrap font-sans text-xs leading-relaxed">
                                  {turn.content}
                                </pre>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Paper trades</CardTitle>
            <CardDescription>
              Simulated executions tied to recommendations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {paperTrades.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No paper trades yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {paperTrades.map((trade) => (
                  <li
                    key={trade.id}
                    className="flex flex-col gap-1 rounded-xl border border-border p-3"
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

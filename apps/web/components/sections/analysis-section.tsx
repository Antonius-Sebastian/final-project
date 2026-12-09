"use client";

import Link from "next/link";

import { PageFrame } from "@/components/page-frame";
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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { turnRoleTone } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace-context";
import { cn } from "@/lib/utils";

export function AnalysisSection() {
  const {
    selected,
    analysis,
    analysisError,
    analysisPending,
    runDebate,
  } = useWorkspace();

  return (
    <PageFrame
      title="Analysis"
      description="Run the multi-agent debate, then read the recommendation, risk constraints, and full transcript."
      action={
        selected ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => void runDebate()}
              disabled={analysisPending}
            >
              {analysisPending ? "Running debate…" : "Run debate"}
            </Button>
            {analysis ? (
              <Button render={<Link href="/paper" />} variant="outline">
                Paper trade next
              </Button>
            ) : null}
          </div>
        ) : (
          <Button render={<Link href="/watchlist" />} variant="outline">
            Choose an asset first
          </Button>
        )
      }
    >
      {!selected ? (
        <Alert>
          <AlertDescription>
            Select an asset on Watchlist and skim its Brief before running a
            debate here.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Debate for {selected.symbol}</CardTitle>
              <CardDescription>
                One-round order: bullish case, bearish case, rebuttals, trader
                synthesis, risk-management review.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {analysisError ? (
                <Alert variant="destructive">
                  <AlertDescription>{analysisError}</AlertDescription>
                </Alert>
              ) : null}

              {analysisPending && !analysis ? (
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : null}

              {!analysis && !analysisPending ? (
                <p className="text-sm text-muted-foreground">
                  No debate yet for {selected.symbol}. Run the debate to see the
                  recommendation and transcript.
                </p>
              ) : null}

              {analysis ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{analysis.recommendation.action}</Badge>
                    <span className="text-xs text-muted-foreground">
                      Decision for {analysis.symbol}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed">
                    {analysis.recommendation.rationale}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <Constraint
                      label="Position"
                      value={`${analysis.recommendation.position_size_percent ?? "n/a"}%`}
                    />
                    <Constraint
                      label="Stop"
                      value={`${analysis.recommendation.stop_loss_percent ?? "n/a"}%`}
                    />
                    <Constraint
                      label="Take profit"
                      value={`${analysis.recommendation.take_profit_percent ?? "n/a"}%`}
                    />
                    <Constraint
                      label="Risk / reward"
                      value={`${analysis.recommendation.risk_to_reward ?? "n/a"}`}
                    />
                  </div>
                  {analysis.recommendation.risk_notes ? (
                    <p className="text-sm text-muted-foreground">
                      Risk notes: {analysis.recommendation.risk_notes}
                    </p>
                  ) : null}
                  <div className="grid gap-3 md:grid-cols-2">
                    <PointBlock
                      title="Bullish points"
                      tone="bullish"
                      points={analysis.recommendation.bullish_points}
                    />
                    <PointBlock
                      title="Bearish points"
                      tone="bearish"
                      points={analysis.recommendation.bearish_points}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {analysis.recommendation.disclaimer}
                  </p>
                  <Separator />
                  <div className="flex flex-col gap-3">
                    <h2 className="font-heading text-lg font-medium">
                      Transcript
                    </h2>
                    <ol className="flex flex-col gap-3">
                      {analysis.transcript.map((turn, index) => {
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
                              <span>{turn.role}</span>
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
              ) : null}
            </CardContent>
          </Card>
        </div>
      )}
    </PageFrame>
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
        <p className="text-sm text-muted-foreground">none</p>
      )}
    </div>
  );
}

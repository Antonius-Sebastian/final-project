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
import { Skeleton } from "@/components/ui/skeleton";
import { formatChange, formatPercent, formatUsd } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace-context";
import { cn } from "@/lib/utils";

export function BriefSection() {
  const {
    selected,
    market,
    marketError,
    marketPending,
    context,
    contextError,
    contextPending,
  } = useWorkspace();

  const upVotes = context?.sentiment.votes_up_percent;
  const downVotes = context?.sentiment.votes_down_percent;

  return (
    <PageFrame
      title="Brief"
      description="Read the selected asset’s market snapshot, sentiment, and headlines before you run the debate."
      action={
        selected ? (
          <Button render={<Link href="/analysis" />}>
            Continue to analysis
          </Button>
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
            Nothing is selected. Go to Watchlist, pick one asset, then return
            here for its brief.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Market</CardTitle>
              <CardDescription>
                Spot price for {selected.symbol} from the connected market
                feed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {marketError ? (
                <Alert variant="destructive">
                  <AlertDescription>{marketError}</AlertDescription>
                </Alert>
              ) : marketPending || !market ? (
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-8 w-48" />
                  <Skeleton className="h-4 w-32" />
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <p className="font-heading text-3xl font-semibold tracking-tight">
                    {formatUsd(market.price_usd)}
                  </p>
                  <p
                    className={cn(
                      "text-sm font-medium",
                      market.change_24h_percent != null &&
                        market.change_24h_percent > 0 &&
                        "text-bullish",
                      market.change_24h_percent != null &&
                        market.change_24h_percent < 0 &&
                        "text-bearish",
                    )}
                  >
                    24h {formatChange(market.change_24h_percent)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    As of {new Date(market.as_of).toLocaleString()}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sentiment</CardTitle>
              <CardDescription>
                Community vote split for the selected asset.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {contextError ? (
                <Alert variant="destructive">
                  <AlertDescription>{contextError}</AlertDescription>
                </Alert>
              ) : contextPending || !context ? (
                <Skeleton className="h-16 w-full" />
              ) : context.sentiment.error ? (
                <Alert variant="destructive">
                  <AlertDescription>{context.sentiment.error}</AlertDescription>
                </Alert>
              ) : (
                <>
                  <div className="flex gap-2">
                    <Badge variant="secondary" className="text-bullish">
                      Up {formatPercent(upVotes ?? null)}
                    </Badge>
                    <Badge variant="secondary" className="text-bearish">
                      Down {formatPercent(downVotes ?? null)}
                    </Badge>
                  </div>
                  <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                    <span
                      className="bg-bullish"
                      style={{
                        width: `${Math.max(0, Math.min(100, upVotes ?? 0))}%`,
                      }}
                    />
                    <span
                      className="bg-bearish"
                      style={{
                        width: `${Math.max(0, Math.min(100, downVotes ?? 0))}%`,
                      }}
                    />
                  </div>
                  {context.sentiment.as_of ? (
                    <p className="text-xs text-muted-foreground">
                      As of {new Date(context.sentiment.as_of).toLocaleString()}
                    </p>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>News</CardTitle>
              <CardDescription>
                Recent headlines used as context for the debate.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {contextError ? (
                <Alert variant="destructive">
                  <AlertDescription>{contextError}</AlertDescription>
                </Alert>
              ) : contextPending || !context ? (
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-5/6" />
                  <Skeleton className="h-5 w-4/6" />
                </div>
              ) : context.news.error ? (
                <Alert variant="destructive">
                  <AlertDescription>{context.news.error}</AlertDescription>
                </Alert>
              ) : context.news.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No recent headlines for {context.symbol}.
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {context.news.items.map((item) => (
                    <li key={item.url} className="flex flex-col gap-1">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-foreground underline-offset-4 hover:underline"
                      >
                        {item.title}
                      </a>
                      <span className="text-xs text-muted-foreground">
                        {item.source ? item.source : "Source unknown"}
                        {item.published_at
                          ? ` · ${new Date(item.published_at).toLocaleString()}`
                          : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </PageFrame>
  );
}

"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";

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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWorkspace } from "@/lib/workspace-context";

export function WatchlistSection() {
  const {
    assets,
    selected,
    symbol,
    setSymbol,
    error,
    addAsset,
    selectAsset,
    removeAsset,
  } = useWorkspace();
  const reduceMotion = useReducedMotion();

  return (
    <PageFrame
      title="Watchlist"
      description="Add the assets you care about, then select one. Next you’ll open its brief."
      action={
        selected ? (
          <Button render={<Link href="/brief" />}>Open brief for {selected.symbol}</Button>
        ) : (
          <Button disabled>Select an asset to continue</Button>
        )
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>Your assets</CardTitle>
          <CardDescription>
            One selected asset at a time. Selection drives brief, analysis, and
            paper trade.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form className="flex flex-wrap items-end gap-3" onSubmit={addAsset}>
            <div className="flex min-w-48 flex-1 flex-col gap-2">
              <Label htmlFor="symbol">Asset symbol</Label>
              <Input
                id="symbol"
                name="symbol"
                value={symbol}
                onChange={(event) => setSymbol(event.target.value)}
                autoComplete="off"
                placeholder="BTC"
              />
            </div>
            <Button type="submit">Add</Button>
          </form>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {assets.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyTitle>No assets yet</EmptyTitle>
                <EmptyDescription>
                  Add a symbol such as BTC or ETH to start the journey.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-2">
              {assets.map((asset, index) => (
                <motion.li
                  key={asset.id}
                  initial={
                    reduceMotion ? false : { opacity: 0, y: 6, filter: "blur(3px)" }
                  }
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{
                    delay: Math.min(index * 0.04, 0.2),
                    duration: 0.28,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={
                    asset.selected
                      ? "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary bg-primary/5 px-3 py-2.5"
                      : "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5"
                  }
                >
                  <span className="font-medium tracking-wide">{asset.symbol}</span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={asset.selected ? "secondary" : "outline"}
                      size="sm"
                      onClick={() => void selectAsset(asset.id)}
                      disabled={asset.selected}
                    >
                      {asset.selected ? "Selected" : "Select"}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => void removeAsset(asset.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </motion.li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </PageFrame>
  );
}

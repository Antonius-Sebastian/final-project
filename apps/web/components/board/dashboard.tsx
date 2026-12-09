"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

import { useBoard } from "@/components/board/use-board";
import { useI18n } from "@/lib/i18n";
import {
  actionLabel,
  changeClass,
  Enter,
  positionLabel,
  SourceBadge,
} from "@/components/board/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
  const { assets, symbol, setSymbol, addAsset, selectAsset, removeAsset } = useWorkspace();
  const selectAttempt = useRef<number | null>(null);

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

  const notices = [data.error, data.boardError, data.account.error].filter(
    (item, index, list): item is string => Boolean(item) && list.indexOf(item) === index,
  );

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          {t("dash.title")}
        </h1>
        {data.status === "empty" || data.status === "unavailable" ? (
          <SourceBadge sample />
        ) : null}
      </header>

      {notices.map((notice) => (
        <Alert key={notice} variant="destructive">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ))}

      {data.status === "empty" ? (
        <p className="text-sm text-muted-foreground">{t("dash.sampleLine")}</p>
      ) : null}
      {data.status === "unavailable" ? (
        <p className="text-sm text-muted-foreground">{t("dash.sampleDown")}</p>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <form
          className="flex flex-wrap items-end gap-3 border-b border-border px-4 py-4"
          onSubmit={addAsset}
        >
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

        {data.status === "pending" ? (
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-5/6" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
              <caption className="sr-only">{t("dash.assets")}</caption>
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("dash.symbol")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("dash.price")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("dash.day")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("dash.sentiment")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("dash.headline")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("dash.action")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("dash.position")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    <span className="sr-only">{t("dash.remove")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <AssetRow
                    key={row.symbol}
                    row={row}
                    selected={data.selectedSymbol === row.symbol}
                    sharedError={data.boardError}
                    assetId={
                      assets.find((item) => item.symbol.toUpperCase() === row.symbol)?.id
                    }
                    onRemove={removeAsset}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Enter>
  );
}

function cellProblem(value: string | null, shared: string): string | null {
  if (!value || (shared && value === shared)) {
    return null;
  }
  return value;
}

function AssetRow({
  row,
  selected,
  sharedError,
  assetId,
  onRemove,
}: {
  row: AssetSnapshot;
  selected: boolean;
  sharedError: string;
  assetId: number | undefined;
  onRemove: (id: number) => Promise<void>;
}) {
  const { t } = useI18n();
  const priceError = cellProblem(row.quoteError, sharedError);
  const sentimentError = cellProblem(row.sentimentError, sharedError);
  const headlineError = cellProblem(row.headlinesError, sharedError);
  const headline = row.headlines?.[0]?.title;

  return (
    <tr
      className={cn(
        "border-b border-border transition-colors duration-150 last:border-b-0",
        selected ? "bg-primary/10" : "hover:bg-accent",
      )}
    >
      <th scope="row" className="px-4 py-3 font-medium">
        <Link
          href={`/assets/${row.symbol.toLowerCase()}`}
          className="text-foreground no-underline transition-colors duration-150 hover:text-primary"
        >
          {row.symbol}
        </Link>
        <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
          {row.name}
        </span>
      </th>
      <td className="px-4 py-3 tabular-nums">
        {row.quoteLoading ? (
          <Skeleton className="h-4 w-16" />
        ) : priceError ? (
          <span className="text-xs text-destructive">{priceError}</span>
        ) : row.quote ? (
          formatUsd(row.quote.priceUsd)
        ) : (
          t("dash.noPrice")
        )}
      </td>
      <td
        className={cn(
          "px-4 py-3 tabular-nums",
          changeClass(row.quote?.change24hPercent),
        )}
      >
        {row.quote ? formatChange(row.quote.change24hPercent) : "—"}
      </td>
      <td className="px-4 py-3 tabular-nums">
        {row.sentimentLoading ? (
          t("dash.loadingSentiment")
        ) : sentimentError ? (
          <span className="text-xs text-destructive">{sentimentError}</span>
        ) : row.sentiment ? (
          `${formatPercent(row.sentiment.upPercent)} ${t("dash.up")}`
        ) : (
          t("dash.noSentiment")
        )}
      </td>
      <td className="max-w-xs px-4 py-3">
        {row.headlinesLoading ? (
          t("dash.loading")
        ) : headlineError ? (
          <span className="text-xs text-destructive">{headlineError}</span>
        ) : headline ? (
          <span className="line-clamp-2">{headline}</span>
        ) : (
          "—"
        )}
      </td>
      <td className="px-4 py-3">
        {row.recommendation ? actionLabel(row.recommendation.action, t) : t("dash.none")}
      </td>
      <td className="px-4 py-3 tabular-nums">
        {row.positionLoading
          ? t("dash.loading")
          : positionLabel(row.positionQuantity, row.symbol)}
      </td>
      <td className="px-4 py-3 text-right">
        {assetId !== undefined ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => void onRemove(assetId)}
          >
            {t("dash.remove")}
          </Button>
        ) : null}
      </td>
    </tr>
  );
}

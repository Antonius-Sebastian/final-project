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
} from "@/components/board/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { formatChange, formatPercent, formatUsd, numberLocale } from "@/lib/format";
import type { AssetSnapshot } from "@/lib/board";
import { useWorkspace } from "@/lib/workspace-context";
import { cn } from "@/lib/utils";

export function Dashboard() {
  const data = useBoard();
  const { t, language } = useI18n();
  const locale = numberLocale(language);
  const { assets, symbol, setSymbol, addAsset, selectAsset, removeAsset, refresh } = useWorkspace();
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
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          {t("dash.title")}
        </h1>
      </header>

      {notices.map((notice) => (
        <Alert key={notice} variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{notice}</span>
            {data.status === "unavailable" ? (
              <Button type="button" variant="outline" size="sm" onClick={() => void refresh()}>
                {t("dash.retry")}
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ))}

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
        ) : data.status === "empty" ? (
          <Empty className="border-0">
            <EmptyHeader>
              <EmptyTitle>{t("dash.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("dash.emptyBody")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="md:overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm md:min-w-[56rem]">
              <caption className="sr-only">{t("dash.assets")}</caption>
              <thead className="text-xs text-muted-foreground max-md:hidden">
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
                    locale={locale}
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

const fieldClass =
  "px-4 py-3 max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-3 max-md:px-0 max-md:py-1";

function FieldLabel({ children }: { children: string }) {
  return <span className="shrink-0 text-muted-foreground md:hidden">{children}</span>;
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
  locale,
  onRemove,
}: {
  row: AssetSnapshot;
  selected: boolean;
  sharedError: string;
  assetId: number | undefined;
  locale: string;
  onRemove: (id: number) => Promise<void>;
}) {
  const { t } = useI18n();
  const shown = (value: string) => (value === "n/a" ? t("common.na") : value);
  const priceError = cellProblem(row.quoteError, sharedError);
  const sentimentError = cellProblem(row.sentimentError, sharedError);
  const headlineError = cellProblem(row.headlinesError, sharedError);
  const headline = row.headlines?.[0]?.title;

  return (
    <tr
      className={cn(
        "border-b border-border transition-colors duration-150 last:border-b-0 max-md:grid max-md:gap-1 max-md:px-4 max-md:py-4",
        selected ? "bg-primary/10" : "hover:bg-accent",
      )}
    >
      <th scope="row" className="px-4 py-3 font-medium max-md:px-0 max-md:py-0">
        <Link
          href={`/assets/${row.symbol.toLowerCase()}`}
          className="text-foreground no-underline transition-colors duration-150 hover:text-primary-ink"
        >
          {row.symbol}
        </Link>
        <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
          {row.name}
        </span>
      </th>
      <td className={fieldClass}>
        <FieldLabel>{t("dash.price")}</FieldLabel>
        <span className="tabular-nums">
          {row.quoteLoading ? (
            <Skeleton className="h-4 w-16" />
          ) : priceError ? (
            <span className="text-xs text-destructive">{priceError}</span>
          ) : row.quote ? (
            formatUsd(row.quote.priceUsd, locale)
          ) : (
            t("dash.noPrice")
          )}
        </span>
      </td>
      <td className={cn(fieldClass, changeClass(row.quote?.change24hPercent))}>
        <FieldLabel>{t("dash.day")}</FieldLabel>
        <span className="tabular-nums">
          {row.quote ? shown(formatChange(row.quote.change24hPercent, locale)) : "—"}
        </span>
      </td>
      <td className={fieldClass}>
        <FieldLabel>{t("dash.sentiment")}</FieldLabel>
        <span className="text-right tabular-nums">
          {row.sentimentLoading ? (
            t("dash.loadingSentiment")
          ) : sentimentError ? (
            <span className="text-xs text-destructive">{sentimentError}</span>
          ) : row.sentiment ? (
            `${shown(formatPercent(row.sentiment.upPercent, locale))} ${t("dash.up")}`
          ) : (
            t("dash.noSentiment")
          )}
        </span>
      </td>
      <td className={cn(fieldClass, "md:max-w-xs")}>
        <FieldLabel>{t("dash.headline")}</FieldLabel>
        <span className="md:line-clamp-2">
          {row.headlinesLoading ? (
            t("dash.loading")
          ) : headlineError ? (
            <span className="text-xs text-destructive">{headlineError}</span>
          ) : headline ? (
            headline
          ) : (
            "—"
          )}
        </span>
      </td>
      <td className={fieldClass}>
        <FieldLabel>{t("dash.action")}</FieldLabel>
        <span>{row.recommendation ? actionLabel(row.recommendation.action, t) : t("dash.none")}</span>
      </td>
      <td className={fieldClass}>
        <FieldLabel>{t("dash.position")}</FieldLabel>
        <span className="tabular-nums">
          {row.positionLoading
            ? t("dash.loading")
            : positionLabel(row.positionQuantity, row.symbol, "—", locale)}
        </span>
      </td>
      <td className="px-4 py-3 text-right max-md:px-0 max-md:pt-2 max-md:text-left">
        {assetId !== undefined ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="max-md:min-h-11"
            onClick={() => void onRemove(assetId)}
          >
            {t("dash.remove")}
          </Button>
        ) : null}
      </td>
    </tr>
  );
}

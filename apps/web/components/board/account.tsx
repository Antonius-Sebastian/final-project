"use client";

import Link from "next/link";

import {
  actionLabel,
  Enter,
  formatQuantity,
  positionLabel,
  SourceBadge,
} from "@/components/board/shared";
import { useBoard } from "@/components/board/use-board";
import { useI18n } from "@/lib/i18n";
import { fill } from "@/lib/messages";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { formatUsd } from "@/lib/format";

export function JournalScreen() {
  const { account } = useBoard();
  const { t } = useI18n();

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
            {t("journal.title")}
          </h1>
          <SourceBadge sample={account.sample} />
        </div>
        <p className="max-w-2xl text-base text-muted-foreground">{t("journal.description")}</p>
      </header>
      {account.error ? (
        <Alert variant="destructive">
          <AlertDescription>{account.error}</AlertDescription>
        </Alert>
      ) : null}
      {account.entries.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyTitle>{t("journal.emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("journal.emptyBody")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {account.entries.map((entry) => (
            <li key={entry.id}>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>
                      {entry.symbol} · {actionLabel(entry.action, t)}
                    </CardTitle>
                    <Link
                      href={`/assets/${entry.symbol.toLowerCase()}`}
                      className="text-sm font-medium text-primary no-underline transition-colors duration-150 hover:text-foreground"
                    >
                      {fill(t("journal.open"), { symbol: entry.symbol })}
                    </Link>
                  </div>
                  <CardDescription>{entry.when}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <p className="text-sm leading-relaxed">{entry.rationale}</p>
                  <div className="grid gap-3 md:grid-cols-2">
                    {entry.bullishPoints.length ? (
                      <ul className="list-disc pl-4 text-sm text-bullish">
                        {entry.bullishPoints.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    ) : null}
                    {entry.bearishPoints.length ? (
                      <ul className="list-disc pl-4 text-sm text-bearish">
                        {entry.bearishPoints.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Enter>
  );
}

export function AccountScreen() {
  const { account } = useBoard();
  const { t } = useI18n();

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
            {t("account.title")}
          </h1>
          <SourceBadge sample={account.sample} />
        </div>
        <p className="max-w-2xl text-base text-muted-foreground">{t("account.description")}</p>
      </header>
      {account.error ? (
        <Alert variant="destructive">
          <AlertDescription>{account.error}</AlertDescription>
        </Alert>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>{t("account.cash")}</CardTitle>
          <CardDescription>
            {account.sample ? t("account.cashSample") : t("account.cashLive")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {account.cashLoading || account.cashUsd === null ? (
            <p className="text-sm text-muted-foreground">{t("account.loading")}</p>
          ) : (
            <p className="font-heading text-4xl font-semibold tracking-tight">
              {formatUsd(account.cashUsd)}
            </p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("account.positions")}</CardTitle>
          <CardDescription>{t("account.positionsHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          {account.positions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("account.none")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {account.positions.map((position) => (
                <li
                  key={position.symbol}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 transition-colors duration-150 hover:border-primary/45 hover:bg-accent"
                >
                  <Link
                    href={`/assets/${position.symbol.toLowerCase()}`}
                    className="font-medium text-primary no-underline transition-colors duration-150 hover:text-foreground"
                  >
                    {position.symbol}
                  </Link>
                  <span className="text-sm">
                    {positionLabel(position.quantity, position.symbol)}
                    {position.priceUsd
                      ? ` · ${formatUsd(position.quantity * position.priceUsd)}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("account.trades")}</CardTitle>
          <CardDescription>{t("account.tradesHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          {account.fills.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("account.noTrades")}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {account.fills.map((fill) => (
                <li
                  key={fill.id}
                  className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2"
                >
                  <strong>
                    {fill.symbol} · {actionLabel(fill.action, t)}
                  </strong>
                  <span className="text-sm">
                    {formatQuantity(fill.quantity)} @ {formatUsd(fill.priceUsd)} (
                    {formatUsd(fill.notionalUsd)}) · {fill.status}
                  </span>
                  <span className="text-xs text-muted-foreground">{fill.when}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </Enter>
  );
}

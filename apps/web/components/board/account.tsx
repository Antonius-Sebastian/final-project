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

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
            Journal
          </h1>
          <SourceBadge sample={account.sample} />
        </div>
        <p className="max-w-2xl text-base text-muted-foreground">
          Past analyses and recommendations across assets. Open an asset for
          the debate that produced the entry.
        </p>
      </header>
      {account.error ? (
        <Alert variant="destructive">
          <AlertDescription>{account.error}</AlertDescription>
        </Alert>
      ) : null}
      {account.entries.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyTitle>No journal entries</EmptyTitle>
            <EmptyDescription>
              Run a debate on an asset and the recommendation will be recorded
              here.
            </EmptyDescription>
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
                      {entry.symbol} · {actionLabel(entry.action)}
                    </CardTitle>
                    <Link
                      href={`/assets/${entry.symbol.toLowerCase()}`}
                      className="text-sm font-medium text-primary no-underline transition-colors duration-150 hover:text-foreground"
                    >
                      Open {entry.symbol}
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

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
            Paper account
          </h1>
          <SourceBadge sample={account.sample} />
        </div>
        <p className="max-w-2xl text-base text-muted-foreground">
          Virtual cash, open paper positions, and simulated executions. Nothing
          here places a live order.
        </p>
      </header>
      {account.error ? (
        <Alert variant="destructive">
          <AlertDescription>{account.error}</AlertDescription>
        </Alert>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Virtual cash</CardTitle>
          <CardDescription>
            {account.sample
              ? "Sample balance, shown because the watchlist is empty or unavailable."
              : "Balance of the paper account."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {account.cashLoading || account.cashUsd === null ? (
            <p className="text-sm text-muted-foreground">Loading cash…</p>
          ) : (
            <p className="font-heading text-4xl font-semibold tracking-tight">
              {formatUsd(account.cashUsd)}
            </p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Positions</CardTitle>
          <CardDescription>Open paper quantity by asset.</CardDescription>
        </CardHeader>
        <CardContent>
          {account.positions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No open paper positions.</p>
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
          <CardTitle>Paper trades</CardTitle>
          <CardDescription>Newest simulated executions first when live.</CardDescription>
        </CardHeader>
        <CardContent>
          {account.fills.length === 0 ? (
            <p className="text-sm text-muted-foreground">No paper trades yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {account.fills.map((fill) => (
                <li
                  key={fill.id}
                  className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2"
                >
                  <strong>
                    {fill.symbol} · {actionLabel(fill.action)}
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

"use client";

import Link from "next/link";

import {
  actionLabel,
  Enter,
  positionLabel,
} from "@/components/board/shared";
import { useBoard } from "@/components/board/use-board";
import { useI18n } from "@/lib/i18n";
import { fill } from "@/lib/messages";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatQuantity, formatUsd, numberLocale } from "@/lib/format";

export function JournalScreen() {
  const { account } = useBoard();
  const { t } = useI18n();

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          {t("journal.title")}
        </h1>
        <p className="max-w-[68ch] text-base text-muted-foreground">{t("journal.description")}</p>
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
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("journal.when")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("journal.asset")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("journal.action")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("journal.rationale")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {t("journal.openColumn")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {account.entries.map((entry) => (
                  <tr key={entry.id} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {entry.when}
                    </td>
                    <th scope="row" className="px-4 py-3 font-medium">
                      {entry.symbol}
                    </th>
                    <td className="px-4 py-3">{actionLabel(entry.action, t)}</td>
                    <td className="max-w-md px-4 py-3">
                      <p className="line-clamp-3 leading-relaxed">{entry.rationale}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/assets/${entry.symbol.toLowerCase()}`}
                        className="font-medium text-primary-ink no-underline transition-colors duration-150 hover:text-foreground"
                      >
                        {fill(t("journal.open"), { symbol: entry.symbol })}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Enter>
  );
}

export function AccountScreen() {
  const { account } = useBoard();
  const { t, language } = useI18n();
  const locale = numberLocale(language);

  return (
    <Enter className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          {t("account.title")}
        </h1>
        <p className="max-w-[68ch] text-base text-muted-foreground">{t("account.description")}</p>
      </header>
      {account.error ? (
        <Alert variant="destructive">
          <AlertDescription>{account.error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border px-4 py-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-base font-semibold">{t("account.cash")}</h2>
            <p className="text-xs text-muted-foreground">
              {t("account.cashLive")}
            </p>
          </div>
          {account.cashLoading || account.cashUsd === null ? (
            <p className="text-sm text-muted-foreground">{t("account.loading")}</p>
          ) : (
            <p className="font-heading text-2xl font-semibold tabular-nums tracking-tight">
              {formatUsd(account.cashUsd, locale)}
            </p>
          )}
        </div>

        <div className="border-b border-border">
          <h2 className="px-4 pt-4 font-heading text-base font-semibold">{t("account.positions")}</h2>
          {account.positions.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">{t("account.none")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("journal.asset")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("account.quantity")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("account.value")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {account.positions.map((position) => (
                    <tr key={position.symbol} className="border-t border-border">
                      <th scope="row" className="px-4 py-3 font-medium">
                        <Link
                          href={`/assets/${position.symbol.toLowerCase()}`}
                          className="text-primary-ink no-underline transition-colors duration-150 hover:text-foreground"
                        >
                          {position.symbol}
                        </Link>
                      </th>
                      <td className="px-4 py-3 tabular-nums">
                        {positionLabel(position.quantity, position.symbol, "—", locale)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {position.priceUsd
                          ? formatUsd(position.quantity * position.priceUsd, locale)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <h2 className="px-4 pt-4 font-heading text-base font-semibold">{t("account.trades")}</h2>
          {account.fills.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">{t("account.noTrades")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("journal.when")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("journal.asset")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("journal.action")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("account.quantity")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("account.price")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("account.notional")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("account.status")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("account.analysis")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {account.fills.map((fill) => (
                    <tr key={fill.id} className="border-t border-border">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {fill.when}
                      </td>
                      <th scope="row" className="px-4 py-3 font-medium">
                        {fill.symbol}
                      </th>
                      <td className="px-4 py-3">{actionLabel(fill.action, t)}</td>
                      <td className="px-4 py-3 tabular-nums">{formatQuantity(fill.quantity, locale)}</td>
                      <td className="px-4 py-3 tabular-nums">{formatUsd(fill.priceUsd, locale)}</td>
                      <td className="px-4 py-3 tabular-nums">{formatUsd(fill.notionalUsd, locale)}</td>
                      <td className="px-4 py-3">{fill.status}</td>
                      <td className="px-4 py-3 tabular-nums">{fill.analysisId ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Enter>
  );
}

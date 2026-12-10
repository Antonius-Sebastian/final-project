"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

import { useBoard } from "@/components/board/use-board";
import { useI18n } from "@/lib/i18n";
import {
  AnalysisPanel,
  AssetHeader,
  BacktestPanel,
  BriefPanel,
  Enter,
  JournalPanel,
  PaperPanel,
  useDetailWindow,
} from "@/components/board/shared";
import { useWorkspace } from "@/lib/workspace-context";

const SYMBOL = /^[A-Z0-9]{1,20}$/;

export function AssetDetail({ symbol }: { symbol: string }) {
  const normalized = symbol.trim().toUpperCase();
  const { snapshotFor, status } = useBoard();
  const { assets, selectAsset } = useWorkspace();
  const { t } = useI18n();
  const attempted = useRef<string | null>(null);

  useEffect(() => {
    if (!SYMBOL.test(normalized) || status !== "watchlist") {
      return;
    }
    const asset = assets.find((item) => item.symbol.toUpperCase() === normalized);
    if (!asset || asset.selected || attempted.current === normalized) {
      return;
    }
    attempted.current = normalized;
    void selectAsset(asset.id);
  }, [assets, normalized, selectAsset, status]);

  if (!SYMBOL.test(normalized)) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t("asset.unknown")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("asset.unknownHint")}</p>
        <Link
          href="/"
          className="text-sm font-medium text-primary-ink no-underline transition-colors duration-150 hover:text-foreground"
        >
          {t("asset.all")}
        </Link>
      </div>
    );
  }

  const snapshot = snapshotFor(normalized);
  return <DetailBody key={snapshot.symbol} snapshotSymbol={snapshot.symbol} />;
}

function DetailBody({ snapshotSymbol }: { snapshotSymbol: string }) {
  const { snapshotFor } = useBoard();
  const { t } = useI18n();
  const snapshot = snapshotFor(snapshotSymbol);
  const { days, setDays } = useDetailWindow(snapshot.backtest?.days);

  return (
    <Enter className="flex flex-col gap-8">
      <AssetHeader snapshot={snapshot} />
      <section className="flex flex-col gap-3" aria-labelledby="brief-heading">
        <h2
          id="brief-heading"
          className="font-heading text-lg font-semibold tracking-tight"
        >
          {t("asset.brief")}
        </h2>
        <BriefPanel snapshot={snapshot} />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="debate-heading">
        <h2
          id="debate-heading"
          className="font-heading text-2xl font-semibold tracking-tight"
        >
          {t("asset.debate")}
        </h2>
        <AnalysisPanel snapshot={snapshot} showRun />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="paper-heading">
        <h2
          id="paper-heading"
          className="font-heading text-lg font-semibold tracking-tight"
        >
          {t("asset.paper")}
        </h2>
        <PaperPanel snapshot={snapshot} showRun />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="journal-heading">
        <h2 id="journal-heading" className="font-heading text-base font-medium">
          {t("asset.journal")}
        </h2>
        <JournalPanel snapshot={snapshot} />
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="backtest-heading">
        <h2
          id="backtest-heading"
          className="font-heading text-lg font-semibold tracking-tight"
        >
          {t("asset.backtest")}
        </h2>
        <BacktestPanel snapshot={snapshot} days={days} onDays={setDays} showRun />
      </section>
    </Enter>
  );
}

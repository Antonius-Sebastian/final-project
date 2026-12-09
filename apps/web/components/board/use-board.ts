"use client";

import {
  boardStatus,
  buildAccount,
  buildSnapshot,
  type AccountView,
  type AssetSnapshot,
  type BoardStatus,
  type WorkspaceSlice,
} from "@/lib/board";
import { numberLocale } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useWorkspace } from "@/lib/workspace-context";

export function useBoard(): {
  status: BoardStatus;
  error: string;
  boardError: string;
  rows: AssetSnapshot[];
  account: AccountView;
  selectedSymbol: string | null;
  snapshotFor: (symbol: string) => AssetSnapshot;
} {
  const workspace = useWorkspace();
  const { language } = useI18n();
  const locale = numberLocale(language);
  const slice: WorkspaceSlice = {
    selectedSymbol: workspace.selected?.symbol ?? null,
    market: workspace.market,
    marketError: workspace.marketError,
    marketPending: workspace.marketPending,
    context: workspace.context,
    contextError: workspace.contextError,
    contextPending: workspace.contextPending,
    analysis: workspace.analysis,
    analysisError: workspace.analysisError,
    analysisPending: workspace.analysisPending,
    journalAnalyses: workspace.journalAnalyses,
    paperTrades: workspace.paperTrades,
    paperCash: workspace.paperCash,
    journalError: workspace.journalError,
    journalPending: workspace.journalPending,
    backtest: workspace.backtest,
    backtestError: workspace.backtestError,
    backtestPending: workspace.backtestPending,
    backtestLoading: workspace.backtestLoading,
    watchlistError: workspace.error,
    boardRows: workspace.boardRows,
    boardError: workspace.boardError,
    boardPending: workspace.boardPending,
  };
  const status = boardStatus({
    assetCount: workspace.assets.length,
    error: workspace.error,
    paperCash: workspace.paperCash,
    journalError: workspace.journalError,
  });
  const symbols =
    status === "pending" ? [] : workspace.assets.map((asset) => asset.symbol);
  const rows = symbols.map((symbol) => buildSnapshot(symbol, slice, locale));
  const account = buildAccount(slice, status, locale);

  return {
    status,
    error: workspace.error,
    boardError: workspace.boardError,
    rows,
    account,
    selectedSymbol: slice.selectedSymbol?.toUpperCase() ?? null,
    snapshotFor(symbol: string) {
      const key = symbol.toUpperCase();
      return rows.find((row) => row.symbol === key) ?? buildSnapshot(key, slice, locale);
    },
  };
}

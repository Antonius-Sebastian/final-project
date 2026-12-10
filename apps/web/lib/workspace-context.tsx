"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { readApiError } from "@/lib/api-error";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

import type {
  Analysis,
  Asset,
  DebateProgress,
  BacktestRun,
  BoardRow,
  MarketQuote,
  PaperTrade,
  SelectedContext,
} from "@/lib/types";

type WorkspaceValue = {
  assets: Asset[];
  selected: Asset | undefined;
  symbol: string;
  setSymbol: (value: string) => void;
  error: string;
  market: MarketQuote | null;
  marketError: string;
  marketPending: boolean;
  context: SelectedContext | null;
  contextError: string;
  contextPending: boolean;
  analysis: Analysis | null;
  analysisError: string;
  analysisPending: boolean;
  debateProgress: DebateProgress | null;
  journalAnalyses: Analysis[];
  paperTrades: PaperTrade[];
  paperCash: number | null;
  paperError: string;
  paperPending: boolean;
  journalError: string;
  journalPending: boolean;
  backtest: BacktestRun | null;
  backtestError: string;
  backtestPending: boolean;
  backtestLoading: boolean;
  boardRows: BoardRow[];
  boardError: string;
  boardPending: boolean;
  latestPaperTrade: PaperTrade | null;
  addAsset: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  selectAsset: (id: number) => Promise<void>;
  removeAsset: (id: number) => Promise<void>;
  runDebate: (restart?: boolean) => Promise<void>;
  runPaperTrade: () => Promise<void>;
  runBacktest: (days: number) => Promise<void>;
  refresh: () => Promise<void>;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, ready, noteSignedOut } = useAuth();
  const { t } = useI18n();
  const fetchApi = useCallback(async (input: string, init?: RequestInit) => {
    const response = await fetch(input, init);
    if (response.status === 401) {
      noteSignedOut();
    }
    return response;
  }, [noteSignedOut]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [symbol, setSymbol] = useState("");
  const [error, setError] = useState("");
  const [market, setMarket] = useState<MarketQuote | null>(null);
  const [marketError, setMarketError] = useState("");
  const [marketPending, setMarketPending] = useState(false);
  const [context, setContext] = useState<SelectedContext | null>(null);
  const [contextError, setContextError] = useState("");
  const [contextPending, setContextPending] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analysisError, setAnalysisError] = useState("");
  const [analysisPending, setAnalysisPending] = useState(false);
  const [debateProgress, setDebateProgress] = useState<DebateProgress | null>(null);
  const [journalAnalyses, setJournalAnalyses] = useState<Analysis[]>([]);
  const [paperTrades, setPaperTrades] = useState<PaperTrade[]>([]);
  const [paperCash, setPaperCash] = useState<number | null>(null);
  const [paperError, setPaperError] = useState("");
  const [paperPending, setPaperPending] = useState(false);
  const [journalError, setJournalError] = useState("");
  const [journalPending, setJournalPending] = useState(false);
  const [backtest, setBacktest] = useState<BacktestRun | null>(null);
  const [backtestError, setBacktestError] = useState("");
  const [backtestPending, setBacktestPending] = useState(false);
  const [backtestLoading, setBacktestLoading] = useState(false);
  const [latestPaperTrade, setLatestPaperTrade] = useState<PaperTrade | null>(
    null,
  );
  const [boardRows, setBoardRows] = useState<BoardRow[]>([]);
  const [boardError, setBoardError] = useState("");
  const [boardPending, setBoardPending] = useState(false);

  const refreshMarket = useCallback(async (selectedAsset: Asset | undefined) => {
    if (!selectedAsset) {
      setMarket(null);
      setMarketError("");
      setMarketPending(false);
      return;
    }
    setMarketPending(true);
    try {
      const response = await fetchApi("/api/market/selected");
      if (!response.ok) {
        setMarket(null);
        setMarketError(await readApiError(response, t("errors.price")));
        return;
      }
      const body = (await response.json()) as MarketQuote;
      setMarket(body);
      setMarketError("");
    } catch {
      setMarket(null);
      setMarketError(t("errors.unreachable"));
    } finally {
      setMarketPending(false);
    }
  }, [fetchApi, t]);

  const refreshContext = useCallback(async (selectedAsset: Asset | undefined) => {
    if (!selectedAsset) {
      setContext(null);
      setContextError("");
      setContextPending(false);
      return;
    }
    setContextPending(true);
    try {
      const response = await fetchApi("/api/context/selected");
      if (!response.ok) {
        setContext(null);
        setContextError(await readApiError(response, t("errors.context")));
        return;
      }
      const body = (await response.json()) as SelectedContext;
      setContext(body);
      setContextError("");
    } catch {
      setContext(null);
      setContextError(t("errors.unreachable"));
    } finally {
      setContextPending(false);
    }
  }, [fetchApi, t]);

  const refreshAnalysis = useCallback(async (selectedAsset: Asset | undefined) => {
    if (!selectedAsset) {
      setAnalysis(null);
      setAnalysisError("");
      setDebateProgress(null);
      return;
    }
    try {
      const response = await fetchApi("/api/analysis/selected");
      if (response.status === 404) {
        setAnalysis(null);
      } else if (!response.ok) {
        setAnalysis(null);
        setAnalysisError(await readApiError(response, t("errors.analysisLoad")));
      } else {
        const body = (await response.json()) as Analysis;
        setAnalysis(body);
        setAnalysisError("");
      }
      const progress = await fetchApi("/api/analysis/selected/progress");
      if (progress.status === 404) {
        setDebateProgress(null);
        return;
      }
      if (!progress.ok) {
        return;
      }
      const body = (await progress.json()) as DebateProgress;
      setDebateProgress(body);
      if (body.status === "failed" && body.error) {
        setAnalysisError(body.error);
      }
    } catch {
      setAnalysisError(t("errors.unreachable"));
    }
  }, [fetchApi, t]);

  const refreshJournal = useCallback(async () => {
    setJournalPending(true);
    try {
      const response = await fetchApi("/api/journal");
      if (!response.ok) {
        setJournalError(await readApiError(response, t("errors.journal")));
        return;
      }
      const body = (await response.json()) as {
        analyses: Analysis[];
        cash_usd: number;
        paper_trades: PaperTrade[];
      };
      setJournalAnalyses(body.analyses);
      setPaperCash(body.cash_usd);
      setPaperTrades(body.paper_trades);
      setJournalError("");
    } catch {
      setJournalError(t("errors.unreachable"));
    } finally {
      setJournalPending(false);
    }
  }, [fetchApi, t]);

  const refreshBacktest = useCallback(async (selectedAsset: Asset | undefined) => {
    if (!selectedAsset) {
      setBacktest(null);
      setBacktestError("");
      setBacktestLoading(false);
      return;
    }
    setBacktest((current) =>
      current?.symbol === selectedAsset.symbol ? current : null,
    );
    setBacktestLoading(true);
    try {
      const response = await fetchApi("/api/backtests/selected");
      if (response.status === 404) {
        setBacktest(null);
        setBacktestError("");
        return;
      }
      if (!response.ok) {
        setBacktest(null);
        setBacktestError(await readApiError(response, t("errors.backtestLoad")));
        return;
      }
      const body = (await response.json()) as BacktestRun;
      setBacktest(body);
      setBacktestError("");
    } catch {
      setBacktestError(t("errors.unreachable"));
    } finally {
      setBacktestLoading(false);
    }
  }, [fetchApi, t]);

  const refreshBoard = useCallback(async (list: Asset[]) => {
    if (list.length === 0) {
      setBoardRows([]);
      setBoardError("");
      setBoardPending(false);
      return;
    }
    setBoardPending(true);
    try {
      const response = await fetchApi("/api/market/board");
      if (!response.ok) {
        setBoardRows([]);
        setBoardError(await readApiError(response, t("errors.board")));
        return;
      }
      const body = (await response.json()) as { rows: BoardRow[] };
      setBoardRows(body.rows);
      setBoardError("");
    } catch {
      setBoardRows([]);
      setBoardError(t("errors.unreachable"));
    } finally {
      setBoardPending(false);
    }
  }, [fetchApi, t]);

  const applyList = useCallback(
    async (response: Response) => {
      if (!response.ok) {
        setError(await readApiError(response, t("errors.watchlist")));
        return;
      }
      const body = (await response.json()) as { assets: Asset[] };
      setAssets(body.assets);
      setError("");
      const selectedAsset = body.assets.find((asset) => asset.selected);
      await Promise.all([
        refreshMarket(selectedAsset),
        refreshContext(selectedAsset),
        refreshAnalysis(selectedAsset),
        refreshJournal(),
        refreshBacktest(selectedAsset),
        refreshBoard(body.assets),
      ]);
    },
    [
      refreshAnalysis,
      refreshBacktest,
      refreshBoard,
      refreshContext,
      refreshJournal,
      refreshMarket,
      t,
    ],
  );

  const refresh = useCallback(async () => {
    try {
      const response = await fetchApi("/api/watchlist");
      if (response.status === 401) {
        return;
      }
      await applyList(response);
    } catch {
      setError(t("errors.watchlist"));
    }
  }, [applyList, fetchApi, t]);

  useEffect(() => {
    if (!ready || !user) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load this account's watchlist
    void refresh();
  }, [ready, user, refresh]);

  const addAsset = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      try {
        const response = await fetchApi("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol }),
        });
        if (!response.ok) {
          setError(await readApiError(response, t("errors.add")));
          return;
        }
        setSymbol("");
        await refresh();
      } catch {
        setError(t("errors.unreachable"));
      }
    },
    [refresh, symbol, fetchApi, t],
  );

  const selectAsset = useCallback(
    async (id: number) => {
      try {
        const response = await fetchApi(`/api/watchlist/${id}/select`, {
          method: "POST",
        });
        if (!response.ok) {
          setError(await readApiError(response, t("errors.select")));
          return;
        }
        await refresh();
      } catch {
        setError(t("errors.unreachable"));
      }
    },
    [refresh, fetchApi, t],
  );

  const removeAsset = useCallback(
    async (id: number) => {
      try {
        const response = await fetchApi(`/api/watchlist/${id}`, { method: "DELETE" });
        if (!response.ok) {
          setError(await readApiError(response, t("errors.remove")));
          return;
        }
        await refresh();
      } catch {
        setError(t("errors.unreachable"));
      }
    },
    [refresh, fetchApi, t],
  );

  const runDebate = useCallback(async (restart = false) => {
    const selectedAsset = assets.find((asset) => asset.selected);
    if (!selectedAsset) {
      return;
    }
    setAnalysisPending(true);
    setAnalysisError("");
    setLatestPaperTrade(null);
    setPaperError("");
    try {
      const response = await fetchApi(
        `/api/analysis/selected${restart ? "?restart=true" : ""}`,
        { method: "POST" },
      );
      if (!response.ok) {
        setAnalysisError(await readApiError(response, t("errors.analysisRun")));
        return;
      }
      let body = (await response.json()) as DebateProgress;
      setDebateProgress(body);
      while (body.status === "running") {
        await new Promise((resolve) => setTimeout(resolve, 800));
        const next = await fetchApi("/api/analysis/selected/progress");
        if (!next.ok) {
          break;
        }
        body = (await next.json()) as DebateProgress;
        setDebateProgress(body);
      }
      if (body.status === "failed") {
        setAnalysisError(body.error || t("errors.analysisRun"));
      }
    } catch {
      setAnalysisError(t("errors.unreachable"));
    } finally {
      setAnalysisPending(false);
    }
    await refreshAnalysis(selectedAsset);
    await refreshJournal();
  }, [assets, refreshAnalysis, refreshJournal, fetchApi, t]);

  const runPaperTrade = useCallback(async () => {
    if (!analysis) {
      return;
    }
    setPaperPending(true);
    setPaperError("");
    try {
      const response = await fetchApi("/api/paper-trades/selected", {
        method: "POST",
      });
      if (!response.ok) {
        setPaperError(await readApiError(response, t("errors.paper")));
        return;
      }
      const body = (await response.json()) as PaperTrade;
      setLatestPaperTrade(body);
      await refreshJournal();
    } catch {
      setPaperError(t("errors.unreachable"));
    } finally {
      setPaperPending(false);
    }
  }, [analysis, refreshJournal, fetchApi, t]);

  const runBacktest = useCallback(
    async (days: number) => {
      if (!assets.some((asset) => asset.selected)) {
        return;
      }
      setBacktestPending(true);
      setBacktestError("");
      try {
        const response = await fetchApi("/api/backtests/selected", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ days }),
        });
        if (!response.ok) {
          setBacktestError(await readApiError(response, t("errors.backtestRun")));
          return;
        }
        const body = (await response.json()) as BacktestRun;
        setBacktest(body);
      } catch {
        setBacktestError(t("errors.unreachable"));
      } finally {
        setBacktestPending(false);
      }
    },
    [assets, fetchApi, t],
  );

  const selected = assets.find((asset) => asset.selected);

  const value = useMemo<WorkspaceValue>(
    () => ({
      assets,
      selected,
      symbol,
      setSymbol,
      error,
      market,
      marketError,
      marketPending,
      context,
      contextError,
      contextPending,
      analysis,
      analysisError,
      analysisPending,
      debateProgress,
      journalAnalyses,
      paperTrades,
      paperCash,
      paperError,
      paperPending,
      journalError,
      journalPending,
      backtest,
      backtestError,
      backtestPending,
      backtestLoading,
      boardRows,
      boardError,
      boardPending,
      latestPaperTrade,
      addAsset,
      selectAsset,
      removeAsset,
      runDebate,
      runPaperTrade,
      runBacktest,
      refresh,
    }),
    [
      assets,
      selected,
      symbol,
      error,
      market,
      marketError,
      marketPending,
      context,
      contextError,
      contextPending,
      analysis,
      analysisError,
      analysisPending,
      debateProgress,
      journalAnalyses,
      paperTrades,
      paperCash,
      paperError,
      paperPending,
      journalError,
      journalPending,
      backtest,
      backtestError,
      backtestPending,
      backtestLoading,
      boardRows,
      boardError,
      boardPending,
      latestPaperTrade,
      addAsset,
      selectAsset,
      removeAsset,
      runDebate,
      runPaperTrade,
      runBacktest,
      refresh,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceValue {
  const value = useContext(WorkspaceContext);
  if (!value) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  }
  return value;
}

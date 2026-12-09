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

import { useAuth } from "@/lib/auth-context";

import type {
  Analysis,
  Asset,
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
  runDebate: () => Promise<void>;
  runPaperTrade: () => Promise<void>;
  runBacktest: (days: number) => Promise<void>;
  refresh: () => Promise<void>;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

async function errorDetail(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    return body.detail ?? fallback;
  } catch {
    return fallback;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, ready, noteSignedOut } = useAuth();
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
        setMarketError(await errorDetail(response, "Could not load the price."));
        return;
      }
      const body = (await response.json()) as MarketQuote;
      setMarket(body);
      setMarketError("");
    } catch {
      setMarket(null);
      setMarketError("Price is unavailable.");
    } finally {
      setMarketPending(false);
    }
  }, [fetchApi]);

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
        setContextError(
          await errorDetail(
            response,
            "Could not load news, sentiment, or on-chain data.",
          ),
        );
        return;
      }
      const body = (await response.json()) as SelectedContext;
      setContext(body);
      setContextError("");
    } catch {
      setContext(null);
      setContextError("News, sentiment, and on-chain data are unavailable.");
    } finally {
      setContextPending(false);
    }
  }, [fetchApi]);

  const refreshAnalysis = useCallback(async (selectedAsset: Asset | undefined) => {
    if (!selectedAsset) {
      setAnalysis(null);
      setAnalysisError("");
      return;
    }
    try {
      const response = await fetchApi("/api/analysis/selected");
      if (response.status === 404) {
        setAnalysis(null);
        setAnalysisError("");
        return;
      }
      if (!response.ok) {
        setAnalysis(null);
        setAnalysisError(await errorDetail(response, "Could not load the analysis."));
        return;
      }
      const body = (await response.json()) as Analysis;
      setAnalysis(body);
      setAnalysisError("");
    } catch {
      setAnalysisError("Could not load the analysis.");
    }
  }, [fetchApi]);

  const refreshJournal = useCallback(async () => {
    setJournalPending(true);
    try {
      const response = await fetchApi("/api/journal");
      if (!response.ok) {
        setJournalError(await errorDetail(response, "Could not load the journal."));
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
      setJournalError("Could not load the journal.");
    } finally {
      setJournalPending(false);
    }
  }, [fetchApi]);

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
        setBacktestError(await errorDetail(response, "Could not load the backtest."));
        return;
      }
      const body = (await response.json()) as BacktestRun;
      setBacktest(body);
      setBacktestError("");
    } catch {
      setBacktestError("Could not load the backtest.");
    } finally {
      setBacktestLoading(false);
    }
  }, [fetchApi]);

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
        setBoardError(await errorDetail(response, "Could not load the board."));
        return;
      }
      const body = (await response.json()) as { rows: BoardRow[] };
      setBoardRows(body.rows);
      setBoardError("");
    } catch {
      setBoardRows([]);
      setBoardError("The board is unavailable.");
    } finally {
      setBoardPending(false);
    }
  }, [fetchApi]);

  const applyList = useCallback(
    async (response: Response) => {
      if (!response.ok) {
        setError("Could not load the watchlist.");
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
    ],
  );

  const refresh = useCallback(async () => {
    const response = await fetchApi("/api/watchlist");
    if (response.status === 401) {
      return;
    }
    await applyList(response);
  }, [applyList, fetchApi]);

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
      const response = await fetchApi("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol }),
      });
      if (!response.ok) {
        setError(await errorDetail(response, "Could not add that asset."));
        return;
      }
      setSymbol("");
      await refresh();
    },
    [refresh, symbol, fetchApi],
  );

  const selectAsset = useCallback(
    async (id: number) => {
      const response = await fetchApi(`/api/watchlist/${id}/select`, {
        method: "POST",
      });
      if (!response.ok) {
        setError("Could not select that asset.");
        return;
      }
      await refresh();
    },
    [refresh, fetchApi],
  );

  const removeAsset = useCallback(
    async (id: number) => {
      const response = await fetchApi(`/api/watchlist/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setError("Could not remove that asset.");
        return;
      }
      await refresh();
    },
    [refresh, fetchApi],
  );

  const runDebate = useCallback(async () => {
    if (!assets.some((asset) => asset.selected)) {
      return;
    }
    setAnalysisPending(true);
    setAnalysisError("");
    setLatestPaperTrade(null);
    setPaperError("");
    let saved = false;
    try {
      const response = await fetchApi("/api/analysis/selected", { method: "POST" });
      if (!response.ok) {
        setAnalysisError(await errorDetail(response, "Could not run the debate."));
        return;
      }
      const body = (await response.json()) as Analysis;
      setAnalysis(body);
      setAnalysisError("");
      saved = true;
    } catch {
      setAnalysisError("The debate service is unavailable.");
    } finally {
      setAnalysisPending(false);
    }
    if (saved) {
      await refreshJournal();
    }
  }, [assets, refreshJournal, fetchApi]);

  const runPaperTrade = useCallback(async () => {
    if (!analysis) {
      return;
    }
    setPaperPending(true);
    setPaperError("");
    const response = await fetchApi("/api/paper-trades/selected", {
      method: "POST",
    });
    if (!response.ok) {
      setPaperError(await errorDetail(response, "Could not run the paper trade."));
      setPaperPending(false);
      return;
    }
    const body = (await response.json()) as PaperTrade;
    setLatestPaperTrade(body);
    setPaperPending(false);
    await refreshJournal();
  }, [analysis, refreshJournal, fetchApi]);

  const runBacktest = useCallback(
    async (days: number) => {
      if (!assets.some((asset) => asset.selected)) {
        return;
      }
      setBacktestPending(true);
      setBacktestError("");
      const response = await fetchApi("/api/backtests/selected", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days }),
      });
      if (!response.ok) {
        setBacktestError(await errorDetail(response, "Could not run the backtest."));
        setBacktestPending(false);
        return;
      }
      const body = (await response.json()) as BacktestRun;
      setBacktest(body);
      setBacktestPending(false);
    },
    [assets, fetchApi],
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

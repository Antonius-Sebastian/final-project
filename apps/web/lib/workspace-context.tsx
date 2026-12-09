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

import type {
  Analysis,
  Asset,
  BacktestRun,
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

export function WorkspaceProvider({ children }: { children: ReactNode }) {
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

  const refreshMarket = useCallback(async (selectedAsset: Asset | undefined) => {
    if (!selectedAsset) {
      setMarket(null);
      setMarketError("");
      setMarketPending(false);
      return;
    }
    setMarketPending(true);
    const response = await fetch("/api/market/selected");
    if (!response.ok) {
      const body = (await response.json()) as { detail?: string };
      setMarket(null);
      setMarketError(body.detail ?? "Could not load market data.");
      setMarketPending(false);
      return;
    }
    const body = (await response.json()) as MarketQuote;
    setMarket(body);
    setMarketError("");
    setMarketPending(false);
  }, []);

  const refreshContext = useCallback(async (selectedAsset: Asset | undefined) => {
    if (!selectedAsset) {
      setContext(null);
      setContextError("");
      setContextPending(false);
      return;
    }
    setContextPending(true);
    const response = await fetch("/api/context/selected");
    if (!response.ok) {
      const body = (await response.json()) as { detail?: string };
      setContext(null);
      setContextError(body.detail ?? "Could not load asset context.");
      setContextPending(false);
      return;
    }
    const body = (await response.json()) as SelectedContext;
    setContext(body);
    setContextError("");
    setContextPending(false);
  }, []);

  const refreshAnalysis = useCallback(async (selectedAsset: Asset | undefined) => {
    if (!selectedAsset) {
      setAnalysis(null);
      setAnalysisError("");
      return;
    }
    const response = await fetch("/api/analysis/selected");
    if (response.status === 404) {
      setAnalysis(null);
      setAnalysisError("");
      return;
    }
    if (!response.ok) {
      const body = (await response.json()) as { detail?: string };
      setAnalysis(null);
      setAnalysisError(body.detail ?? "Could not load the analysis.");
      return;
    }
    const body = (await response.json()) as Analysis;
    setAnalysis(body);
    setAnalysisError("");
  }, []);

  const refreshJournal = useCallback(async () => {
    setJournalPending(true);
    const response = await fetch("/api/journal");
    if (!response.ok) {
      const body = (await response.json()) as { detail?: string };
      setJournalError(body.detail ?? "Could not load the journal.");
      setJournalPending(false);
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
    setJournalPending(false);
  }, []);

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
    const response = await fetch("/api/backtests/selected");
    if (response.status === 404) {
      setBacktest(null);
      setBacktestError("");
      setBacktestLoading(false);
      return;
    }
    if (!response.ok) {
      const body = (await response.json()) as { detail?: string };
      setBacktest(null);
      setBacktestError(body.detail ?? "Could not load the backtest.");
      setBacktestLoading(false);
      return;
    }
    const body = (await response.json()) as BacktestRun;
    setBacktest(body);
    setBacktestError("");
    setBacktestLoading(false);
  }, []);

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
      ]);
    },
    [
      refreshAnalysis,
      refreshBacktest,
      refreshContext,
      refreshJournal,
      refreshMarket,
    ],
  );

  const refresh = useCallback(async () => {
    const response = await fetch("/api/watchlist");
    await applyList(response);
  }, [applyList]);

  useEffect(() => {
    // Mount-only bootstrap of watchlist-backed workspace state.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional fetch on mount
    void refresh();
  }, [refresh]);

  const addAsset = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const response = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { detail?: string };
        setError(body.detail ?? "Could not add that asset.");
        return;
      }
      setSymbol("");
      await refresh();
    },
    [refresh, symbol],
  );

  const selectAsset = useCallback(
    async (id: number) => {
      const response = await fetch(`/api/watchlist/${id}/select`, {
        method: "POST",
      });
      if (!response.ok) {
        setError("Could not select that asset.");
        return;
      }
      await refresh();
    },
    [refresh],
  );

  const removeAsset = useCallback(
    async (id: number) => {
      const response = await fetch(`/api/watchlist/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setError("Could not remove that asset.");
        return;
      }
      await refresh();
    },
    [refresh],
  );

  const runDebate = useCallback(async () => {
    if (!assets.some((asset) => asset.selected)) {
      return;
    }
    setAnalysisPending(true);
    setAnalysisError("");
    setLatestPaperTrade(null);
    setPaperError("");
    const response = await fetch("/api/analysis/selected", { method: "POST" });
    if (!response.ok) {
      const body = (await response.json()) as { detail?: string };
      setAnalysisError(body.detail ?? "Could not run the debate.");
      setAnalysisPending(false);
      return;
    }
    const body = (await response.json()) as Analysis;
    setAnalysis(body);
    setAnalysisPending(false);
    await refreshJournal();
  }, [assets, refreshJournal]);

  const runPaperTrade = useCallback(async () => {
    if (!analysis) {
      return;
    }
    setPaperPending(true);
    setPaperError("");
    const response = await fetch("/api/paper-trades/selected", {
      method: "POST",
    });
    if (!response.ok) {
      const body = (await response.json()) as { detail?: string };
      setPaperError(body.detail ?? "Could not run the paper trade.");
      setPaperPending(false);
      return;
    }
    const body = (await response.json()) as PaperTrade;
    setLatestPaperTrade(body);
    setPaperPending(false);
    await refreshJournal();
  }, [analysis, refreshJournal]);

  const runBacktest = useCallback(
    async (days: number) => {
      if (!assets.some((asset) => asset.selected)) {
        return;
      }
      setBacktestPending(true);
      setBacktestError("");
      const response = await fetch("/api/backtests/selected", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { detail?: string };
        setBacktestError(body.detail ?? "Could not run the backtest.");
        setBacktestPending(false);
        return;
      }
      const body = (await response.json()) as BacktestRun;
      setBacktest(body);
      setBacktestPending(false);
    },
    [assets],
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

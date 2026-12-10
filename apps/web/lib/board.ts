/**
 * Dashboard and asset-detail view models.
 * Price, 24h change, sentiment, and headlines come from the board endpoint
 * for every watchlist asset. The selected asset still uses its own quote and
 * context calls, including on-chain and daily-close indicators. The watchlist
 * board does not fetch that history. An empty or failed watchlist stays empty.
 */

import type {
  Analysis,
  BacktestMetrics,
  BacktestRun,
  BoardRow,
  MarketQuote,
  PaperTrade,
  SelectedContext,
} from "@/lib/types";

export type BoardStatus = "pending" | "empty" | "unavailable" | "watchlist";

export function boardStatus(input: {
  assetCount: number;
  error: string;
  paperCash: number | null;
  journalError: string;
}): BoardStatus {
  if (input.assetCount > 0) {
    return "watchlist";
  }
  if (input.error) {
    return "unavailable";
  }
  if (input.paperCash !== null || input.journalError) {
    return "empty";
  }
  return "pending";
}

export type QuoteView = {
  priceUsd: number;
  change24hPercent: number | null;
  asOfLabel: string;
};

export type SentimentView = {
  upPercent: number;
  downPercent: number;
  asOfLabel: string | null;
};

export type HeadlineView = {
  title: string;
  source: string;
  when: string;
  href: string | null;
};

export type OnChainMetricView = {
  label: string;
  value: number;
};

export type OnChainView = {
  metrics: OnChainMetricView[];
  asOfLabel: string | null;
};

export type TechnicalView = {
  return7: number | null;
  return30: number | null;
  distance7: number | null;
  distance30: number | null;
};

export type DebateTurnView = {
  role: string;
  kind: string;
  round: number;
  content: string;
};

export type RecommendationView = {
  action: string;
  rationale: string;
  bullishPoints: string[];
  bearishPoints: string[];
  positionSizePercent: number | null;
  stopLossPercent: number | null;
  takeProfitPercent: number | null;
  riskToReward: number | null;
  riskNotes: string;
  disclaimer: string;
  transcript: DebateTurnView[];
  createdLabel: string | null;
  traderAction: string | null;
  traderRationale: string | null;
  context: Analysis["context"] | null;
};

export type PaperFillView = {
  id: string;
  symbol: string;
  action: string;
  quantity: number;
  priceUsd: number;
  notionalUsd: number;
  status: string;
  when: string;
  analysisId: string | null;
};

export type JournalEntryView = {
  id: string;
  symbol: string;
  action: string;
  rationale: string;
  when: string;
  bullishPoints: string[];
  bearishPoints: string[];
};

export type MetricView = {
  returnPercent: number;
  winRatePercent: number | null;
  maxDrawdownPercent: number;
  sharpeRatio: number | null;
  tradeCount: number;
  endingEquityUsd: number;
};

export type BacktestView = {
  days: number;
  periodLabel: string;
  decisionsInPeriod: number;
  strategy: MetricView;
  buyAndHold: MetricView;
  disclaimer: string;
};

export type AssetSnapshot = {
  symbol: string;
  name: string;
  quote: QuoteView | null;
  quoteError: string | null;
  quoteLoading: boolean;
  sentiment: SentimentView | null;
  sentimentError: string | null;
  sentimentLoading: boolean;
  headlines: HeadlineView[] | null;
  headlinesError: string | null;
  headlinesLoading: boolean;
  onchain: OnChainView | null;
  onchainError: string | null;
  onchainLoading: boolean;
  technical: TechnicalView | null;
  technicalError: string | null;
  technicalLoading: boolean;
  recommendation: RecommendationView | null;
  recommendationError: string | null;
  recommendationLoading: boolean;
  positionQuantity: number | null;
  positionLoading: boolean;
  fills: PaperFillView[];
  cashUsd: number | null;
  journal: JournalEntryView[];
  backtest: BacktestView | null;
  backtestError: string | null;
  backtestLoading: boolean;
};

export type PositionView = {
  symbol: string;
  quantity: number;
  priceUsd: number | null;
};

export type AccountView = {
  cashUsd: number | null;
  cashLoading: boolean;
  error: string | null;
  entries: JournalEntryView[];
  fills: PaperFillView[];
  positions: PositionView[];
};

export type WorkspaceSlice = {
  selectedSymbol: string | null;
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
  journalError: string;
  journalPending: boolean;
  backtest: BacktestRun | null;
  backtestError: string;
  backtestPending: boolean;
  backtestLoading: boolean;
  watchlistError: string;
  boardRows: BoardRow[];
  boardError: string;
  boardPending: boolean;
};

const NAMES: Record<string, string> = {
  ADA: "Cardano",
  AVAX: "Avalanche",
  BNB: "BNB",
  BTC: "Bitcoin",
  DOGE: "Dogecoin",
  DOT: "Polkadot",
  ETH: "Ethereum",
  LINK: "Chainlink",
  SOL: "Solana",
  XRP: "XRP",
};

export function assetName(symbol: string): string {
  return NAMES[symbol.toUpperCase()] ?? symbol.toUpperCase();
}

function stamp(value: string | null | undefined, locale: string): string {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString(locale);
}

function recommendationFromAnalysis(
  analysis: Analysis,
  locale: string,
): RecommendationView {
  return {
    action: analysis.recommendation.action,
    rationale: analysis.recommendation.rationale,
    bullishPoints: analysis.recommendation.bullish_points,
    bearishPoints: analysis.recommendation.bearish_points,
    positionSizePercent: analysis.recommendation.position_size_percent,
    stopLossPercent: analysis.recommendation.stop_loss_percent,
    takeProfitPercent: analysis.recommendation.take_profit_percent,
    riskToReward: analysis.recommendation.risk_to_reward,
    riskNotes: analysis.recommendation.risk_notes,
    disclaimer: analysis.recommendation.disclaimer,
    transcript: analysis.transcript.map((turn) => ({
      role: turn.role,
      kind: turn.kind,
      round: turn.round,
      content: turn.content,
    })),
    createdLabel: stamp(analysis.created_at, locale) || null,
    traderAction: analysis.trader_action ?? null,
    traderRationale: analysis.trader_rationale ?? null,
    context: analysis.context ?? null,
  };
}

export function journalFromAnalysis(
  analysis: Analysis,
  locale = "en-US",
): JournalEntryView {
  return {
    id: String(analysis.id ?? `${analysis.symbol}-${analysis.created_at ?? "open"}`),
    symbol: analysis.symbol,
    action: analysis.recommendation.action,
    rationale: analysis.recommendation.rationale,
    when: stamp(analysis.created_at, locale) || "—",
    bullishPoints: analysis.recommendation.bullish_points,
    bearishPoints: analysis.recommendation.bearish_points,
  };
}

export function fillFromTrade(trade: PaperTrade, locale = "en-US"): PaperFillView {
  return {
    id: String(trade.id),
    symbol: trade.symbol,
    action: trade.action,
    quantity: trade.quantity,
    priceUsd: trade.entry_price_usd,
    notionalUsd: trade.notional_usd,
    status: trade.status,
    when: stamp(trade.created_at, locale) || "—",
    analysisId: trade.analysis_id == null ? null : String(trade.analysis_id),
  };
}

function metricsFromRun(metricsRun: BacktestMetrics): MetricView {
  return {
    returnPercent: metricsRun.return_percent,
    winRatePercent: metricsRun.win_rate_percent,
    maxDrawdownPercent: metricsRun.max_drawdown_percent,
    sharpeRatio: metricsRun.sharpe_ratio,
    tradeCount: metricsRun.trade_count,
    endingEquityUsd: metricsRun.ending_equity_usd,
  };
}

export function netQuantity(trades: PaperTrade[], symbol: string): number {
  const mine = trades
    .filter((trade) => trade.symbol.toUpperCase() === symbol)
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  let quantity = 0;
  for (const trade of mine) {
    const action = trade.action.toLowerCase();
    if (action === "buy") {
      quantity += trade.quantity;
    } else if (action === "sell") {
      quantity = Math.max(0, quantity - trade.quantity);
    }
  }
  return quantity;
}

function analysesFor(slice: WorkspaceSlice, symbol: string): Analysis[] {
  return slice.journalAnalyses
    .filter((entry) => entry.symbol.toUpperCase() === symbol)
    .slice()
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}

function fromListed(
  symbol: string,
  slice: WorkspaceSlice,
  locale: string,
): AssetSnapshot {
  const waitingOnJournal = slice.journalPending && slice.paperCash === null;
  const analyses = analysesFor(slice, symbol);
  const latest = analyses[0] ?? null;
  const fills = slice.paperTrades
    .filter((trade) => trade.symbol.toUpperCase() === symbol)
    .map((trade) => fillFromTrade(trade, locale));
  const snapshot: AssetSnapshot = {
    symbol,
    name: assetName(symbol),
    quote: null,
    quoteError: null,
    quoteLoading: false,
    sentiment: null,
    sentimentError: null,
    sentimentLoading: false,
    headlines: null,
    headlinesError: null,
    headlinesLoading: false,
    onchain: null,
    onchainError: null,
    onchainLoading: false,
    technical: null,
    technicalError: null,
    technicalLoading: false,
    recommendation: latest ? recommendationFromAnalysis(latest, locale) : null,
    recommendationError: null,
    recommendationLoading: waitingOnJournal && !latest,
    positionQuantity: waitingOnJournal ? null : netQuantity(slice.paperTrades, symbol),
    positionLoading: waitingOnJournal,
    fills,
    cashUsd: slice.paperCash,
    journal: analyses.map((entry) => journalFromAnalysis(entry, locale)),
    backtest: null,
    backtestError: null,
    backtestLoading: false,
  };
  return withBoardRow(snapshot, slice, locale);
}

function withBoardRow(
  snapshot: AssetSnapshot,
  slice: WorkspaceSlice,
  locale: string,
): AssetSnapshot {
  const row = slice.boardRows.find((item) => item.symbol.toUpperCase() === snapshot.symbol);
  const waiting = slice.boardPending && !row;
  const failed = !row && slice.boardError ? slice.boardError : null;
  if (!row && !waiting && !failed) {
    return snapshot;
  }
  const quote =
    row && row.price_usd !== null
      ? {
          priceUsd: row.price_usd,
          change24hPercent: row.change_24h_percent,
          asOfLabel: stamp(row.as_of, locale),
        }
      : null;
  const sentiment =
    row && !row.sentiment_error && row.votes_up_percent !== null
      ? {
          upPercent: row.votes_up_percent,
          downPercent: row.votes_down_percent ?? 0,
          asOfLabel: stamp(row.sentiment_as_of, locale) || null,
        }
      : null;
  const headlines =
    row && !row.headlines_error
      ? row.headlines.map((item) => ({
          title: item.title,
          source: item.source ?? "Source unknown",
          when: stamp(item.published_at, locale),
          href: item.url,
        }))
      : null;
  return {
    ...snapshot,
    quote,
    quoteError: row?.price_error ?? failed,
    quoteLoading: waiting,
    sentiment,
    sentimentError: row?.sentiment_error ?? failed,
    sentimentLoading: waiting,
    headlines,
    headlinesError: row?.headlines_error ?? failed,
    headlinesLoading: waiting,
  };
}

function fromWorkspace(
  symbol: string,
  slice: WorkspaceSlice,
  locale: string,
): AssetSnapshot {
  const waitingOnJournal = slice.journalPending && slice.paperCash === null;
  const market =
    slice.market && slice.market.symbol.toUpperCase() === symbol ? slice.market : null;
  const context =
    slice.context && slice.context.symbol.toUpperCase() === symbol ? slice.context : null;
  const analysis =
    slice.analysis && slice.analysis.symbol.toUpperCase() === symbol
      ? slice.analysis
      : null;
  const quote = market
    ? {
        priceUsd: market.price_usd,
        change24hPercent: market.change_24h_percent,
        asOfLabel: stamp(market.as_of, locale),
      }
    : null;
  const sentiment =
    context &&
    !context.sentiment.error &&
    context.sentiment.votes_up_percent !== null
      ? {
          upPercent: context.sentiment.votes_up_percent,
          downPercent: context.sentiment.votes_down_percent ?? 0,
          asOfLabel: stamp(context.sentiment.as_of, locale) || null,
        }
      : null;
  const headlines = context
    ? context.news.items.map((item) => ({
        title: item.title,
        source: item.source ?? "Source unknown",
        when: stamp(item.published_at, locale),
        href: item.url,
      }))
    : null;
  const onchain =
    context && !context.onchain.error && context.onchain.metrics.length > 0
      ? {
          metrics: context.onchain.metrics.map((metric) => ({
            label: metric.label,
            value: metric.value,
          })),
          asOfLabel: stamp(context.onchain.as_of, locale) || null,
        }
      : null;
  const analyses = analysesFor(slice, symbol);
  const latest = analyses[0] ?? null;
  const fills = slice.paperTrades
    .filter((trade) => trade.symbol.toUpperCase() === symbol)
    .map((trade) => fillFromTrade(trade, locale));
  const backtest =
    slice.backtest && slice.backtest.symbol.toUpperCase() === symbol
      ? {
          days: slice.backtest.days,
          periodLabel: `${stamp(slice.backtest.period_start, locale)} – ${stamp(slice.backtest.period_end, locale)}`,
          decisionsInPeriod: slice.backtest.decisions_in_period,
          strategy: metricsFromRun(slice.backtest.strategy),
          buyAndHold: metricsFromRun(slice.backtest.buy_and_hold),
          disclaimer: slice.backtest.disclaimer,
        }
      : null;
  const recommendationSource = analysis ?? latest;

  return {
    symbol,
    name: assetName(symbol),
    quote,
    quoteError: slice.marketError || null,
    quoteLoading: slice.marketPending && !market,
    sentiment,
    sentimentError: context
      ? context.sentiment.error
      : slice.contextError || null,
    sentimentLoading: !context && slice.contextPending,
    headlines,
    headlinesError: context ? context.news.error : slice.contextError || null,
    headlinesLoading: !context && slice.contextPending,
    onchain,
    onchainError: context
      ? context.onchain.error
      : slice.contextError || null,
    onchainLoading: !context && slice.contextPending,
    technical:
      context && !context.technical.error
        ? {
            return7: context.technical.return_7d_percent,
            return30: context.technical.return_30d_percent,
            distance7: context.technical.distance_sma7_percent,
            distance30: context.technical.distance_sma30_percent,
          }
        : null,
    technicalError: context ? context.technical.error : slice.contextError || null,
    technicalLoading: !context && slice.contextPending,
    recommendation: recommendationSource
      ? recommendationFromAnalysis(recommendationSource, locale)
      : null,
    recommendationError: analysis ? null : slice.analysisError || null,
    recommendationLoading: !recommendationSource && (slice.analysisPending || waitingOnJournal),
    positionQuantity: waitingOnJournal ? null : netQuantity(slice.paperTrades, symbol),
    positionLoading: waitingOnJournal,
    fills,
    cashUsd: slice.paperCash,
    journal: analyses.map((entry) => journalFromAnalysis(entry, locale)),
    backtest,
    backtestError:
      slice.backtest && slice.backtest.symbol.toUpperCase() !== symbol
        ? null
        : slice.backtestError || null,
    backtestLoading: !backtest && (slice.backtestLoading || slice.backtestPending),
  };
}

export function buildSnapshot(
  symbol: string,
  slice: WorkspaceSlice,
  locale = "en-US",
): AssetSnapshot {
  const key = symbol.trim().toUpperCase();
  if (slice.selectedSymbol?.toUpperCase() === key) {
    return fromWorkspace(key, slice, locale);
  }
  return fromListed(key, slice, locale);
}

export function buildAccount(
  slice: WorkspaceSlice,
  status: BoardStatus,
  locale = "en-US",
): AccountView {
  if (status === "pending") {
    return {
      cashUsd: null,
      cashLoading: true,
      error: null,
      entries: [],
      fills: [],
      positions: [],
    };
  }

  const bySymbol = new Map<string, PaperTrade[]>();
  for (const trade of slice.paperTrades) {
    const key = trade.symbol.toUpperCase();
    const list = bySymbol.get(key);
    if (list) {
      list.push(trade);
    } else {
      bySymbol.set(key, [trade]);
    }
  }
  const positions: PositionView[] = [];
  for (const [symbol, trades] of bySymbol) {
    const quantity = netQuantity(trades, symbol);
    if (quantity <= 0) {
      continue;
    }
    const price =
      slice.selectedSymbol?.toUpperCase() === symbol && slice.market
        ? slice.market.price_usd
        : null;
    positions.push({ symbol, quantity, priceUsd: price });
  }

  return {
    cashUsd: slice.paperCash,
    cashLoading: slice.journalPending && slice.paperCash === null,
    error: slice.journalError || null,
    entries: slice.journalAnalyses.map((entry) => journalFromAnalysis(entry, locale)),
    fills: slice.paperTrades.map((trade) => fillFromTrade(trade, locale)),
    positions,
  };
}

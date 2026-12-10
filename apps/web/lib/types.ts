export type Asset = {
  id: number;
  symbol: string;
  selected: boolean;
};

export type MarketQuote = {
  symbol: string;
  price_usd: number;
  change_24h_percent: number | null;
  as_of: string;
};

export type BoardHeadline = {
  title: string;
  url: string;
  source: string | null;
  published_at: string | null;
};

export type BoardRow = {
  symbol: string;
  price_usd: number | null;
  change_24h_percent: number | null;
  as_of: string | null;
  price_error: string | null;
  votes_up_percent: number | null;
  votes_down_percent: number | null;
  sentiment_as_of: string | null;
  sentiment_error: string | null;
  headlines: BoardHeadline[];
  headlines_error: string | null;
};

export type NewsItem = {
  title: string;
  url: string;
  source: string | null;
  published_at: string | null;
};

export type OnChainMetric = {
  label: string;
  value: number;
};

export type SelectedContext = {
  symbol: string;
  news: {
    items: NewsItem[];
    error: string | null;
  };
  sentiment: {
    votes_up_percent: number | null;
    votes_down_percent: number | null;
    as_of: string | null;
    error: string | null;
  };
  onchain: {
    metrics: OnChainMetric[];
    as_of: string | null;
    error: string | null;
  };
  technical: {
    return_7d_percent: number | null;
    return_30d_percent: number | null;
    distance_sma7_percent: number | null;
    distance_sma30_percent: number | null;
    error: string | null;
  };
};

export type DebateTurn = {
  role: string;
  kind: string;
  round: number;
  content: string;
};

export type AnalysisHeadline = {
  title: string;
  url: string | null;
  source: string | null;
  published_at: string | null;
};

export type AnalysisContext = {
  price_usd: number | null;
  change_24h_percent: number | null;
  votes_up_percent: number | null;
  votes_down_percent: number | null;
  headlines: AnalysisHeadline[];
  onchain: string[];
  technical?: string[];
  technical_error?: string | null;
  market_error: string | null;
  sentiment_error: string | null;
  news_error: string | null;
  onchain_error: string | null;
};

export type DebateProgress = {
  id: number;
  symbol: string;
  status: "running" | "failed" | "complete";
  transcript: DebateTurn[];
  error: string | null;
  updated_at: string;
};

export type Analysis = {
  id?: number | null;
  symbol: string;
  rounds: number;
  transcript: DebateTurn[];
  recommendation: {
    action: string;
    rationale: string;
    bullish_points: string[];
    bearish_points: string[];
    position_size_percent: number | null;
    stop_loss_percent: number | null;
    take_profit_percent: number | null;
    risk_to_reward: number | null;
    risk_notes: string;
    disclaimer: string;
  };
  trader_action?: string | null;
  trader_rationale?: string | null;
  context?: AnalysisContext | null;
  created_at?: string | null;
};

export type BacktestMetrics = {
  ending_equity_usd: number;
  return_percent: number;
  win_rate_percent: number | null;
  max_drawdown_percent: number;
  sharpe_ratio: number | null;
  trade_count: number;
};

export type BacktestRun = {
  id: number;
  symbol: string;
  days: number;
  period_start: string;
  period_end: string;
  decisions_in_period: number;
  strategy: BacktestMetrics;
  buy_and_hold: BacktestMetrics;
  disclaimer: string;
  created_at: string;
};

export type PaperTrade = {
  id: number;
  symbol: string;
  action: string;
  entry_price_usd: number;
  position_size_percent: number;
  quantity: number;
  notional_usd: number;
  stop_loss_percent: number | null;
  take_profit_percent: number | null;
  recommendation_rationale: string;
  status: string;
  cash_usd_after: number;
  disclaimer: string;
  analysis_id?: number | null;
  created_at: string;
};

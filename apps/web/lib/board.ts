/**
 * Dashboard and asset-detail view models.
 * Sample figures are used only when the watchlist is empty or unavailable.
 * Price, 24h change, sentiment, and headlines come from the board endpoint
 * for every watchlist asset. The selected asset still uses its own quote and
 * context calls, including on-chain. The 7-day line is illustrative: the
 * board does not fetch daily history. A backtest run is the only caller of
 * CoinGecko history.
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

export const SIM_DISCLAIMER =
  "Educational decision-support only. Not financial advice. No live orders and no real funds.";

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
  sample: boolean;
  quote: QuoteView | null;
  quoteError: string | null;
  quoteLoading: boolean;
  /** Seven daily closes, oldest first. Null while price is still loading. */
  sparkline: number[] | null;
  /** True when the series is illustrative. The quote API has no 7-day history. */
  sparklineSample: boolean;
  sentiment: SentimentView | null;
  sentimentError: string | null;
  sentimentLoading: boolean;
  headlines: HeadlineView[] | null;
  headlinesError: string | null;
  headlinesLoading: boolean;
  onchain: OnChainView | null;
  onchainError: string | null;
  onchainLoading: boolean;
  recommendation: RecommendationView | null;
  recommendationError: string | null;
  recommendationLoading: boolean;
  positionQuantity: number | null;
  positionLoading: boolean;
  fills: PaperFillView[];
  cashUsd: number | null;
  cashSample: boolean;
  journal: JournalEntryView[];
  backtest: BacktestView | null;
  backtestError: string | null;
  backtestLoading: boolean;
};

export type PositionView = {
  symbol: string;
  quantity: number;
  priceUsd: number | null;
  sample: boolean;
};

export type AccountView = {
  sample: boolean;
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

type SeedFill = {
  action: string;
  quantity: number;
  priceUsd: number;
  when: string;
};

type Seed = {
  symbol: string;
  priceUsd: number;
  change24hPercent: number;
  up: number;
  down: number;
  action: string;
  rationale: string;
  bullish: string[];
  bearish: string[];
  size: number | null;
  stop: number | null;
  take: number | null;
  reward: number | null;
  riskNotes: string;
  positionQuantity: number;
  fills: SeedFill[];
  headlines: { title: string; when: string }[];
  turns: [string, string, string, string, string, string];
  decisions: number;
  strategy: MetricView;
  buyAndHold: MetricView;
};

const PERIOD = "9 Nov 2026 – 9 Dec 2026";

const SEEDS: Seed[] = [
  {
    symbol: "BTC",
    priceUsd: 97240.12,
    change24hPercent: 1.84,
    up: 63,
    down: 37,
    action: "buy",
    rationale:
      "The range is still holding and the up-vote is ahead. A small paper buy matches the bullish case, with the bearish case setting the stop.",
    bullish: [
      "Pullbacks in this range have been bought rather than extended.",
      "Community votes still lean up.",
    ],
    bearish: [
      "A quiet session is not a trend.",
      "Liquidity can thin quickly if the range fails.",
    ],
    size: 5,
    stop: 4,
    take: 8,
    reward: 2,
    riskNotes:
      "Size is capped at 5% of virtual cash. The stop is stored and is not auto-exited.",
    positionQuantity: 0.085,
    fills: [{ action: "buy", quantity: 0.085, priceUsd: 94110, when: "3 Dec 2026" }],
    headlines: [
      { title: "Spot liquidity steadies after a quiet session", when: "8 Dec 2026" },
      { title: "Miners report no change in scheduled supply", when: "7 Dec 2026" },
    ],
    turns: [
      "Spot demand has held the recent range, and the community vote still leans up. Pullbacks have been bought rather than extended.",
      "One quiet session does not confirm a trend. Headline risk can unwind the move, and the vote is far from one-sided.",
      "The bearish case treats a normal pause as a reversal. The range is intact until price closes back through the prior shelf.",
      "Naming a shelf does not size the downside if it fails. The opening did not address how fast liquidity thins out.",
      "Buy, small. The bullish case is ahead on the current range. The bearish case is the stop, not a reason to stand aside.",
      "Cap the paper size at 5% of virtual cash. Stop 4% under entry and take-profit 8%, so risk-to-reward stays near 2. Simulation only.",
    ],
    decisions: 4,
    strategy: metrics(4.2, 50, 6.1, 0.84, 4, 10420),
    buyAndHold: metrics(6.8, 100, 8.4, 1.12, 1, 10680),
  },
  {
    symbol: "ETH",
    priceUsd: 3520.4,
    change24hPercent: -0.42,
    up: 54,
    down: 46,
    action: "hold",
    rationale:
      "The vote is nearly split and the daily change is small. Neither case earns a new paper entry on this pass.",
    bullish: [
      "Activity on the network has not rolled over.",
      "The dip is inside the recent band.",
    ],
    bearish: [
      "The vote no longer shows a clear lean.",
      "Fees have not confirmed fresh demand.",
    ],
    size: 4,
    stop: 5,
    take: 8,
    reward: 1.6,
    riskNotes:
      "Hold keeps the open paper quantity. No new virtual cash is committed on this pass.",
    positionQuantity: 1.25,
    fills: [{ action: "buy", quantity: 1.25, priceUsd: 3488, when: "21 Nov 2026" }],
    headlines: [
      { title: "Fee revenue dips for a second quiet day", when: "8 Dec 2026" },
      { title: "Staking participation holds near last month", when: "6 Dec 2026" },
    ],
    turns: [
      "Network activity has not rolled over, and the dip is still inside the recent band.",
      "The vote is nearly even. Fees have not confirmed that the dip is being bought.",
      "An even vote is not a bearish case. It says the inputs do not justify a cut.",
      "Leaving size on because the dip is small ignores how little new demand the fees show.",
      "Hold. The two cases cancel on this pass. Keep the open paper quantity and do not add.",
      "Size for a new entry stays unused while the action is hold. Stored stop 5% is not auto-exited.",
    ],
    decisions: 2,
    strategy: metrics(1.4, 100, 3.2, 0.41, 2, 10140),
    buyAndHold: metrics(-1.1, 0, 4.8, -0.22, 1, 9890),
  },
  {
    symbol: "SOL",
    priceUsd: 178.22,
    change24hPercent: 3.72,
    up: 68,
    down: 32,
    action: "buy",
    rationale:
      "Momentum and the up-vote agree. A paper buy is sized on its own, not piled on the earlier round trip that closed flat.",
    bullish: [
      "The daily move is the strongest on the board.",
      "The up-vote has room before it looks crowded.",
    ],
    bearish: [
      "A sharp up day often gives some back.",
      "The earlier paper round trip did not hold a position.",
    ],
    size: 6,
    stop: 5,
    take: 10,
    reward: 2,
    riskNotes:
      "6% of virtual cash. The earlier closed round trip does not increase size.",
    positionQuantity: 0,
    fills: [
      { action: "sell", quantity: 4, priceUsd: 171, when: "1 Dec 2026" },
      { action: "buy", quantity: 4, priceUsd: 160, when: "18 Nov 2026" },
    ],
    headlines: [
      { title: "Activity picks up into the weekly close", when: "8 Dec 2026" },
      { title: "No outage reports in the sample window", when: "5 Dec 2026" },
    ],
    turns: [
      "The daily move leads this board, and the up-vote is firm without looking one-sided.",
      "Sharp up days often give some back. The last paper round trip closed flat, which argues for patience.",
      "A closed round trip is history. It does not cancel the current vote and price together.",
      "Treating today as a fresh trend skips how often this asset snaps back inside two sessions.",
      "Buy. Momentum and the vote agree. Size it as a new paper entry, not a reopening of the old one.",
      "Allow 6% of virtual cash. Stop 5%, take-profit 10%. The closed round trip does not raise the cap.",
    ],
    decisions: 3,
    strategy: metrics(-3.5, 0, 9.2, -0.48, 3, 9650),
    buyAndHold: metrics(11.4, 100, 5.5, 1.4, 1, 11140),
  },
  {
    symbol: "LINK",
    priceUsd: 18.44,
    change24hPercent: -2.15,
    up: 47,
    down: 53,
    action: "sell",
    rationale:
      "The vote has tipped down and the bearish case has the fresher evidence. Sell part of the open paper quantity only.",
    bullish: [
      "The longer range is unbroken.",
      "Usage of the feed has not collapsed.",
    ],
    bearish: [
      "The vote is now slightly down.",
      "Two down days have not attracted a bid.",
    ],
    size: 50,
    stop: 4,
    take: 7,
    reward: 1.75,
    riskNotes:
      "Sell half of the open paper quantity for this asset. No short if inventory runs out.",
    positionQuantity: 18,
    fills: [
      { action: "sell", quantity: 18, priceUsd: 18.9, when: "1 Dec 2026" },
      { action: "buy", quantity: 36, priceUsd: 19.1, when: "12 Nov 2026" },
    ],
    headlines: [
      { title: "Oracle updates land on schedule", when: "8 Dec 2026" },
      { title: "Sample desk notes lighter spot bids", when: "7 Dec 2026" },
    ],
    turns: [
      "The longer range is unbroken and feed usage has not collapsed. A down vote alone is a weak exit.",
      "The vote has tipped down and two lower days have not found a bid. That is enough to cut risk.",
      "Usage staying steady matters more than a two-day vote wobble. Cutting here sells the range, not a break.",
      "Steady usage did not stop the vote from flipping. The bullish case is describing last month.",
      "Sell. The bearish case has the fresher evidence. Reduce the paper quantity rather than flip direction.",
      "Sell 50% of the open paper quantity. Do not short past inventory. Stop and take-profit are stored, not auto-exited.",
    ],
    decisions: 2,
    strategy: metrics(2.8, 100, 4.1, 0.66, 2, 10280),
    buyAndHold: metrics(-4.6, 0, 7.7, -0.7, 1, 9540),
  },
  {
    symbol: "AVAX",
    priceUsd: 36.1,
    change24hPercent: 0.28,
    up: 58,
    down: 42,
    action: "hold",
    rationale:
      "The inputs are mild in both directions. There is not enough disagreement to open a paper position.",
    bullish: [
      "The vote leans up, slightly.",
      "Price is unchanged rather than breaking down.",
    ],
    bearish: [
      "Unchanged price is not demand.",
      "The vote lean is too small to lean on.",
    ],
    size: 0,
    stop: null,
    take: null,
    reward: null,
    riskNotes: "Position size 0%. No paper entry until a later debate says otherwise.",
    positionQuantity: 0,
    fills: [],
    headlines: [
      { title: "No fresh outage notes in the sample set", when: "8 Dec 2026" },
      { title: "Developer calls stay on the published calendar", when: "4 Dec 2026" },
    ],
    turns: [
      "The vote leans up and price is unchanged rather than breaking down. That is a quiet positive.",
      "Unchanged is not demand, and a small vote lean is easy to reverse. There is no case to deploy cash.",
      "Standing aside is fair. The bullish case was never asking for a large entry.",
      "Agreed on size. The opening still overstates a flat day as support.",
      "Hold, with no new paper position. The cases do not separate enough to choose a side.",
      "Position size 0%. Nothing is stored for a stop because no paper entry is proposed.",
    ],
    decisions: 0,
    strategy: metrics(0, null, 0, null, 0, 10000),
    buyAndHold: metrics(2.2, 100, 3.1, 0.55, 1, 10220),
  },
  {
    symbol: "ADA",
    priceUsd: 0.92,
    change24hPercent: 1.05,
    up: 51,
    down: 49,
    action: "hold",
    rationale:
      "Keep the existing paper quantity. Neither case is strong enough to add or to cut on this pass.",
    bullish: [
      "The daily change is positive.",
      "The open paper quantity is already small.",
    ],
    bearish: [
      "The vote is split down the middle.",
      "A small up day does not repair a flat vote.",
    ],
    size: 5,
    stop: 6,
    take: 9,
    reward: 1.5,
    riskNotes:
      "Do not add size. The open quantity stays. The stop is stored and is not auto-exited.",
    positionQuantity: 420,
    fills: [{ action: "buy", quantity: 420, priceUsd: 0.88, when: "2 Nov 2026" }],
    headlines: [
      { title: "Sample wire: no protocol change this week", when: "8 Dec 2026" },
      { title: "Spot volume stays near its 30-day average", when: "6 Dec 2026" },
    ],
    turns: [
      "The day is up and the open paper quantity is already small. Adding is optional, not required.",
      "The vote is split. A one-percent day does not settle a split vote, and adding would pretend it does.",
      "The bearish case argues against adding, which the bullish case already conceded.",
      "Conceding the add is not the same as a reason to keep the current quantity unexamined.",
      "Hold the existing paper quantity. Do not add and do not cut on a split vote.",
      "No added size. Stop 6% is stored from this review and is not auto-exited. Take-profit 9%.",
    ],
    decisions: 1,
    strategy: metrics(0.6, null, 1.2, 0.2, 1, 10060),
    buyAndHold: metrics(3.4, 100, 2.4, 0.72, 1, 10340),
  },
];

export const SAMPLE_SYMBOLS = SEEDS.map((seed) => seed.symbol);

function metrics(
  returnPercent: number,
  winRatePercent: number | null,
  maxDrawdownPercent: number,
  sharpeRatio: number | null,
  tradeCount: number,
  endingEquityUsd: number,
): MetricView {
  return {
    returnPercent,
    winRatePercent,
    maxDrawdownPercent,
    sharpeRatio,
    tradeCount,
    endingEquityUsd,
  };
}

function money(value: number): number {
  return Math.round(value * 100) / 100;
}

function debateTurns(lines: Seed["turns"]): DebateTurnView[] {
  const roles = [
    ["Bullish agent", "opening"],
    ["Bearish agent", "opening"],
    ["Bullish agent", "rebuttal"],
    ["Bearish agent", "rebuttal"],
    ["Trader agent", "synthesis"],
    ["Risk-management agent", "review"],
  ] as const;
  return lines.map((content, index) => ({
    role: roles[index][0],
    kind: roles[index][1],
    round: 1,
    content,
  }));
}

function recommendationFromSeed(seed: Seed): RecommendationView {
  return {
    action: seed.action,
    rationale: seed.rationale,
    bullishPoints: seed.bullish,
    bearishPoints: seed.bearish,
    positionSizePercent: seed.size,
    stopLossPercent: seed.stop,
    takeProfitPercent: seed.take,
    riskToReward: seed.reward,
    riskNotes: seed.riskNotes,
    disclaimer: SIM_DISCLAIMER,
    transcript: debateTurns(seed.turns),
    createdLabel: "2 Dec 2026",
  };
}

function seedSnapshot(seed: Seed): AssetSnapshot {
  const recommendation = recommendationFromSeed(seed);
  const fills: PaperFillView[] = seed.fills.map((fill, index) => ({
    id: `sample-${seed.symbol}-${index}`,
    symbol: seed.symbol,
    action: fill.action,
    quantity: fill.quantity,
    priceUsd: fill.priceUsd,
    notionalUsd: money(fill.quantity * fill.priceUsd),
    status: "recorded",
    when: fill.when,
  }));
  return {
    symbol: seed.symbol,
    name: assetName(seed.symbol),
    sample: true,
    quote: {
      priceUsd: seed.priceUsd,
      change24hPercent: seed.change24hPercent,
      asOfLabel: "9 Dec 2026, sample",
    },
    quoteError: null,
    quoteLoading: false,
    sparkline: weekSeries(seed.symbol, seed.priceUsd, seed.change24hPercent),
    sparklineSample: true,
    sentiment: {
      upPercent: seed.up,
      downPercent: seed.down,
      asOfLabel: "9 Dec 2026, sample",
    },
    sentimentError: null,
    sentimentLoading: false,
    headlines: seed.headlines.map((item) => ({
      title: item.title,
      source: "Sample wire",
      when: item.when,
      href: null,
    })),
    headlinesError: null,
    headlinesLoading: false,
    onchain: {
      metrics: [
        {
          label: "Active addresses",
          value: 1000 + (hashSymbol(seed.symbol) % 50000),
        },
        {
          label: "Transactions",
          value: 800 + (hashSymbol(seed.symbol) % 20000),
        },
        {
          label: "Transfers",
          value: 900 + (hashSymbol(seed.symbol) % 30000),
        },
      ],
      asOfLabel: "9 Dec 2026, sample",
    },
    onchainError: null,
    onchainLoading: false,
    recommendation,
    recommendationError: null,
    recommendationLoading: false,
    positionQuantity: seed.positionQuantity,
    positionLoading: false,
    fills,
    cashUsd: 10000,
    cashSample: true,
    journal: [
      {
        id: `sample-journal-${seed.symbol}`,
        symbol: seed.symbol,
        action: seed.action,
        rationale: seed.rationale,
        when: "2 Dec 2026",
        bullishPoints: seed.bullish,
        bearishPoints: seed.bearish,
      },
    ],
    backtest: {
      days: 30,
      periodLabel: PERIOD,
      decisionsInPeriod: seed.decisions,
      strategy: seed.strategy,
      buyAndHold: seed.buyAndHold,
      disclaimer: SIM_DISCLAIMER,
    },
    backtestError: null,
    backtestLoading: false,
  };
}

function weekSeries(
  symbol: string,
  price: number,
  change24h: number | null,
): number[] {
  const change = change24h === null || change24h <= -100 ? 0 : change24h;
  const hash = hashSymbol(`${symbol}:7d`);
  const previous = price / (1 + change / 100);
  const points: number[] = [];
  for (let index = 0; index < 5; index += 1) {
    const slot = (hash >>> (index * 3)) % 100;
    const wobble = (slot - 45) / 1000;
    const drift = 0.97 + index * 0.006;
    points.push(money(Math.max(previous * (drift + wobble), price * 0.05)));
  }
  points.push(money(Math.max(previous, price * 0.05)));
  points.push(money(price));
  return points;
}

function hashSymbol(symbol: string): number {
  let hash = 2166136261;
  for (let index = 0; index < symbol.length; index += 1) {
    hash ^= symbol.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function generatedSnapshot(symbol: string): AssetSnapshot {
  const hash = hashSymbol(symbol);
  const price = money(((hash % 20000) + 50) / 100);
  const change = money((((hash >>> 3) % 800) - 400) / 100);
  const up = 40 + (hash % 35);
  const actions = ["buy", "hold", "sell"] as const;
  const action = actions[hash % 3];
  const quantity = hash % 5 === 0 ? 0 : money(((hash >>> 5) % 900) / 100 + 0.1);
  const seed: Seed = {
    symbol,
    priceUsd: price,
    change24hPercent: change,
    up,
    down: 100 - up,
    action,
    rationale: `Sample recommendation for ${symbol}. The agents have not run for this asset.`,
    bullish: ["Sample point in favor, for layout review only."],
    bearish: ["Sample point against, for layout review only."],
    size: action === "hold" ? 0 : 5,
    stop: action === "hold" ? null : 5,
    take: action === "hold" ? null : 10,
    reward: action === "hold" ? null : 2,
    riskNotes: "Sample risk note. No paper order is sent from this view.",
    positionQuantity: quantity,
    fills:
      quantity > 0
        ? [{ action: "buy", quantity, priceUsd: price, when: "1 Dec 2026" }]
        : [],
    headlines: [
      { title: `Sample headline for ${symbol}`, when: "8 Dec 2026" },
      { title: "Second sample headline for the detail layout", when: "6 Dec 2026" },
    ],
    turns: [
      `Sample bullish opening for ${symbol}. This text exists so the transcript layout has something to hold.`,
      `Sample bearish opening for ${symbol}. It argues the other side without using live data.`,
      "Sample rebuttal from the bullish agent. Short on purpose.",
      "Sample rebuttal from the bearish agent. Short on purpose.",
      `Sample trader synthesis: ${action}. Illustrative only.`,
      "Sample risk-management review. Size stays inside the paper account. No live order.",
    ],
    decisions: quantity > 0 ? 1 : 0,
    strategy: metrics(1.1, quantity > 0 ? 100 : null, 2, 0.3, quantity > 0 ? 1 : 0, 10110),
    buyAndHold: metrics(change, change > 0 ? 100 : 0, Math.abs(change), 0.4, 1, money(10000 * (1 + change / 100))),
  };
  return seedSnapshot(seed);
}

export function fromSample(symbol: string): AssetSnapshot {
  const key = symbol.toUpperCase();
  const seed = SEEDS.find((item) => item.symbol === key);
  if (!seed) {
    return generatedSnapshot(key);
  }
  return seedSnapshot(seed);
}

function recommendationFromAnalysis(analysis: Analysis): RecommendationView {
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
    createdLabel: analysis.created_at
      ? new Date(analysis.created_at).toLocaleString()
      : null,
  };
}

export function journalFromAnalysis(analysis: Analysis): JournalEntryView {
  return {
    id: String(analysis.id ?? `${analysis.symbol}-${analysis.created_at ?? "open"}`),
    symbol: analysis.symbol,
    action: analysis.recommendation.action,
    rationale: analysis.recommendation.rationale,
    when: analysis.created_at
      ? new Date(analysis.created_at).toLocaleString()
      : "—",
    bullishPoints: analysis.recommendation.bullish_points,
    bearishPoints: analysis.recommendation.bearish_points,
  };
}

export function fillFromTrade(trade: PaperTrade): PaperFillView {
  return {
    id: String(trade.id),
    symbol: trade.symbol,
    action: trade.action,
    quantity: trade.quantity,
    priceUsd: trade.entry_price_usd,
    notionalUsd: trade.notional_usd,
    status: trade.status,
    when: new Date(trade.created_at).toLocaleString(),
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

function fromListed(symbol: string, slice: WorkspaceSlice): AssetSnapshot {
  const waitingOnJournal = slice.journalPending && slice.paperCash === null;
  const analyses = analysesFor(slice, symbol);
  const latest = analyses[0] ?? null;
  const fills = slice.paperTrades
    .filter((trade) => trade.symbol.toUpperCase() === symbol)
    .map(fillFromTrade);
  const snapshot: AssetSnapshot = {
    symbol,
    name: assetName(symbol),
    sample: false,
    quote: null,
    quoteError: null,
    quoteLoading: false,
    sparkline: null,
    sparklineSample: false,
    sentiment: null,
    sentimentError: null,
    sentimentLoading: false,
    headlines: null,
    headlinesError: null,
    headlinesLoading: false,
    onchain: null,
    onchainError: null,
    onchainLoading: false,
    recommendation: latest ? recommendationFromAnalysis(latest) : null,
    recommendationError: null,
    recommendationLoading: waitingOnJournal && !latest,
    positionQuantity: waitingOnJournal ? null : netQuantity(slice.paperTrades, symbol),
    positionLoading: waitingOnJournal,
    fills,
    cashUsd: slice.paperCash,
    cashSample: false,
    journal: analyses.map(journalFromAnalysis),
    backtest: null,
    backtestError: null,
    backtestLoading: false,
  };
  return withBoardRow(snapshot, slice, symbol);
}

function withBoardRow(
  snapshot: AssetSnapshot,
  slice: WorkspaceSlice,
  symbol: string,
): AssetSnapshot {
  const row = slice.boardRows.find((item) => item.symbol.toUpperCase() === symbol);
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
          asOfLabel: row.as_of ? new Date(row.as_of).toLocaleString() : "",
        }
      : null;
  const sentiment =
    row && !row.sentiment_error && row.votes_up_percent !== null
      ? {
          upPercent: row.votes_up_percent,
          downPercent: row.votes_down_percent ?? 0,
          asOfLabel: row.sentiment_as_of
            ? new Date(row.sentiment_as_of).toLocaleString()
            : null,
        }
      : null;
  const headlines =
    row && !row.headlines_error
      ? row.headlines.map((item) => ({
          title: item.title,
          source: item.source ?? "Source unknown",
          when: item.published_at ? new Date(item.published_at).toLocaleString() : "",
          href: item.url,
        }))
      : null;
  return {
    ...snapshot,
    quote,
    quoteError: row?.price_error ?? failed,
    quoteLoading: waiting,
    sparkline: quote ? weekSeries(symbol, quote.priceUsd, quote.change24hPercent) : null,
    sparklineSample: true,
    sentiment,
    sentimentError: row?.sentiment_error ?? failed,
    sentimentLoading: waiting,
    headlines,
    headlinesError: row?.headlines_error ?? failed,
    headlinesLoading: waiting,
  };
}

function fromWorkspace(symbol: string, slice: WorkspaceSlice): AssetSnapshot {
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
        asOfLabel: new Date(market.as_of).toLocaleString(),
      }
    : null;
  const sentiment =
    context &&
    !context.sentiment.error &&
    context.sentiment.votes_up_percent !== null
      ? {
          upPercent: context.sentiment.votes_up_percent,
          downPercent: context.sentiment.votes_down_percent ?? 0,
          asOfLabel: context.sentiment.as_of
            ? new Date(context.sentiment.as_of).toLocaleString()
            : null,
        }
      : null;
  const headlines = context
    ? context.news.items.map((item) => ({
        title: item.title,
        source: item.source ?? "Source unknown",
        when: item.published_at ? new Date(item.published_at).toLocaleString() : "",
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
          asOfLabel: context.onchain.as_of
            ? new Date(context.onchain.as_of).toLocaleString()
            : null,
        }
      : null;
  const analyses = analysesFor(slice, symbol);
  const latest = analyses[0] ?? null;
  const fills = slice.paperTrades
    .filter((trade) => trade.symbol.toUpperCase() === symbol)
    .map(fillFromTrade);
  const backtest =
    slice.backtest && slice.backtest.symbol.toUpperCase() === symbol
      ? {
          days: slice.backtest.days,
          periodLabel: `${new Date(slice.backtest.period_start).toLocaleString()} – ${new Date(slice.backtest.period_end).toLocaleString()}`,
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
    sample: false,
    quote,
    quoteError: slice.marketError || null,
    quoteLoading: slice.marketPending && !market,
    sparkline: quote
      ? weekSeries(symbol, quote.priceUsd, quote.change24hPercent)
      : null,
    sparklineSample: true,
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
    recommendation: recommendationSource
      ? recommendationFromAnalysis(recommendationSource)
      : null,
    recommendationError: analysis ? null : slice.analysisError || null,
    recommendationLoading: !recommendationSource && (slice.analysisPending || waitingOnJournal),
    positionQuantity: waitingOnJournal ? null : netQuantity(slice.paperTrades, symbol),
    positionLoading: waitingOnJournal,
    fills,
    cashUsd: slice.paperCash,
    cashSample: false,
    journal: analyses.map(journalFromAnalysis),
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
  live: boolean,
): AssetSnapshot {
  const key = symbol.trim().toUpperCase();
  if (!live) {
    return fromSample(key);
  }
  if (slice.selectedSymbol?.toUpperCase() === key) {
    return fromWorkspace(key, slice);
  }
  return fromListed(key, slice);
}

export function buildAccount(
  slice: WorkspaceSlice,
  status: BoardStatus,
  rows: AssetSnapshot[],
): AccountView {
  if (status === "pending") {
    return {
      sample: false,
      cashUsd: null,
      cashLoading: true,
      error: null,
      entries: [],
      fills: [],
      positions: [],
    };
  }

  if (status !== "watchlist") {
    return {
      sample: true,
      cashUsd: 10000,
      cashLoading: false,
      error:
        status === "unavailable"
          ? slice.watchlistError || slice.journalError || null
          : slice.journalError || null,
      entries: rows.flatMap((row) => row.journal),
      fills: rows.flatMap((row) => row.fills),
      positions: rows
        .filter((row) => (row.positionQuantity ?? 0) > 0)
        .map((row) => ({
          symbol: row.symbol,
          quantity: row.positionQuantity ?? 0,
          priceUsd: row.quote?.priceUsd ?? null,
          sample: true,
        })),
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
    positions.push({ symbol, quantity, priceUsd: price, sample: false });
  }

  return {
    sample: false,
    cashUsd: slice.paperCash,
    cashLoading: slice.journalPending && slice.paperCash === null,
    error: slice.journalError || null,
    entries: slice.journalAnalyses.map(journalFromAnalysis),
    fills: slice.paperTrades.map(fillFromTrade),
    positions,
  };
}

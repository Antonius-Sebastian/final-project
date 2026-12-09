"""Replay recorded paper trades against daily closes and buy-and-hold.

Temporary rules are recorded in docs/open-decisions.md (FR9). This module does
not change the paper account and does not place orders.
"""

from __future__ import annotations

import json
import math
import statistics
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Literal

import psycopg
from fastapi import APIRouter, HTTPException
from psycopg.types.json import Jsonb
from pydantic import BaseModel

from api.auth import UserId
from api.connectors.price import (
    CoinGeckoPriceConnector,
    DailyClose,
    HistoryConnector,
    PriceLookupError,
)
from api.db import connect
from api.debate import DISCLAIMER
from api.gates import live_price
from api.paper_trades import STARTING_CASH_USD

router = APIRouter(tags=["backtests"])

_history_connector: HistoryConnector


class BacktestDataError(Exception):
    """The price series cannot support a backtest."""


@dataclass(frozen=True)
class ReplayDecision:
    id: int
    action: str
    position_size_percent: float
    quantity: float
    created_at: datetime


@dataclass
class _Book:
    cash: float
    qty: float = 0.0
    avg_cost: float = 0.0
    wins: int = 0
    closed: int = 0
    fills: int = 0

    def equity(self, price: float) -> float:
        return self.cash + self.qty * price

    def buy(self, price: float, notional: float) -> bool:
        if notional <= 0 or price <= 0:
            return False
        quantity = notional / price
        total_cost = self.avg_cost * self.qty + notional
        self.qty += quantity
        self.avg_cost = total_cost / self.qty
        self.cash -= notional
        self.fills += 1
        return True

    def sell(self, price: float, quantity: float) -> bool:
        if quantity <= 0 or self.qty <= 0 or price <= 0:
            return False
        quantity = min(quantity, self.qty)
        if price > self.avg_cost:
            self.wins += 1
        self.closed += 1
        self.cash += quantity * price
        self.qty -= quantity
        if self.qty <= 1e-9:
            self.qty = 0.0
            self.avg_cost = 0.0
        self.fills += 1
        return True


class BacktestMetrics(BaseModel):
    ending_equity_usd: float
    return_percent: float
    win_rate_percent: float | None
    max_drawdown_percent: float
    sharpe_ratio: float | None
    trade_count: int


class BacktestOut(BaseModel):
    id: int
    symbol: str
    days: int
    period_start: datetime
    period_end: datetime
    decisions_in_period: int
    strategy: BacktestMetrics
    buy_and_hold: BacktestMetrics
    disclaimer: str
    created_at: datetime


class BacktestRequest(BaseModel):
    days: Literal[7, 30, 90] = 30


def set_backtest_history_connector(connector: HistoryConnector) -> None:
    global _history_connector
    _history_connector = connector


set_backtest_history_connector(CoinGeckoPriceConnector())


def _aware(moment: datetime) -> datetime:
    if moment.tzinfo is None:
        return moment.replace(tzinfo=UTC)
    return moment.astimezone(UTC)


def _fill_index(closes: list[DailyClose], at: datetime) -> int | None:
    found: int | None = None
    for index, close in enumerate(closes):
        if close.at <= at:
            found = index
        else:
            break
    return found


def _sharpe(equities: list[float]) -> float | None:
    if len(equities) < 3:
        return None
    returns: list[float] = []
    for previous, current in zip(equities, equities[1:], strict=False):
        if previous <= 0:
            return None
        returns.append((current - previous) / previous)
    if len(returns) < 2:
        return None
    deviation = statistics.stdev(returns)
    if deviation == 0:
        return None
    return statistics.fmean(returns) / deviation * math.sqrt(365)


def _max_drawdown_percent(equities: list[float]) -> float:
    peak = equities[0]
    worst = 0.0
    for equity in equities:
        if equity > peak:
            peak = equity
        if peak > 0:
            drop = (peak - equity) / peak * 100
            if drop > worst:
                worst = drop
    return worst


def _metrics(
    equities: list[float],
    *,
    wins: int,
    closed: int,
    trade_count: int,
) -> BacktestMetrics:
    ending = equities[-1]
    win_rate = None if closed == 0 else wins / closed * 100
    return BacktestMetrics(
        ending_equity_usd=ending,
        return_percent=(ending - STARTING_CASH_USD) / STARTING_CASH_USD * 100,
        win_rate_percent=win_rate,
        max_drawdown_percent=_max_drawdown_percent(equities),
        sharpe_ratio=_sharpe(equities),
        trade_count=trade_count,
    )


def _apply(book: _Book, decision: ReplayDecision, price: float) -> None:
    if decision.position_size_percent <= 0:
        return
    fraction = decision.position_size_percent / 100
    if decision.action == "buy":
        book.buy(price, book.cash * fraction)
    elif decision.action == "sell":
        book.sell(price, book.qty * fraction)


def replay_backtest(
    closes: list[DailyClose],
    decisions: list[ReplayDecision],
) -> tuple[datetime, datetime, int, BacktestMetrics, BacktestMetrics]:
    ordered = sorted(closes, key=lambda close: _aware(close.at))
    ordered = [
        DailyClose(at=_aware(close.at), price_usd=close.price_usd) for close in ordered
    ]
    if len(ordered) < 2:
        raise BacktestDataError("Not enough daily prices to backtest this period.")
    if any(close.price_usd <= 0 for close in ordered):
        raise BacktestDataError("Daily prices must be positive.")

    period_start = ordered[0].at
    period_end = ordered[-1].at
    grouped: dict[int, list[ReplayDecision]] = {}
    decisions_in_period = 0
    eligible = [
        decision
        for decision in decisions
        if decision.action in ("buy", "sell") and decision.quantity > 0
    ]
    eligible.sort(key=lambda decision: (_aware(decision.created_at), decision.id))
    for decision in eligible:
        created = _aware(decision.created_at)
        if created < period_start or created > period_end:
            continue
        index = _fill_index(ordered, created)
        if index is None:
            continue
        decisions_in_period += 1
        grouped.setdefault(index, []).append(decision)

    book = _Book(cash=STARTING_CASH_USD)
    equities: list[float] = []
    for index, close in enumerate(ordered):
        for decision in grouped.get(index, []):
            _apply(book, decision, close.price_usd)
        equities.append(book.equity(close.price_usd))
    strategy = _metrics(
        equities,
        wins=book.wins,
        closed=book.closed,
        trade_count=book.fills,
    )

    quantity = STARTING_CASH_USD / ordered[0].price_usd
    hold_equities = [quantity * close.price_usd for close in ordered]
    hold_win = 1 if ordered[-1].price_usd > ordered[0].price_usd else 0
    buy_and_hold = _metrics(
        hold_equities,
        wins=hold_win,
        closed=1,
        trade_count=1,
    )
    return period_start, period_end, decisions_in_period, strategy, buy_and_hold


def _selected_symbol(user_id: int) -> str:
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT symbol
                FROM asset
                WHERE user_id = %s AND selected = true
                """,
                (user_id,),
            ).fetchone()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Select an asset on the watchlist first.",
        )
    return str(row["symbol"])


def _load_decisions(user_id: int, symbol: str) -> list[ReplayDecision]:
    try:
        with connect() as conn:
            rows = conn.execute(
                """
                SELECT id, action, position_size_percent, quantity, created_at
                FROM paper_trade
                WHERE user_id = %s AND symbol = %s
                ORDER BY created_at, id
                """,
                (user_id, symbol),
            ).fetchall()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The backtest store is unavailable.",
        ) from None
    return [
        ReplayDecision(
            id=int(row["id"]),
            action=str(row["action"]),
            position_size_percent=float(row["position_size_percent"]),
            quantity=float(row["quantity"]),
            created_at=row["created_at"],
        )
        for row in rows
    ]


def _row_to_out(row: dict) -> BacktestOut:
    strategy = row["strategy"]
    baseline = row["buy_and_hold"]
    if isinstance(strategy, str):
        strategy = json.loads(strategy)
    if isinstance(baseline, str):
        baseline = json.loads(baseline)
    return BacktestOut(
        id=row["id"],
        symbol=row["symbol"],
        days=row["days"],
        period_start=row["period_start"],
        period_end=row["period_end"],
        decisions_in_period=row["decisions_in_period"],
        strategy=BacktestMetrics(**strategy),
        buy_and_hold=BacktestMetrics(**baseline),
        disclaimer=row["disclaimer"],
        created_at=row["created_at"],
    )


@router.get("/backtests/selected")
def get_selected_backtest(user_id: UserId) -> BacktestOut:
    symbol = _selected_symbol(user_id)
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT
                    id, symbol, days, period_start, period_end,
                    decisions_in_period, strategy, buy_and_hold,
                    disclaimer, created_at
                FROM backtest_run
                WHERE user_id = %s AND symbol = %s
                ORDER BY id DESC
                LIMIT 1
                """,
                (user_id, symbol),
            ).fetchone()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The backtest store is unavailable.",
        ) from None
    if row is None:
        raise HTTPException(
            status_code=404,
            detail=f"No backtest has been run for {symbol}.",
        )
    return _row_to_out(row)


@router.post("/backtests/selected", status_code=201)
def run_selected_backtest(body: BacktestRequest, user_id: UserId) -> BacktestOut:
    symbol = _selected_symbol(user_id)
    try:
        history = live_price(_history_connector)
        closes = history.fetch_daily_closes(symbol, days=body.days)
    except PriceLookupError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None

    decisions = _load_decisions(user_id, symbol)
    try:
        period_start, period_end, count, strategy, baseline = replay_backtest(
            closes,
            decisions,
        )
    except BacktestDataError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None

    try:
        with connect() as conn:
            row = conn.execute(
                """
                INSERT INTO backtest_run (
                    user_id, symbol, days, period_start, period_end,
                    decisions_in_period, strategy, buy_and_hold, disclaimer
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING
                    id, symbol, days, period_start, period_end,
                    decisions_in_period, strategy, buy_and_hold,
                    disclaimer, created_at
                """,
                (
                    user_id,
                    symbol,
                    body.days,
                    period_start,
                    period_end,
                    count,
                    Jsonb(strategy.model_dump()),
                    Jsonb(baseline.model_dump()),
                    DISCLAIMER,
                ),
            ).fetchone()
            conn.commit()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The backtest store is unavailable.",
        ) from None
    if row is None:
        raise HTTPException(status_code=500, detail="The backtest was not saved.")
    return _row_to_out(row)

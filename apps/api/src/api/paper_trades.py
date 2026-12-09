"""Simulate paper trades from the latest recommendation. Never places live orders."""

from __future__ import annotations

from datetime import datetime

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.analysis import get_latest_analysis
from api.auth import UserId
from api.connectors.price import (
    PriceConnector,
    PriceLookupError,
    default_price_connector,
)
from api.db import connect
from api.debate import DISCLAIMER, Recommendation
from api.gates import live_price

router = APIRouter(tags=["paper-trades"])

DEFAULT_POSITION_SIZE_PERCENT = 5.0
STARTING_CASH_USD = 10_000.0

_price_connector: PriceConnector = default_price_connector


def set_paper_trade_price_connector(connector: PriceConnector) -> None:
    global _price_connector
    _price_connector = connector


class PaperTradeOut(BaseModel):
    id: int
    symbol: str
    action: str
    entry_price_usd: float
    position_size_percent: float
    quantity: float
    notional_usd: float
    stop_loss_percent: float | None
    take_profit_percent: float | None
    recommendation_rationale: str
    status: str
    cash_usd_after: float
    disclaimer: str
    created_at: datetime


class PaperTradeListOut(BaseModel):
    cash_usd: float
    trades: list[PaperTradeOut]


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


def _position_size_percent(rec: Recommendation) -> float:
    if rec.position_size_percent is None:
        return DEFAULT_POSITION_SIZE_PERCENT
    return float(rec.position_size_percent)


def _open_quantity(conn: psycopg.Connection, user_id: int, symbol: str) -> float:
    row = conn.execute(
        """
        SELECT COALESCE(
            SUM(
                CASE
                    WHEN action = 'buy' THEN quantity
                    WHEN action = 'sell' THEN -quantity
                    ELSE 0
                END
            ),
            0
        ) AS qty
        FROM paper_trade
        WHERE user_id = %s AND symbol = %s AND status = 'open'
        """,
        (user_id, symbol),
    ).fetchone()
    return float(row["qty"]) if row is not None else 0.0


def _account_cash(conn: psycopg.Connection, user_id: int) -> float:
    row = conn.execute(
        """
        SELECT cash_usd
        FROM paper_account
        WHERE user_id = %s
        """,
        (user_id,),
    ).fetchone()
    if row is None:
        conn.execute(
            """
            INSERT INTO paper_account (user_id, cash_usd)
            VALUES (%s, %s)
            """,
            (user_id, STARTING_CASH_USD),
        )
        return STARTING_CASH_USD
    return float(row["cash_usd"])


def _set_cash(conn: psycopg.Connection, user_id: int, cash_usd: float) -> None:
    conn.execute(
        """
        UPDATE paper_account
        SET cash_usd = %s, updated_at = now()
        WHERE user_id = %s
        """,
        (cash_usd, user_id),
    )


def _row_to_out(row: dict, cash_usd_after: float) -> PaperTradeOut:
    return PaperTradeOut(
        id=row["id"],
        symbol=row["symbol"],
        action=row["action"],
        entry_price_usd=row["entry_price_usd"],
        position_size_percent=row["position_size_percent"],
        quantity=row["quantity"],
        notional_usd=row["notional_usd"],
        stop_loss_percent=row["stop_loss_percent"],
        take_profit_percent=row["take_profit_percent"],
        recommendation_rationale=row["recommendation_rationale"],
        status=row["status"],
        cash_usd_after=cash_usd_after,
        disclaimer=row["disclaimer"],
        created_at=row["created_at"],
    )


@router.get("/paper-trades")
def list_paper_trades(user_id: UserId) -> PaperTradeListOut:
    try:
        with connect() as conn:
            cash = _account_cash(conn, user_id)
            rows = conn.execute(
                """
                SELECT
                    id, symbol, action, entry_price_usd, position_size_percent,
                    quantity, notional_usd, stop_loss_percent, take_profit_percent,
                    recommendation_rationale, status, disclaimer, created_at
                FROM paper_trade
                WHERE user_id = %s
                ORDER BY id DESC
                """,
                (user_id,),
            ).fetchall()
            conn.commit()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The paper trade store is unavailable.",
        ) from None
    return PaperTradeListOut(
        cash_usd=cash,
        trades=[_row_to_out(row, cash) for row in rows],
    )


@router.post("/paper-trades/selected", status_code=201)
def run_selected_paper_trade(user_id: UserId) -> PaperTradeOut:
    selected = _selected_symbol(user_id).upper()
    latest = get_latest_analysis(user_id)
    if latest is None:
        raise HTTPException(
            status_code=404,
            detail="No analysis has been run yet. Run a debate first.",
        )
    if latest.symbol != selected:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Latest analysis is for {latest.symbol}, but {selected} "
                "is selected. Run a new debate."
            ),
        )

    try:
        quote = live_price(_price_connector).fetch_quote(selected)
    except PriceLookupError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None

    rec = latest.recommendation
    size_percent = _position_size_percent(rec)
    if size_percent < 0:
        raise HTTPException(
            status_code=400,
            detail="Position size percent cannot be negative.",
        )

    entry_price = float(quote.price_usd)
    if entry_price <= 0:
        raise HTTPException(
            status_code=503,
            detail="Cannot simulate a paper trade without a positive spot price.",
        )

    try:
        with connect() as conn:
            cash = _account_cash(conn, user_id)
            action = rec.action
            quantity = 0.0
            notional = 0.0
            status = "skipped"
            new_cash = cash

            if action == "hold" or size_percent == 0:
                status = "skipped"
            elif action == "buy":
                notional = cash * (size_percent / 100.0)
                if notional <= 0:
                    raise HTTPException(
                        status_code=400,
                        detail="Not enough virtual cash to open a paper trade.",
                    )
                quantity = notional / entry_price
                new_cash = cash - notional
                status = "open"
            elif action == "sell":
                held = _open_quantity(conn, user_id, selected)
                if held <= 0:
                    raise HTTPException(
                        status_code=400,
                        detail=(f"No open long paper position in {selected} to sell."),
                    )
                quantity = held * (size_percent / 100.0)
                if quantity <= 0:
                    status = "skipped"
                else:
                    notional = quantity * entry_price
                    new_cash = cash + notional
                    status = "open"
            else:
                raise HTTPException(
                    status_code=400,
                    detail=f"Unsupported recommendation action: {action}",
                )

            _set_cash(conn, user_id, new_cash)
            row = conn.execute(
                """
                INSERT INTO paper_trade (
                    user_id, symbol, action, entry_price_usd, position_size_percent,
                    quantity, notional_usd, stop_loss_percent, take_profit_percent,
                    recommendation_rationale, status, disclaimer
                )
                VALUES (
                    %s, %s, %s, %s, %s,
                    %s, %s, %s, %s,
                    %s, %s, %s
                )
                RETURNING
                    id, symbol, action, entry_price_usd, position_size_percent,
                    quantity, notional_usd, stop_loss_percent, take_profit_percent,
                    recommendation_rationale, status, disclaimer, created_at
                """,
                (
                    user_id,
                    selected,
                    action,
                    entry_price,
                    size_percent,
                    quantity,
                    notional,
                    rec.stop_loss_percent,
                    rec.take_profit_percent,
                    rec.rationale,
                    status,
                    DISCLAIMER,
                ),
            ).fetchone()
            conn.commit()
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The paper trade store is unavailable.",
        ) from None

    if row is None:
        raise HTTPException(status_code=500, detail="The paper trade was not saved.")
    return _row_to_out(row, new_cash)

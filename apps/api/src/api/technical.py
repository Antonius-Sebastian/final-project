"""Technical indicators from daily closes already used by the backtest."""

from __future__ import annotations

from dataclasses import dataclass

from api.connectors.price import (
    CoinGeckoPriceConnector,
    DailyClose,
    HistoryConnector,
    PriceLookupError,
)
from api.gates import live_price

_history_connector: HistoryConnector = CoinGeckoPriceConnector()


@dataclass(frozen=True)
class TechnicalSnapshot:
    return_7d_percent: float | None
    return_30d_percent: float | None
    distance_sma7_percent: float | None
    distance_sma30_percent: float | None
    error: str | None = None


def set_history_connector(connector: HistoryConnector) -> None:
    global _history_connector
    _history_connector = connector


def reset_history_connector() -> None:
    set_history_connector(CoinGeckoPriceConnector())


def technical_from_closes(
    closes: list[DailyClose], spot: float | None
) -> TechnicalSnapshot:
    ordered = sorted(closes, key=lambda close: close.at)

    def period_return(days: int) -> float | None:
        if len(ordered) <= days:
            return None
        past = ordered[-(days + 1)].price_usd
        last = ordered[-1].price_usd
        if past <= 0:
            return None
        return (last - past) / past * 100

    def distance(days: int) -> float | None:
        if spot is None or spot <= 0 or len(ordered) < days:
            return None
        window = ordered[-days:]
        average = sum(close.price_usd for close in window) / days
        if average <= 0:
            return None
        return (spot - average) / average * 100

    return TechnicalSnapshot(
        return_7d_percent=period_return(7),
        return_30d_percent=period_return(30),
        distance_sma7_percent=distance(7),
        distance_sma30_percent=distance(30),
    )


def technical_lines(snapshot: TechnicalSnapshot) -> tuple[str, ...]:
    if snapshot.error:
        return (f"Technical unavailable: {snapshot.error}",)

    def line(label: str, value: float | None) -> str:
        if value is None:
            return f"{label}: unavailable"
        return f"{label}: {value:.2f}%"

    return (
        line("7-day return", snapshot.return_7d_percent),
        line("30-day return", snapshot.return_30d_percent),
        line("Spot distance from 7-day average", snapshot.distance_sma7_percent),
        line("Spot distance from 30-day average", snapshot.distance_sma30_percent),
    )


def load_technical(symbol: str, spot: float | None) -> TechnicalSnapshot:
    try:
        closes = live_price(_history_connector).fetch_daily_closes(symbol, days=30)
    except PriceLookupError as exc:
        return TechnicalSnapshot(None, None, None, None, error=str(exc))
    return technical_from_closes(closes, spot)

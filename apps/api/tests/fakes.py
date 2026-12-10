"""Connectors that keep tests off the public network."""

from datetime import UTC, datetime

from api.connectors.price import DailyClose, PriceQuote


class QuietHistory:
    def fetch_daily_closes(self, symbol: str, *, days: int) -> list[DailyClose]:
        return []


class QuietPrice:
    def fetch_quote(self, symbol: str) -> PriceQuote:
        return PriceQuote(
            symbol=symbol.upper(),
            price_usd=100.0,
            change_24h_percent=1.5,
            as_of=datetime(2026, 12, 9, 12, 0, tzinfo=UTC),
        )

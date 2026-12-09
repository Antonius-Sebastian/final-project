"""Price connector. Temporary provider: CoinGecko public REST (see open-decisions)."""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol


class PriceLookupError(Exception):
    """The provider could not resolve or quote the asset."""


@dataclass(frozen=True)
class PriceQuote:
    symbol: str
    price_usd: float
    change_24h_percent: float | None
    as_of: datetime


@dataclass(frozen=True)
class DailyClose:
    at: datetime
    price_usd: float


class PriceConnector(Protocol):
    def fetch_quote(self, symbol: str) -> PriceQuote: ...


class HistoryConnector(Protocol):
    def fetch_daily_closes(self, symbol: str, *, days: int) -> list[DailyClose]: ...


def daily_closes_from_samples(
    samples: list[tuple[datetime, float]],
) -> list[DailyClose]:
    """Keep the last positive price of each UTC day."""
    by_day: dict[datetime, tuple[datetime, float]] = {}
    for at, price in samples:
        if price <= 0:
            continue
        moment = at if at.tzinfo is not None else at.replace(tzinfo=UTC)
        moment = moment.astimezone(UTC)
        day = moment.replace(hour=0, minute=0, second=0, microsecond=0)
        previous = by_day.get(day)
        if previous is None or moment >= previous[0]:
            by_day[day] = (moment, price)
    return [
        DailyClose(at=moment, price_usd=price)
        for moment, price in (by_day[day] for day in sorted(by_day))
    ]


def daily_closes_from_market_chart(payload: dict) -> list[DailyClose]:
    prices = payload.get("prices")
    if not isinstance(prices, list):
        raise PriceLookupError("Price history is missing.")
    samples: list[tuple[datetime, float]] = []
    for point in prices:
        if (
            not isinstance(point, list)
            or len(point) < 2
            or not isinstance(point[0], (int, float))
            or not isinstance(point[1], (int, float))
        ):
            continue
        price = float(point[1])
        if price <= 0:
            continue
        at = datetime.fromtimestamp(float(point[0]) / 1000, tz=UTC)
        samples.append((at, price))
    return daily_closes_from_samples(samples)


class CoinGeckoPriceConnector:
    """Fetches USD spot price from CoinGecko's free public API."""

    def __init__(
        self,
        *,
        base_url: str = "https://api.coingecko.com/api/v3",
        timeout_seconds: float = 10.0,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout_seconds
        self._coin_ids: dict[str, str] = {}

    def fetch_quote(self, symbol: str) -> PriceQuote:
        coin_id = self._resolve_coin_id(symbol)
        params = urllib.parse.urlencode(
            {
                "ids": coin_id,
                "vs_currencies": "usd",
                "include_24hr_change": "true",
                "include_last_updated_at": "true",
            }
        )
        payload = self._get_json(f"/simple/price?{params}")
        quote = payload.get(coin_id)
        if not isinstance(quote, dict) or "usd" not in quote:
            raise PriceLookupError(f"No USD price for {symbol}.")
        change = quote.get("usd_24h_change")
        updated = quote.get("last_updated_at")
        as_of = (
            datetime.fromtimestamp(updated, tz=UTC)
            if isinstance(updated, (int, float))
            else datetime.now(tz=UTC)
        )
        return PriceQuote(
            symbol=symbol.upper(),
            price_usd=float(quote["usd"]),
            change_24h_percent=float(change) if change is not None else None,
            as_of=as_of,
        )

    def fetch_daily_closes(self, symbol: str, *, days: int) -> list[DailyClose]:
        coin_id = self._resolve_coin_id(symbol)
        params = urllib.parse.urlencode({"vs_currency": "usd", "days": str(days)})
        encoded_id = urllib.parse.quote(coin_id, safe="")
        payload = self._get_json(f"/coins/{encoded_id}/market_chart?{params}")
        return daily_closes_from_market_chart(payload)

    def _resolve_coin_id(self, symbol: str) -> str:
        key = symbol.upper()
        cached = self._coin_ids.get(key)
        if cached is not None:
            return cached
        params = urllib.parse.urlencode({"query": key})
        payload = self._get_json(f"/search?{params}")
        coins = payload.get("coins")
        if not isinstance(coins, list):
            raise PriceLookupError(f"Could not search for {key}.")
        for coin in coins:
            if (
                isinstance(coin, dict)
                and str(coin.get("symbol", "")).upper() == key
                and coin.get("id")
            ):
                coin_id = str(coin["id"])
                self._coin_ids[key] = coin_id
                return coin_id
        raise PriceLookupError(f"No market listing found for {key}.")

    def _get_json(self, path: str) -> dict:
        request = urllib.request.Request(
            f"{self._base_url}{path}",
            headers={"Accept": "application/json", "User-Agent": "final-project-api"},
        )
        try:
            with urllib.request.urlopen(request, timeout=self._timeout) as response:
                body = response.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            raise PriceLookupError(f"Price provider returned HTTP {exc.code}.") from exc
        except urllib.error.URLError as exc:
            raise PriceLookupError("Price provider is unreachable.") from exc
        try:
            data = json.loads(body)
        except json.JSONDecodeError as exc:
            raise PriceLookupError("Price provider returned invalid JSON.") from exc
        if not isinstance(data, dict):
            raise PriceLookupError("Price provider returned an unexpected payload.")
        return data


default_price_connector: PriceConnector = CoinGeckoPriceConnector()

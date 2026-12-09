"""Sentiment connector. Temporary provider: CoinGecko (see open-decisions)."""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol


class SentimentLookupError(Exception):
    """The provider could not resolve or score the asset."""


@dataclass(frozen=True)
class SentimentSnapshot:
    symbol: str
    votes_up_percent: float
    votes_down_percent: float
    as_of: datetime


class SentimentConnector(Protocol):
    def fetch_sentiment(self, symbol: str) -> SentimentSnapshot: ...


class CoinGeckoSentimentConnector:
    """Fetches community up/down sentiment votes from CoinGecko."""

    def __init__(
        self,
        *,
        base_url: str = "https://api.coingecko.com/api/v3",
        timeout_seconds: float = 10.0,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout_seconds
        self._coin_ids: dict[str, str] = {}

    def fetch_sentiment(self, symbol: str) -> SentimentSnapshot:
        coin_id = self._resolve_coin_id(symbol)
        params = urllib.parse.urlencode(
            {
                "localization": "false",
                "tickers": "false",
                "market_data": "false",
                "community_data": "false",
                "developer_data": "false",
            }
        )
        payload = self._get_json(f"/coins/{coin_id}?{params}")
        up = payload.get("sentiment_votes_up_percentage")
        down = payload.get("sentiment_votes_down_percentage")
        if not isinstance(up, (int, float)) or not isinstance(down, (int, float)):
            raise SentimentLookupError(f"No sentiment votes for {symbol}.")
        updated = payload.get("last_updated")
        as_of = self._parse_as_of(updated)
        return SentimentSnapshot(
            symbol=symbol.upper(),
            votes_up_percent=float(up),
            votes_down_percent=float(down),
            as_of=as_of,
        )

    def _resolve_coin_id(self, symbol: str) -> str:
        key = symbol.upper()
        cached = self._coin_ids.get(key)
        if cached is not None:
            return cached
        params = urllib.parse.urlencode({"query": key})
        payload = self._get_json(f"/search?{params}")
        coins = payload.get("coins")
        if not isinstance(coins, list):
            raise SentimentLookupError(f"Could not search for {key}.")
        for coin in coins:
            if (
                isinstance(coin, dict)
                and str(coin.get("symbol", "")).upper() == key
                and coin.get("id")
            ):
                coin_id = str(coin["id"])
                self._coin_ids[key] = coin_id
                return coin_id
        raise SentimentLookupError(f"No market listing found for {key}.")

    def _parse_as_of(self, value: object) -> datetime:
        if isinstance(value, str) and value:
            try:
                return datetime.fromisoformat(value.replace("Z", "+00:00"))
            except ValueError:
                pass
        return datetime.now(tz=UTC)

    def _get_json(self, path: str) -> dict:
        request = urllib.request.Request(
            f"{self._base_url}{path}",
            headers={"Accept": "application/json", "User-Agent": "final-project-api"},
        )
        try:
            with urllib.request.urlopen(request, timeout=self._timeout) as response:
                body = response.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            raise SentimentLookupError(
                f"Sentiment provider returned HTTP {exc.code}."
            ) from exc
        except urllib.error.URLError as exc:
            raise SentimentLookupError("Sentiment provider is unreachable.") from exc
        try:
            data = json.loads(body)
        except json.JSONDecodeError as exc:
            raise SentimentLookupError(
                "Sentiment provider returned invalid JSON."
            ) from exc
        if not isinstance(data, dict):
            raise SentimentLookupError(
                "Sentiment provider returned an unexpected payload."
            )
        return data


default_sentiment_connector: SentimentConnector = CoinGeckoSentimentConnector()
